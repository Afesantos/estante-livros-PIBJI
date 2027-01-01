import initSqlJs, { Database, SqlJsStatic } from 'sql.js';
import { LibraryData, Book, Bookshelf, LoanRecord } from '../types';
import { createSeedData } from '../data/seed';

const LEGACY_LOCALSTORAGE_KEY = 'ex_libris_library_data_v1';
const INITIALIZED_FLAG_KEY = 'ex_libris_initialized_v1';
const IDB_NAME = 'ex_libris_sqlite_db';
const IDB_STORE = 'database';
const IDB_KEY = 'library_sqlite_bytes';

let sqlPromise: Promise<SqlJsStatic> | null = null;
function createEmptyLibraryData(): LibraryData {
  return {
    version: 1,
    books: [],
    shelves: [],
    loans: [],
  };
}

function hasClearedOrInitializedFlag(): boolean {
  try {
    return window.localStorage.getItem(INITIALIZED_FLAG_KEY) === '1';
  } catch {
    return false;
  }
}

function setInitializedFlag(): void {
  try {
    window.localStorage.setItem(INITIALIZED_FLAG_KEY, '1');
  } catch {
    // Ignora erro de localStorage
  }
}


let dbInstance: Database | null = null;
let initPromise: Promise<LibraryData> | null = null;

function getSqlJs(): Promise<SqlJsStatic> {
  if (!sqlPromise) {
    // Carrega o arquivo sql-wasm.wasm da pasta public/ (funciona tanto em localhost quanto no GitHub Pages)
    const rawBase = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL || './';
    const baseUrl = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
    sqlPromise = initSqlJs({
      locateFile: (file: string) => `${baseUrl}${file}`,
    });
  }
  return sqlPromise;
}

function openIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function loadBytesFromIdb(): Promise<Uint8Array | null> {
  try {
    const idb = await openIdb();
    return await new Promise((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_KEY);
      req.onsuccess = () => {
        const result = req.result;
        if (result instanceof Uint8Array) resolve(result);
        else if (result instanceof ArrayBuffer) resolve(new Uint8Array(result));
        else resolve(null);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function saveBytesToIdb(bytes: Uint8Array): Promise<void> {
  const idb = await openIdb();
  await new Promise<void>((resolve, reject) => {
    const tx = idb.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    const req = store.put(bytes, IDB_KEY);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

function ensureSchema(db: Database): void {
  db.run(`
    CREATE TABLE IF NOT EXISTS library_state (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      payload TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
}

function writeDataToDb(db: Database, data: LibraryData): void {
  const json = JSON.stringify(data);
  const now = new Date().toISOString();
  db.run(
    `INSERT INTO library_state (id, payload, updated_at)
     VALUES (1, ?, ?)
     ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at;`,
    [json, now]
  );
}

function readDataFromDb(db: Database): LibraryData | null {
  try {
    const stmt = db.prepare('SELECT payload FROM library_state WHERE id = 1');
    if (stmt.step()) {
      const row = stmt.getAsObject();
      stmt.free();
      if (typeof row.payload === 'string') {
        const parsed = JSON.parse(row.payload) as LibraryData;
        if (parsed && Array.isArray(parsed.books) && Array.isArray(parsed.shelves)) {
          return {
            books: parsed.books as Book[],
            shelves: parsed.shelves as Bookshelf[],
            loans: Array.isArray(parsed.loans) ? (parsed.loans as LoanRecord[]) : [],
          };
        }
      }
    } else {
      stmt.free();
    }
  } catch {
    // Tabela vazia ou inválida
  }
  return null;
}

/**
 * Inicializa o SQLite (sql.js) no navegador carregando os bytes salvos no IndexedDB.
 * Se não houver banco salvo ainda, migra automaticamente do localStorage (se existir) ou carrega o seed.
 */
export async function initLibraryStorage(): Promise<LibraryData> {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const SQL = await getSqlJs();
    const existingBytes = await loadBytesFromIdb();

    if (existingBytes && existingBytes.length > 0) {
      dbInstance = new SQL.Database(existingBytes);
      ensureSchema(dbInstance);
      const fromDb = readDataFromDb(dbInstance);
      if (fromDb) {
        return fromDb;
      }
    } else {
      dbInstance = new SQL.Database();
      ensureSchema(dbInstance);
    }

    // Migração transparente do localStorage antigo (se existir), sem recriar seed após limpeza
    const legacy = loadLibraryData();
    writeDataToDb(dbInstance, legacy);
    setInitializedFlag();
    await saveBytesToIdb(dbInstance.export());
    return legacy;
  })();

  return initPromise;
}

/**
 * Leitura síncrona inicial (fallback imediato do localStorage enquanto o SQLite/WASM carrega).
 */
export function loadLibraryData(): LibraryData {
  try {
    const raw = window.localStorage.getItem(LEGACY_LOCALSTORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LibraryData>;
      if (Array.isArray(parsed.books) && Array.isArray(parsed.shelves)) {
        return {
          version: typeof parsed.version === 'number' ? parsed.version : 1,
          books: parsed.books,
          shelves: parsed.shelves,
          loans: Array.isArray(parsed.loans) ? parsed.loans : [],
        };
      }
    }
  } catch {
    // Ignora erro de parse/localStorage
  }
  if (hasClearedOrInitializedFlag()) {
    return createEmptyLibraryData();
  }
  return createEmptyLibraryData();
}

/**
 * Salva os dados tanto no SQLite (persistido no IndexedDB) quanto no localStorage (espelho de segurança).
 */
export function saveLibraryData(data: LibraryData): void {
  try {
    window.localStorage.setItem(INITIALIZED_FLAG_KEY, '1');
    window.localStorage.setItem(LEGACY_LOCALSTORAGE_KEY, JSON.stringify(data));
  } catch {
    // Caso estoure o limite de ~5MB do localStorage, o SQLite/IndexedDB continua salvando normalmente
  }

  if (dbInstance) {
    try {
      writeDataToDb(dbInstance, data);
      const bytes = dbInstance.export();
      void saveBytesToIdb(bytes);
    } catch (err) {
      console.error('Erro ao salvar no SQLite (IndexedDB):', err);
    }
  }
}

export function exportLibraryJson(data: LibraryData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ex-libris-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Exporta o banco de dados real em formato .sqlite (pode ser aberto no DB Browser for SQLite).
 */
export function exportLibrarySqlite(data: LibraryData): void {
  if (!dbInstance) {
    exportLibraryJson(data);
    return;
  }
  writeDataToDb(dbInstance, data);
  const bytes = dbInstance.export();
  const blob = new Blob([bytes], { type: 'application/x-sqlite3' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ex-libris-backup-${new Date().toISOString().slice(0, 10)}.sqlite`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function importLibraryJson(file: File): Promise<LibraryData> {
  const text = await file.text();
  const parsed = JSON.parse(text) as Partial<LibraryData>;
  if (!Array.isArray(parsed.books) || !Array.isArray(parsed.shelves)) {
    throw new Error('Arquivo JSON inválido. Esperado backup do Ex Libris.');
  }
  return {
    books: parsed.books,
    shelves: parsed.shelves,
    loans: Array.isArray(parsed.loans) ? parsed.loans : [],
  };
}

/**
 * Remove todos os dados salvos (SQLite/IndexedDB e localStorage),
 * mantendo a estrutura de tabelas pronta para novos cadastros.
 */
export async function clearAllLibraryData(emptyData: LibraryData): Promise<void> {
  try {
    window.localStorage.removeItem(LEGACY_LOCALSTORAGE_KEY);
    window.localStorage.removeItem('ex_libris_last_shelf_id');
    window.localStorage.setItem(INITIALIZED_FLAG_KEY, '1');
  } catch {
    // Ignora erro de localStorage
  }

  if (dbInstance) {
    try {
      writeDataToDb(dbInstance, emptyData);
      const bytes = dbInstance.export();
      await saveBytesToIdb(bytes);
    } catch (err) {
      console.error('Erro ao limpar SQLite (IndexedDB):', err);
    }
  } else {
    try {
      const idb = await openIdb();
      await new Promise<void>((resolve, reject) => {
        const tx = idb.transaction(IDB_STORE, 'readwrite');
        const store = tx.objectStore(IDB_STORE);
        const req = store.delete(IDB_KEY);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch {
      // Ignora erro caso o IndexedDB não esteja disponível
    }
  }
}

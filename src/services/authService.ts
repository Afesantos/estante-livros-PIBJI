import { UserProfile } from '../types/cloud';

const AUTH_STORAGE_KEY = 'ex-libris:user-profile:v1';
const LOCAL_ACCOUNTS_KEY = 'ex-libris:local-accounts:v1';

interface StoredLocalAccount {
  uid: string;
  name: string;
  email: string;
  passwordHash: string;
  photoUrl?: string;
  phone?: string;
  createdAt: string;
}

/**
 * Gera um hash simples (SHA-256 via Web Crypto quando disponível) para não salvar senha em texto puro localmente.
 */
async function hashPassword(password: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoder = new TextEncoder();
    const data = encoder.encode(`ex-libris:${password}`);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return btoa(unescape(encodeURIComponent(`ex-libris:${password}`)));
}

function loadLocalAccounts(): StoredLocalAccount[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_ACCOUNTS_KEY);
    return raw ? (JSON.parse(raw) as StoredLocalAccount[]) : [];
  } catch {
    return [];
  }
}

function saveLocalAccounts(accounts: StoredLocalAccount[]): void {
  try {
    window.localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // Ignora falha de quota do localStorage
  }
}

/**
 * Carrega a sessão atual salva localmente no navegador.
 */
export function loadStoredUser(): UserProfile | null {
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserProfile;
    if (!parsed || !parsed.uid) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Salva a sessão do usuário no localStorage.
 */
export function saveStoredUser(user: UserProfile | null): void {
  try {
    if (!user) {
      window.localStorage.removeItem(AUTH_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
  } catch {
    // Ignora falha de quota do localStorage
  }
}

/**
 * Cria uma sessão de visitante anônimo (somente leitura das estantes compartilhadas).
 */
export function createAnonymousUser(): UserProfile {
  const user: UserProfile = {
    uid: `anon-${Date.now()}`,
    name: 'Visitante Anônimo',
    email: '',
    photoUrl: undefined,
    provider: 'anonymous',
    isAnonymous: true,
    createdAt: new Date().toISOString(),
  };
  saveStoredUser(user);
  return user;
}

/**
 * Cria/atualiza um cadastro manual com nome, e-mail, senha obrigatória e foto capturada/selecionada.
 */
export async function registerManualUser(payload: {
  name: string;
  email: string;
  password: string;
  photoUrl?: string;
  phone?: string;
}): Promise<UserProfile> {
  const cleanEmail = payload.email.trim().toLowerCase();
  const cleanPassword = payload.password.trim();

  if (cleanPassword.length < 6) {
    throw new Error('A senha deve ter pelo menos 6 caracteres.');
  }

  const passwordHash = await hashPassword(cleanPassword);
  const accounts = loadLocalAccounts();
  const uid = `user-${cleanEmail.replace(/[^a-z0-9]/g, '-')}`;
  const now = new Date().toISOString();

  const existingIndex = accounts.findIndex((a) => a.email === cleanEmail);
  const accountRecord: StoredLocalAccount = {
    uid,
    name: payload.name.trim(),
    email: cleanEmail,
    passwordHash,
    photoUrl: payload.photoUrl || undefined,
    phone: payload.phone?.trim() || undefined,
    createdAt: now,
  };

  if (existingIndex >= 0) {
    accounts[existingIndex] = accountRecord;
  } else {
    accounts.push(accountRecord);
  }
  saveLocalAccounts(accounts);

  const user: UserProfile = {
    uid,
    name: accountRecord.name,
    email: cleanEmail,
    photoUrl: accountRecord.photoUrl,
    phone: accountRecord.phone,
    provider: 'manual',
    isAnonymous: false,
    createdAt: now,
  };
  saveStoredUser(user);
  return user;
}

/**
 * Valida login manual local (e-mail + senha) quando o Firebase Auth não está configurado.
 */
export async function loginManualUser(identifier: string, password: string): Promise<UserProfile> {
  const cleanId = identifier.trim().toLowerCase();
  const cleanPassword = password.trim();

  if (!cleanId) {
    throw new Error('Informe seu e-mail ou nome de usuário.');
  }
  if (!cleanPassword) {
    throw new Error('Informe sua senha.');
  }

  const accounts = loadLocalAccounts();
  const account = accounts.find(
    (a) =>
      a.email.trim().toLowerCase() === cleanId ||
      a.name.trim().toLowerCase() === cleanId
  );
  if (!account) {
    throw new Error('Conta não encontrada para este e-mail ou nome.');
  }

  const passwordHash = await hashPassword(cleanPassword);
  if (account.passwordHash !== passwordHash) {
    throw new Error('Senha incorreta.');
  }

  const user: UserProfile = {
    uid: account.uid,
    name: account.name,
    email: account.email,
    photoUrl: account.photoUrl,
    phone: account.phone,
    provider: 'manual',
    isAnonymous: false,
    createdAt: account.createdAt,
  };
  saveStoredUser(user);
  return user;
}

/**
 * Verifica se existe uma conta manual cadastrada localmente com o e-mail informado.
 */
export function hasLocalAccount(email: string): boolean {
  const cleanEmail = email.trim().toLowerCase();
  return loadLocalAccounts().some((a) => a.email === cleanEmail);
}

/**
 * Aproveita os dados retornados pelo Login do Google (Firebase Auth, Google Identity Services, etc.)
 * para capturar nome, e-mail e foto de perfil do usuário.
 */
export function registerGoogleUser(googleProfile: {
  uid?: string;
  displayName?: string | null;
  email?: string | null;
  photoURL?: string | null;
}): UserProfile {
  const cleanEmail = (googleProfile.email || '').trim().toLowerCase();
  const user: UserProfile = {
    uid: googleProfile.uid || `google-${cleanEmail.replace(/[^a-z0-9]/g, '-') || Date.now()}`,
    name: (googleProfile.displayName || 'Usuário Google').trim(),
    email: cleanEmail,
    photoUrl: googleProfile.photoURL || undefined,
    provider: 'google',
    isAnonymous: false,
    createdAt: new Date().toISOString(),
  };
  saveStoredUser(user);
  return user;
}

/**
 * Verifica se o usuário atual tem permissão para criar/editar livros, estantes ou empréstimos.
 * Usuários anônimos (ou não autenticados) ficam em modo somente leitura.
 */
export function canUserWrite(user: UserProfile | null): boolean {
  return Boolean(user && !user.isAnonymous);
}

/**
 * Encerra a sessão atual.
 */
export function signOutUser(): void {
  saveStoredUser(null);
}

/**
 * Verifica se o usuário é Administrador do sistema.
 * Aceita role === 'admin' ou e-mail configurado em VITE_ADMIN_EMAIL.
 */
export const DEFAULT_ADMIN_EMAIL = 'afesantos@hotmail.com';

export function getAdminEmail(): string {
  const envEmail = (import.meta.env.VITE_ADMIN_EMAIL || '').trim().toLowerCase();
  return envEmail || DEFAULT_ADMIN_EMAIL;
}

export function isAdminUser(user: UserProfile | null): boolean {
  if (!user || user.isAnonymous) return false;
  if (user.role === 'admin') return true;
  const adminEmail = getAdminEmail();
  if (adminEmail && user.email && user.email.trim().toLowerCase() === adminEmail) {
    return true;
  }
  return false;
}

/**
 * Usuário anônimo (ou não autenticado) NÃO pode criar estantes.
 */
export function canCreateShelf(user: UserProfile | null): boolean {
  return Boolean(user && !user.isAnonymous);
}

/**
 * Somente o próprio criador da estante ou o Administrador pode editar/deletar a estante.
 */
export function canManageShelf(
  user: UserProfile | null,
  shelfOwnerId?: string | null
): boolean {
  if (!user || user.isAnonymous) return false;
  if (isAdminUser(user)) return true;
  if (!shelfOwnerId) return false;
  return shelfOwnerId === user.uid;
}

const ADMIN_PASSWORD_HASH_KEY = 'ex-libris:admin-pwd-hash:v1';

export async function verifyAdminPassword(password: string): Promise<boolean> {
  const clean = password.trim();
  if (!clean) return false;
  const hash = await hashPassword(clean);
  const stored = window.localStorage.getItem(ADMIN_PASSWORD_HASH_KEY);
  const defaultHash = await hashPassword('gna2002');
  return hash === (stored || defaultHash);
}

/**
 * Lista os usuários cadastrados localmente no programa (sem o Administrador).
 */
export function listRegisteredUsers(): Array<{ uid: string; name: string; email: string }> {
  const adminEmail = getAdminEmail();
  return loadLocalAccounts()
    .filter((acc) => {
      const email = (acc.email || '').trim().toLowerCase();
      return (
        Boolean(email) &&
        email !== adminEmail &&
        !acc.uid.startsWith('admin-')
      );
    })
    .map((acc) => ({
      uid: acc.uid,
      name: acc.name,
      email: acc.email,
    }));
}

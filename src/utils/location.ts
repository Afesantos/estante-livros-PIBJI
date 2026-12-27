import { Book, Bookshelf, LoanRecord, ReadStatus } from '../types';

export const SPINE_PALETTE = [
  '#24473A', // Verde floresta
  '#7D2F27', // Vinho tijolo
  '#2C4259', // Azul petróleo
  '#B85C38', // Terracota
  '#5A4634', // Marrom couro
  '#3E4E3E', // Musgo antigo
  '#8C6239', // Ocre tabaco
  '#4A3856', // Ameixa escura
  '#1F3A3D', // Verde abeto
  '#A24D3A', // Siena queimado
  '#3D5A6C', // Azul ardósia
  '#6E5849', // Castanho linho
];

export function cleanIsbn(raw: string): string {
  return raw.replace(/[^0-9Xx]/g, '').toUpperCase();
}

export function isValidIsbn(raw: string): boolean {
  const cleaned = cleanIsbn(raw);
  return cleaned.length === 10 || cleaned.length === 13;
}

export function formatIsbn(raw: string): string {
  const c = cleanIsbn(raw);
  if (c.length === 13) {
    return `${c.slice(0, 3)}-${c.slice(3, 5)}-${c.slice(5, 9)}-${c.slice(9, 12)}-${c.slice(12)}`;
  }
  if (c.length === 10) {
    return `${c.slice(0, 2)}-${c.slice(2, 6)}-${c.slice(6, 9)}-${c.slice(9)}`;
  }
  return raw;
}

export function generateInternalCode(seq?: number): string {
  const num = seq ?? Math.floor(100000 + Math.random() * 899999);
  return `EXL-${String(num).padStart(6, '0')}`;
}

export function getLocationCode(book: Pick<Book, 'shelfId' | 'shelfLevel' | 'position'>, shelves: Bookshelf[]): string {
  const shelf = shelves.find((s) => s.id === book.shelfId);
  const code = shelf ? shelf.code.toUpperCase() : '?';
  return `${code} · P${book.shelfLevel} · ${String(book.position).padStart(2, '0')}`;
}

export function getCompactLocationCode(book: Pick<Book, 'shelfId' | 'shelfLevel' | 'position'>, shelves: Bookshelf[]): string {
  const shelf = shelves.find((s) => s.id === book.shelfId);
  const code = shelf ? shelf.code.toUpperCase() : '?';
  return `${code}-P${book.shelfLevel}-${String(book.position).padStart(2, '0')}`;
}

export function getAuthorCutter(author: string): string {
  const parts = author.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AUT';
  const last = parts[parts.length - 1]
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z]/g, '')
    .toUpperCase();
  return (last || 'AUT').slice(0, 3).padEnd(3, 'X');
}

export function normalizeForSort(text: string): string {
  return text
    .trim()
    .replace(/^(o|a|os|as|um|uma|uns|umas|the|an)\s+/i, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function pickSpineColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return SPINE_PALETTE[hash % SPINE_PALETTE.length];
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(baseISO: string, days: number): string {
  const [y, m, d] = baseISO.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + days);
  const ny = date.getFullYear();
  const nm = String(date.getMonth() + 1).padStart(2, '0');
  const nd = String(date.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

export function formatDateBR(iso?: string): string {
  if (!iso) return '—';
  const datePart = iso.slice(0, 10);
  const [y, m, d] = datePart.split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

export function getDaysDiffFromToday(dateISO: string): number {
  const today = getTodayISO();
  const [ty, tm, td] = today.split('-').map(Number);
  const [dy, dm, dd] = dateISO.slice(0, 10).split('-').map(Number);
  const tMs = new Date(ty, tm - 1, td).getTime();
  const dMs = new Date(dy, dm - 1, dd).getTime();
  return Math.round((dMs - tMs) / 86400000);
}

export function getActiveLoan(bookId: string, loans: LoanRecord[]): LoanRecord | undefined {
  return loans.find((l) => l.bookId === bookId && !l.returnedAt);
}

export function isLoanOverdue(loan: LoanRecord): boolean {
  if (loan.returnedAt) return false;
  return getDaysDiffFromToday(loan.dueDate) < 0;
}

export function getOverdueDays(loan: LoanRecord): number {
  const diff = getDaysDiffFromToday(loan.dueDate);
  return diff < 0 ? Math.abs(diff) : 0;
}

export function getReadStatusMeta(status: ReadStatus): {
  label: string;
  bg: string;
  text: string;
  dot: string;
} {
  switch (status) {
    case 'lido':
      return {
        label: 'Lido',
        bg: 'bg-[#E3ECE7]',
        text: 'text-[#1E4636]',
        dot: 'bg-[#245A45]',
      };
    case 'lendo':
      return {
        label: 'Lendo',
        bg: 'bg-[#F7EFE0]',
        text: 'text-[#875813]',
        dot: 'bg-[#C48A3A]',
      };
    case 'nao_lido':
      return {
        label: 'Não lido',
        bg: 'bg-[#EFE9DE]',
        text: 'text-[#595F5B]',
        dot: 'bg-[#8E958F]',
      };
  }
}

export function getShelfDisplayName(shelfId: string, shelves: Bookshelf[]): string {
  const shelf = shelves.find((s) => s.id === shelfId);
  return shelf ? `${shelf.name} (${shelf.code})` : 'Sem estante';
}

export function getNextAvailablePosition(books: Book[], shelfId: string, shelfLevel: number): number {
  const onShelf = books.filter((b) => b.shelfId === shelfId && b.shelfLevel === shelfLevel);
  if (onShelf.length === 0) return 1;
  return Math.max(...onShelf.map((b) => b.position)) + 1;
}

export function createId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

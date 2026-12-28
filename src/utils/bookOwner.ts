import { Book } from '../types';
import { UserProfile } from '../types/cloud';

export interface BookOwnerInfo {
  ownerId: string;
  ownerName: string;
  ownerEmail?: string;
}

const BOOK_OWNERS_KEY = 'ex-libris:book-owners:v1';

export function loadBookOwnersMap(): Record<string, BookOwnerInfo> {
  try {
    const raw = window.localStorage.getItem(BOOK_OWNERS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, BookOwnerInfo>) : {};
  } catch {
    return {};
  }
}

export function saveBookOwnerInfo(bookId: string, info: BookOwnerInfo): void {
  try {
    const map = loadBookOwnersMap();
    map[bookId] = info;
    window.localStorage.setItem(BOOK_OWNERS_KEY, JSON.stringify(map));
  } catch {
    // Ignora falha de quota do localStorage
  }
}

export function removeBookOwnerInfo(bookId: string): void {
  try {
    const map = loadBookOwnersMap();
    delete map[bookId];
    window.localStorage.setItem(BOOK_OWNERS_KEY, JSON.stringify(map));
  } catch {
    // Ignora falha de quota do localStorage
  }
}

export function getBookOwner(book: Book, ownersMap?: Record<string, BookOwnerInfo>): BookOwnerInfo | null {
  const b = book as Book & { ownerId?: string; ownerName?: string; ownerEmail?: string };
  if (b.ownerName && b.ownerName.trim()) {
    return {
      ownerId: b.ownerId || 'unknown',
      ownerName: b.ownerName.trim(),
      ownerEmail: b.ownerEmail,
    };
  }
  const map = ownersMap || loadBookOwnersMap();
  return map[book.id] || null;
}

export function buildOwnerFromUser(user: UserProfile | null): BookOwnerInfo | null {
  if (!user || user.isAnonymous) return null;
  return {
    ownerId: user.uid,
    ownerName: user.name,
    ownerEmail: user.email || undefined,
  };
}

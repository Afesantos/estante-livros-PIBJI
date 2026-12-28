import { CloudBook, CloudShelf, SharedShelvesSummary, UserProfile } from '../types/cloud';

const STORAGE_KEYS = {
  users: 'ex_libris_cloud_users_v2',
  shelves: 'ex_libris_cloud_shelves_v2',
  books: 'ex_libris_cloud_books_v2',
  session: 'ex_libris_cloud_session_v2',
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignora falhas de armazenamento
  }
}

/**
 * Camada de abstração em nuvem (pronta para conectar Firebase/Firestore).
 * Mantém a regra de posse (ownerId) e compartilhamento (isShared).
 */
export const cloudCatalog = {
  getSessionUser(): UserProfile | null {
    return readJson<UserProfile | null>(STORAGE_KEYS.session, null);
  },

  signInWithGoogleMinimal(input: { uid?: string; name: string; email: string; phone: string }): UserProfile {
    const now = new Date().toISOString();
    const users = readJson<Record<string, UserProfile>>(STORAGE_KEYS.users, {});
    const uid = input.uid || `google_${btoa(input.email.trim().toLowerCase()).replace(/=/g, '')}`;
    const existing = users[uid];

    const profile: UserProfile = {
      uid,
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      phone: input.phone.trim(),
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };

    users[uid] = profile;
    writeJson(STORAGE_KEYS.users, users);
    writeJson(STORAGE_KEYS.session, profile);
    return profile;
  },

  signOut(): void {
    try {
      window.localStorage.removeItem(STORAGE_KEYS.session);
    } catch {
      // Ignora
    }
  },

  listShelves(currentUserId?: string | null): CloudShelf[] {
    const all = readJson<CloudShelf[]>(STORAGE_KEYS.shelves, []);
    if (!currentUserId) {
      return all.filter((s) => s.isShared);
    }
    return all.filter((s) => s.isShared || s.ownerId === currentUserId);
  },

  getSharedShelvesSummary(): SharedShelvesSummary {
    const all = readJson<CloudShelf[]>(STORAGE_KEYS.shelves, []);
    const shared = all.filter((s) => s.isShared);
    return {
      total: shared.length,
      names: shared.map((s) => s.name),
      shelves: shared,
    };
  },

  upsertShelf(shelf: CloudShelf, currentUser: UserProfile): CloudShelf {
    const all = readJson<CloudShelf[]>(STORAGE_KEYS.shelves, []);
    const idx = all.findIndex((s) => s.id === shelf.id);
    const now = new Date().toISOString();

    if (idx >= 0) {
      if (all[idx].ownerId !== currentUser.uid) {
        throw new Error('Você não tem permissão para alterar estantes de outro usuário.');
      }
      const updated: CloudShelf = {
        ...all[idx],
        ...shelf,
        ownerId: all[idx].ownerId,
        ownerName: all[idx].ownerName || currentUser.name,
        updatedAt: now,
      };
      all[idx] = updated;
      writeJson(STORAGE_KEYS.shelves, all);
      this.syncBooksSharingForShelf(updated.id, updated.isShared, currentUser.uid);
      return updated;
    }

    const created: CloudShelf = {
      ...shelf,
      ownerId: currentUser.uid,
      ownerName: currentUser.name,
      createdAt: shelf.createdAt || now,
      updatedAt: now,
    };
    all.push(created);
    writeJson(STORAGE_KEYS.shelves, all);
    return created;
  },

  deleteShelf(shelfId: string, currentUser: UserProfile): void {
    const all = readJson<CloudShelf[]>(STORAGE_KEYS.shelves, []);
    const target = all.find((s) => s.id === shelfId);
    if (!target) return;
    if (target.ownerId !== currentUser.uid) {
      throw new Error('Você não tem permissão para excluir estantes de outro usuário.');
    }
    writeJson(
      STORAGE_KEYS.shelves,
      all.filter((s) => s.id !== shelfId)
    );
  },

  listBooks(currentUserId?: string | null): CloudBook[] {
    const all = readJson<CloudBook[]>(STORAGE_KEYS.books, []);
    if (!currentUserId) {
      return all.filter((b) => b.isShared);
    }
    return all.filter((b) => b.isShared || b.ownerId === currentUserId);
  },

  upsertBook(book: CloudBook, currentUser: UserProfile): CloudBook {
    const shelves = readJson<CloudShelf[]>(STORAGE_KEYS.shelves, []);
    const shelf = shelves.find((s) => s.id === book.shelfId);
    if (shelf && shelf.ownerId !== currentUser.uid) {
      throw new Error('Você não pode adicionar ou alterar livros em estantes de outro usuário.');
    }

    const all = readJson<CloudBook[]>(STORAGE_KEYS.books, []);
    const idx = all.findIndex((b) => b.id === book.id);
    const isShared = shelf ? shelf.isShared : book.isShared;

    if (idx >= 0) {
      if (all[idx].ownerId !== currentUser.uid) {
        throw new Error('Você não tem permissão para alterar livros de outro usuário.');
      }
      const updated: CloudBook = { ...all[idx], ...book, ownerId: all[idx].ownerId, isShared };
      all[idx] = updated;
      writeJson(STORAGE_KEYS.books, all);
      return updated;
    }

    const created: CloudBook = { ...book, ownerId: currentUser.uid, isShared };
    all.push(created);
    writeJson(STORAGE_KEYS.books, all);
    return created;
  },

  syncBooksSharingForShelf(shelfId: string, isShared: boolean, ownerUid: string): void {
    const all = readJson<CloudBook[]>(STORAGE_KEYS.books, []);
    const updated = all.map((b) =>
      b.shelfId === shelfId && b.ownerId === ownerUid ? { ...b, isShared } : b
    );
    writeJson(STORAGE_KEYS.books, updated);
  },
};

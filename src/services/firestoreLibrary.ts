import {
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
import { getFirestoreDb } from './firebaseAuth';
import type { ShelfOwnerMeta } from '../components/BookshelfMapView';
import type { Book, Bookshelf, LibraryData, LoanRecord } from '../types';

export interface FirestoreShelfOwnerRecord {
  shelfId: string;
  ownerId?: string;
  ownerName?: string;
  ownerEmail?: string | null;
}

export async function fetchShelfOwnersFromFirestore(): Promise<FirestoreShelfOwnerRecord[]> {
  const db = getFirestoreDb();
  const auth = getAuth();

  if (typeof auth.authStateReady === 'function') {
    await auth.authStateReady();
  }

  const snap = await getDocs(collection(db, 'shelves'));
  const results: FirestoreShelfOwnerRecord[] = [];

  snap.forEach((docSnap) => {
    const data = docSnap.data() as {
      ownerId?: unknown;
      ownerName?: unknown;
      ownerEmail?: unknown;
    };
    const ownerId = typeof data.ownerId === 'string' && data.ownerId.trim() ? data.ownerId.trim() : undefined;
    const ownerName = typeof data.ownerName === 'string' && data.ownerName.trim() ? data.ownerName.trim() : undefined;
    const ownerEmail =
      typeof data.ownerEmail === 'string' && data.ownerEmail.trim()
        ? data.ownerEmail.trim().toLowerCase()
        : null;

    if (ownerId || ownerEmail) {
      results.push({
        shelfId: docSnap.id,
        ownerId,
        ownerName,
        ownerEmail,
      });
    }
  });

  return results;
}

export async function transferShelfOwnershipInFirestore(
  shelfId: string,
  newOwner: ShelfOwnerMeta
): Promise<void> {
  const db = getFirestoreDb();
  const auth = getAuth();

  if (typeof auth.authStateReady === 'function') {
    await auth.authStateReady();
  }

  const activeUser = auth.currentUser;

  if (!activeUser) {
    const authError = new Error(
      'Sessão Firebase Auth inativa. Faça login com a conta de administrador antes de sincronizar.'
    );
    console.error('[firestoreLibrary] Sessão Firebase Auth ausente ao transferir estante:', {
      shelfId,
      authUid: null,
      authEmail: null,
    });
    throw authError;
  }

  const normalizedEmail = newOwner.email ? newOwner.email.trim().toLowerCase() : null;
  const shelfRef = doc(db, 'shelves', shelfId);

  try {
    await setDoc(
      shelfRef,
      {
        ownerId: newOwner.uid,
        ownerName: newOwner.name,
        ownerEmail: normalizedEmail,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    console.error('[firestoreLibrary] Falha ao atualizar estante:', {
      shelfId,
      authUid: activeUser.uid,
      authEmail: activeUser.email ?? null,
      err,
    });
    throw err;
  }

  let booksSnap;
  try {
    booksSnap = await getDocs(
      query(collection(db, 'books'), where('shelfId', '==', shelfId))
    );
  } catch (err) {
    console.error('[firestoreLibrary] Falha ao consultar livros da estante:', {
      shelfId,
      authUid: activeUser.uid,
      authEmail: activeUser.email ?? null,
      err,
    });
    throw err;
  }

  if (booksSnap.empty) {
    return;
  }

  const bookDocs = booksSnap.docs;
  const BATCH_LIMIT = 450;

  try {
    for (let i = 0; i < bookDocs.length; i += BATCH_LIMIT) {
      const batch = writeBatch(db);
      const chunk = bookDocs.slice(i, i + BATCH_LIMIT);
      chunk.forEach((bookDoc) => {
        batch.set(
          bookDoc.ref,
          {
            ownerId: newOwner.uid,
            ownerName: newOwner.name,
            ownerEmail: normalizedEmail,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      });
      await batch.commit();
    }
  } catch (err) {
    console.error('[firestoreLibrary] Falha no batch.commit dos livros:', {
      shelfId,
      booksCount: booksSnap.size,
      authUid: activeUser.uid,
      authEmail: activeUser.email ?? null,
      err,
    });
    throw err;
  }
}
export interface CloudLibrarySnapshot {
  shelves: Bookshelf[];
  books: Book[];
  loans: LoanRecord[];
  updatedAt?: string;
}

function getUserLibraryDocRef(uid: string) {
  const db = getFirestoreDb();
  return doc(db, 'users', uid, 'library', 'state');
}

/**
 * Carrega o acervo completo (shelves, books, loans) do utilizador autenticado no Firestore.
 */
export async function fetchUserLibraryFromFirestore(uid: string): Promise<CloudLibrarySnapshot | null> {
  if (!uid) return null;
  const auth = getAuth();
  if (typeof auth.authStateReady === 'function') {
    await auth.authStateReady();
  }
  if (!auth.currentUser) return null;

  const { getDoc } = await import('firebase/firestore');
  const snap = await getDoc(getUserLibraryDocRef(uid));
  if (!snap.exists()) return null;

  const raw = snap.data() as Partial<CloudLibrarySnapshot> & { updatedAt?: { toDate?: () => Date } };
  return {
    shelves: Array.isArray(raw.shelves) ? raw.shelves : [],
    books: Array.isArray(raw.books) ? raw.books : [],
    loans: Array.isArray(raw.loans) ? raw.loans : [],
    updatedAt:
      typeof raw.updatedAt === 'string'
        ? raw.updatedAt
        : raw.updatedAt && typeof raw.updatedAt.toDate === 'function'
          ? raw.updatedAt.toDate().toISOString()
          : undefined,
  };
}

/**
 * Grava/sincroniza o acervo completo do utilizador autenticado no Firestore.
 */
export async function syncUserLibraryToFirestore(
  uid: string,
  data: LibraryData,
  ownerMeta?: { name?: string | null; email?: string | null }
): Promise<void> {
  if (!uid) return;
  const auth = getAuth();
  if (typeof auth.authStateReady === 'function') {
    await auth.authStateReady();
  }
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;

  const shelvesWithOwner = (data.shelves || []).map((s) => ({
    ...s,
    ownerId: (s as Bookshelf & { ownerId?: string }).ownerId || uid,
  }));

  const booksWithOwner = (data.books || []).map((b) => ({
    ...b,
    ownerId: (b as Book & { ownerId?: string }).ownerId || uid,
  }));

  await setDoc(
    getUserLibraryDocRef(uid),
    {
      ownerId: uid,
      ownerName: ownerMeta?.name || auth.currentUser.displayName || null,
      ownerEmail: ownerMeta?.email || auth.currentUser.email || null,
      shelves: shelvesWithOwner,
      books: booksWithOwner,
      loans: data.loans || [],
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

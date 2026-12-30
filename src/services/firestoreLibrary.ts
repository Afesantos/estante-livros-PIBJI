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

  const batch = writeBatch(db);
  booksSnap.forEach((bookDoc) => {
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

  try {
    await batch.commit();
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

import {
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getFirestoreDb } from './firebaseAuth';
import type { ShelfOwnerMeta } from '../components/BookshelfMapView';

export async function transferShelfOwnershipInFirestore(
  shelfId: string,
  newOwner: ShelfOwnerMeta
): Promise<void> {
  const db = getFirestoreDb();
  const batch = writeBatch(db);

  batch.set(
    doc(db, 'shelves', shelfId),
    {
      ownerId: newOwner.uid,
      ownerName: newOwner.name,
      ownerEmail: newOwner.email ?? null,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  const booksSnap = await getDocs(
    query(collection(db, 'books'), where('shelfId', '==', shelfId))
  );

  booksSnap.forEach((bookDoc) => {
    batch.set(
      bookDoc.ref,
      {
        ownerId: newOwner.uid,
        ownerName: newOwner.name,
        ownerEmail: newOwner.email ?? null,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  });

  await batch.commit();
}

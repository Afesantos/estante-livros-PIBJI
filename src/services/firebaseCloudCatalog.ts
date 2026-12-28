import { CloudBook, CloudShelf, SharedShelvesSummary, UserProfile } from '../types/cloud';

export interface FirestoreConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
}

/**
 * Adaptador pronto para conectar o Ex Libris v2.0 ao Firebase Auth + Cloud Firestore.
 * Regras esperadas no Firestore:
 * - users/{uid}: escrita apenas pelo próprio uid
 * - shelves/{shelfId}: leitura se isShared == true ou ownerId == auth.uid; escrita apenas ownerId == auth.uid
 * - books/{bookId}: leitura se isShared == true ou ownerId == auth.uid; escrita apenas ownerId == auth.uid
 */
export const FIRESTORE_RULES_V2 = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isSignedIn() {
      return request.auth != null;
    }

    match /users/{uid} {
      allow read, write: if isSignedIn() && request.auth.uid == uid;
    }

    match /shelves/{shelfId} {
      allow read: if resource.data.isShared == true
        || (isSignedIn() && resource.data.ownerId == request.auth.uid);
      allow create: if isSignedIn()
        && request.resource.data.ownerId == request.auth.uid;
      allow update, delete: if isSignedIn()
        && resource.data.ownerId == request.auth.uid;
    }

    match /books/{bookId} {
      allow read: if resource.data.isShared == true
        || (isSignedIn() && resource.data.ownerId == request.auth.uid);
      allow create: if isSignedIn()
        && request.resource.data.ownerId == request.auth.uid;
      allow update, delete: if isSignedIn()
        && resource.data.ownerId == request.auth.uid;
    }
  }
}
`;

export function createCloudSyncPlan(config: FirestoreConfig) {
  return {
    projectId: config.projectId,
    collections: ['users', 'shelves', 'books'],
    supportsVisitorReadOnly: true,
    enforcesOwnerWrite: true,
  };
}

export type CloudCatalogSnapshot = {
  user: UserProfile | null;
  shelves: CloudShelf[];
  books: CloudBook[];
  sharedSummary: SharedShelvesSummary;
};

import { initializeApp, getApps } from 'firebase/app';
import { getFirestore, type Firestore } from 'firebase/firestore';
import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  onAuthStateChanged,
  signOut as firebaseSignOut,
  type User,
  type Unsubscribe,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
} from 'firebase/auth';

export interface GoogleAuthUser {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'isbnsearch-402318.firebaseapp.com',
  projectId:
    import.meta.env.VITE_FIREBASE_PROJECT_ID || 'isbnsearch-402318',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'isbnsearch-402318.firebasestorage.app',
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '603032859313',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
};

/**
 * Verifica se as variáveis de ambiente do Firebase estão preenchidas.
 */
export function isFirebaseConfigured(): boolean {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.authDomain &&
      firebaseConfig.projectId &&
      firebaseConfig.appId
  );
}

function getFirebaseAppInstance() {
  if (!isFirebaseConfigured()) {
    throw new Error(
      'Firebase não configurado. Defina VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID e VITE_FIREBASE_APP_ID no arquivo .env.'
    );
  }
  return getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
}

let persistenceConfigured = false;

function getFirebaseAuthInstance() {
  const auth = getAuth(getFirebaseAppInstance());
  if (!persistenceConfigured) {
    persistenceConfigured = true;
    void setPersistence(auth, browserLocalPersistence).catch(() => {
      void setPersistence(auth, browserSessionPersistence).catch(() => {});
    });
  }
  return auth;
}

export async function waitForFirebaseAuthReady(): Promise<User | null> {
  if (!isFirebaseConfigured()) return null;
  const auth = getFirebaseAuthInstance();
  try {
    await setPersistence(auth, browserLocalPersistence);
  } catch {
    // Fallback já tratado em getFirebaseAuthInstance
  }
  if (typeof auth.authStateReady === 'function') {
    await auth.authStateReady();
  }
  if (auth.currentUser) {
    return auth.currentUser;
  }
  return new Promise<User | null>((resolve) => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      unsubscribe();
      resolve(user);
    });
  });
}

export function getFirestoreDb(): Firestore {
  return getFirestore(getFirebaseAppInstance());
}

/**
 * Abre o popup de login do Google e retorna nome, e-mail e foto de perfil.
 */
export async function signInWithGoogle(): Promise<GoogleAuthUser> {
  const auth = getFirebaseAuthInstance();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });

  try {
    const result = await signInWithPopup(auth, provider);
    const user = result.user;

    return {
      uid: user.uid,
      displayName: user.displayName,
      email: user.email,
      photoURL: user.photoURL,
    };
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/cancelled-popup-request' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(auth, provider);
      return new Promise<GoogleAuthUser>(() => {});
    }
    throw err;
  }
}

export async function consumeGoogleRedirectResult(): Promise<GoogleAuthUser | null> {
  if (!isFirebaseConfigured()) return null;
  const auth = getFirebaseAuthInstance();
  const result = await getRedirectResult(auth);
  if (!result?.user) return null;
  const u = result.user;
  return {
    uid: u.uid,
    displayName: u.displayName,
    email: u.email,
    photoURL: u.photoURL,
  };
}

export function subscribeFirebaseAuthState(
  callback: (user: GoogleAuthUser | null) => void
): Unsubscribe {
  if (!isFirebaseConfigured()) {
    callback(null);
    return () => {};
  }
  const auth = getFirebaseAuthInstance();
  return onAuthStateChanged(auth, (u: User | null) => {
    if (!u) {
      callback(null);
      return;
    }
    callback({
      uid: u.uid,
      displayName: u.displayName,
      email: u.email,
      photoURL: u.photoURL,
    });
  });
}

/**
 * Cadastra usuário com e-mail e senha no Firebase Auth e atualiza o nome de exibição.
 */
export async function signUpWithEmailPassword(payload: {
  name: string;
  email: string;
  password: string;
}): Promise<GoogleAuthUser> {
  const auth = getFirebaseAuthInstance();
  const cred = await createUserWithEmailAndPassword(
    auth,
    payload.email.trim().toLowerCase(),
    payload.password
  );
  if (payload.name.trim()) {
    await updateProfile(cred.user, { displayName: payload.name.trim() });
  }
  return {
    uid: cred.user.uid,
    displayName: cred.user.displayName || payload.name.trim(),
    email: cred.user.email,
    photoURL: cred.user.photoURL,
  };
}

/**
 * Faz login com e-mail e senha no Firebase Auth.
 */
export async function signInWithEmailPassword(
  email: string,
  password: string
): Promise<GoogleAuthUser> {
  const auth = getFirebaseAuthInstance();
  const cred = await signInWithEmailAndPassword(
    auth,
    email.trim().toLowerCase(),
    password
  );
  return {
    uid: cred.user.uid,
    displayName: cred.user.displayName,
    email: cred.user.email,
    photoURL: cred.user.photoURL,
  };
}

/**
 * Envia o e-mail de redefinição de senha para o endereço cadastrado via Firebase Auth.
 */
export async function sendPasswordResetToEmail(email: string): Promise<void> {
  const auth = getFirebaseAuthInstance();
  auth.languageCode = 'pt';
  await sendPasswordResetEmail(auth, email.trim().toLowerCase());
}

/**
 * Encerra a sessão ativa do Firebase Auth (caso exista).
 */
export async function signOutFromFirebase(): Promise<void> {
  if (!isFirebaseConfigured()) return;
  const auth = getFirebaseAuthInstance();
  await firebaseSignOut(auth);
}

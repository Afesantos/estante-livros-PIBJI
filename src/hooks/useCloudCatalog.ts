import { useCallback, useEffect, useMemo, useState } from 'react';
import { cloudCatalog } from '../services/cloudCatalog';
import { CloudBook, CloudShelf, SharedShelvesSummary, UserProfile } from '../types/cloud';

export function useCloudCatalog() {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => cloudCatalog.getSessionUser());
  const [shelves, setShelves] = useState<CloudShelf[]>([]);
  const [books, setBooks] = useState<CloudBook[]>([]);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const refresh = useCallback((uid?: string | null) => {
    const activeUid = uid !== undefined ? uid : currentUser?.uid ?? null;
    setShelves(cloudCatalog.listShelves(activeUid));
    setBooks(cloudCatalog.listBooks(activeUid));
  }, [currentUser?.uid]);

  useEffect(() => {
    refresh(currentUser?.uid ?? null);
  }, [currentUser?.uid, refresh]);

  const sharedSummary: SharedShelvesSummary = useMemo(() => {
    return cloudCatalog.getSharedShelvesSummary();
  }, [shelves]);

  const signInGoogle = useCallback((input: { name: string; email: string; phone: string }) => {
    setFeedbackError(null);
    const profile = cloudCatalog.signInWithGoogleMinimal(input);
    setCurrentUser(profile);
    refresh(profile.uid);
    return profile;
  }, [refresh]);

  const signOutVisitor = useCallback(() => {
    setFeedbackError(null);
    cloudCatalog.signOut();
    setCurrentUser(null);
    refresh(null);
  }, [refresh]);

  const canEditShelf = useCallback((shelf: CloudShelf) => {
    return Boolean(currentUser && shelf.ownerId === currentUser.uid);
  }, [currentUser]);

  const saveShelf = useCallback((shelf: CloudShelf) => {
    if (!currentUser) {
      setAuthModalOpen(true);
      throw new Error('Entre com sua conta Google para criar ou editar estantes.');
    }
    setFeedbackError(null);
    const saved = cloudCatalog.upsertShelf(shelf, currentUser);
    refresh(currentUser.uid);
    return saved;
  }, [currentUser, refresh]);

  const removeShelf = useCallback((shelfId: string) => {
    if (!currentUser) {
      setAuthModalOpen(true);
      throw new Error('Entre com sua conta Google para excluir estantes.');
    }
    setFeedbackError(null);
    cloudCatalog.deleteShelf(shelfId, currentUser);
    refresh(currentUser.uid);
  }, [currentUser, refresh]);

  const saveBook = useCallback((book: CloudBook) => {
    if (!currentUser) {
      setAuthModalOpen(true);
      throw new Error('Entre com sua conta Google para cadastrar ou editar livros.');
    }
    setFeedbackError(null);
    const saved = cloudCatalog.upsertBook(book, currentUser);
    refresh(currentUser.uid);
    return saved;
  }, [currentUser, refresh]);

  return {
    currentUser,
    isVisitor: !currentUser,
    shelves,
    books,
    sharedSummary,
    authModalOpen,
    setAuthModalOpen,
    feedbackError,
    setFeedbackError,
    signInGoogle,
    signOutVisitor,
    canEditShelf,
    saveShelf,
    removeShelf,
    saveBook,
    refresh,
  };
}

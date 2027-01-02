import { isAppAlreadyInstalled } from './utils/pwaInstall';
import { applyTheme, getSavedTheme, ThemeMode } from './utils/theme';
import { MyShelvesShelfView } from './components/MyShelvesShelfView';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookMarked,
  Library,
  HandHeart,
  Tag,
  ScanBarcode,
  Plus,
  Download,
  Upload,
  RotateCcw,
  BookOpen,
  MoreVertical,
  Check,
  AlertCircle,
  Settings,
  LogOut,
  User,
  Eye,
  Database,
  ShieldCheck,
  Users,
  Wifi,
  WifiOff,
  HardDrive,
  X,
  Pencil,
} from 'lucide-react';
import {
  ActiveTab,
  Book,
  Bookshelf,
  LibraryData,
  LoanRecord,
  ReadStatus,
} from './types';
import {
  clearAllLibraryData,
  exportLibraryJson,
  exportLibrarySqlite,
  importLibraryJson,
  initLibraryStorage,
  loadLibraryData,
  flushPendingLibrarySave,
  saveLibraryData,
} from './services/storage';
import { createSeedData } from './data/seed';
import { IsbnLookupResult, lookupBookByIsbn } from './services/isbnLookup';
import {
  addDaysISO,
  cleanIsbn,
  createId,
  getActiveLoan,
  getLocationCode,
  getTodayISO,
  isLoanOverdue,
  normalizeForSort,
} from './utils/location';
import { useUsbScanner } from './hooks/useUsbScanner';
import { CatalogView } from './components/CatalogView';
import { BookshelfMapView, ShelfOwnerMeta } from './components/BookshelfMapView';
import { LoansView } from './components/LoansView';
import { LabelsView } from './components/LabelsView';
import { BarcodeScannerModal } from './components/BarcodeScannerModal';
import { BookFormModal } from './components/BookFormModal';
import { BookDetailDrawer } from './components/BookDetailDrawer';
import { LendModal } from './components/LendModal';
import { SettingsModal } from './components/SettingsModal';
import { HelpCenterModal } from './components/HelpCenterModal';
import { InstallAppBanner } from './components/InstallAppBanner';
import './styles/m3-typography.css';
import { AuthModal } from './components/AuthModal';
import { OnboardingModal } from './components/OnboardingModal';
import { IsbnLookupStatusBanner, type IsbnLookupStatus } from './components/IsbnLookupStatusBanner';
import { SharedShelvesBanner } from './components/SharedShelvesBanner';
import {
  canCreateShelf,
  createAnonymousUser,
  canManageShelf,
  canUserWrite,
  getAdminEmail,
  isAdminUser,
  listRegisteredUsers,
  loadStoredUser,
  registerGoogleUser,
  saveStoredUser,
  signOutUser,
} from './services/authService';
import {
  consumeGoogleRedirectResult,
  isFirebaseConfigured,
  subscribeFirebaseAuthState,
  signInWithGoogle,
  signOutFromFirebase,
} from './services/firebaseAuth';
import {
  fetchShelfOwnersFromFirestore,
  fetchUserLibraryFromFirestore,
  syncUserLibraryToFirestore,
  transferShelfOwnershipInFirestore,
} from './services/firestoreLibrary';
import { UserProfile } from './types/cloud';
import {
  buildOwnerFromUser,
  removeBookOwnerInfo,
  saveBookOwnerInfo,
} from './utils/bookOwner';

export function App() {
  const [data, setData] = useState<LibraryData>(() => loadLibraryData());
  const [activeTab, setActiveTab] = useState<ActiveTab>('catalogo');
  const [showMyShelvesView, setShowMyShelvesView] = useState(false);
  const [shelfViewMode, setShelfViewMode] = useState<'mine' | 'shared'>('mine');
  const [preferredShelfId, setPreferredShelfId] = useState<string | undefined>(undefined);
  const [createShelfModalOpen, setCreateShelfModalOpen] = useState(false);
  const [newShelfName, setNewShelfName] = useState('');
  const [newShelfCode, setNewShelfCode] = useState('');
  const [newShelfLevels, setNewShelfLevels] = useState(4);
  const [editingShelf, setEditingShelf] = useState<Bookshelf | null>(null);
  const [editShelfName, setEditShelfName] = useState('');
  const [editShelfCode, setEditShelfCode] = useState('');
  const [editShelfRoom, setEditShelfRoom] = useState('');
  const [editShelfLevels, setEditShelfLevels] = useState(4);

  // Modals & Drawers
  const [scannerOpen, setScannerOpen] = useState(false);
  const [installBannerOpen, setInstallBannerOpen] = useState(false);
  const [bookFormOpen, setBookFormOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [prefillLookup, setPrefillLookup] = useState<IsbnLookupResult | null>(null);
  const [prefillIsbn, setPrefillIsbn] = useState<string | undefined>(undefined);
  const [isCopyPrefill, setIsCopyPrefill] = useState(false);
  const [duplicateUsbBook, setDuplicateUsbBook] = useState<Book | null>(null);
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [lendTargetBook, setLendTargetBook] = useState<Book | null>(null);
  const [lendModalOpen, setLendModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => getSavedTheme());

  const handleChangeThemeMode = (mode: ThemeMode) => {
    setThemeMode(mode);
    applyTheme(mode);
  };

  useEffect(() => {
    applyTheme(themeMode);
  }, [themeMode]);
  const [helpOpen, setHelpOpen] = useState(false);

  // Cross-view navigation state
  const [highlightedBookId, setHighlightedBookId] = useState<string | null>(null);
  const [labelPreselectedBooks, setLabelPreselectedBooks] = useState<string[]>([]);
  const [labelPreselectedShelf, setLabelPreselectedShelf] = useState<string | null>(null);

  // Header menu & toast
  const [menuOpen, setMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [editProfileName, setEditProfileName] = useState('');
  const [editProfileEmail, setEditProfileEmail] = useState('');
  const [editProfilePhoto, setEditProfilePhoto] = useState('');
  const [adminStatusModalOpen, setAdminStatusModalOpen] = useState(false);
  const [brokenAvatarUrls, setBrokenAvatarUrls] = useState<string[]>([]);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const normalizeAdminIdentity = (user: UserProfile): UserProfile => {
    const emailLower = (user.email || '').trim().toLowerCase();
    const isAdmin = !user.isAnonymous && (emailLower === 'afesantos@hotmail.com' || user.role === 'admin');
    if (!isAdmin) return user;
    const rawName = (user.name || '').trim();
    const isGenericGoogleName =
      !rawName ||
      rawName.toLowerCase() === 'usuário google' ||
      rawName.toLowerCase() === 'usuario google' ||
      rawName.toLowerCase() === 'usuário';
    return {
      ...user,
      name: isGenericGoogleName ? 'Administrador' : rawName,
      role: 'admin',
      isAnonymous: false,
    };
  };

  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    const stored = loadStoredUser();
    if (!stored) return null;
    if (stored.isAnonymous) return null;
    return normalizeAdminIdentity(stored);
  });
  const explicitLogoutRef = useRef<boolean>(false);
  const WELCOME_DISMISS_KEY = 'ex-libris:welcome-dismissed:v1';
  const [showWelcomeOnStart, setShowWelcomeOnStart] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(WELCOME_DISMISS_KEY) !== '1';
    } catch {
      return true;
    }
  });
  const [welcomeOpen, setWelcomeOpen] = useState<boolean>(showWelcomeOnStart);

  const handleToggleShowWelcome = (show: boolean) => {
    setShowWelcomeOnStart(show);
    try {
      if (show) {
        window.localStorage.removeItem(WELCOME_DISMISS_KEY);
      } else {
        window.localStorage.setItem(WELCOME_DISMISS_KEY, '1');
      }
    } catch {
      // ignora falha de storage
    }
  };
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [authSessionKey, setAuthSessionKey] = useState<number>(0);
  const isReadOnly = !canUserWrite(currentUser);
  useEffect(() => {
    let active = true;
    consumeGoogleRedirectResult()
      .then((fbUser) => {
        if (!active || !fbUser) return;
        const registered = registerGoogleUser(fbUser);
        const normalizedUser: UserProfile = normalizeAdminIdentity({
          ...registered,
          isAnonymous: false,
          provider: 'google',
          role:
            registered.email &&
            registered.email.trim().toLowerCase() === 'afesantos@hotmail.com'
              ? 'admin'
              : registered.role,
        });
        explicitLogoutRef.current = false;
        saveStoredUser(normalizedUser);
        setCurrentUser(normalizedUser);
        setAuthModalOpen(false);
        showToast(
          isEffectiveAdmin(normalizedUser)
            ? `Bem-vindo, ${normalizedUser.name} (Administrador).`
            : `Bem-vindo, ${normalizedUser.name}!`
        );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleFlush = () => {
      try {
        flushPendingLibrarySave();
      } catch {
        // ignora falha no flush de saída
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        handleFlush();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handleFlush);
    window.addEventListener('beforeunload', handleFlush);
    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason as { message?: string } | string | undefined;
      const msg = typeof reason === 'string' ? reason : reason?.message || '';
      if (msg.includes('Aborted(') || msg.includes('WebAssembly.instantiate')) {
        event.preventDefault();
      }
    };
    window.addEventListener('unhandledrejection', handleUnhandledRejection);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handleFlush);
      window.removeEventListener('beforeunload', handleFlush);
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
    };
  }, []);


  useEffect(() => {
    let active = true;
    const unsubscribe = subscribeFirebaseAuthState((fbUser) => {
      if (!active) return;
      if (!fbUser || (!fbUser.uid && !fbUser.email)) return;
      explicitLogoutRef.current = false;

      const registered = registerGoogleUser(fbUser);
      const isAdminEmail =
        Boolean(registered.email) &&
        registered.email!.trim().toLowerCase() === 'afesantos@hotmail.com';
      const normalizedUser: UserProfile = normalizeAdminIdentity({
        ...registered,
        provider: 'google',
        isAnonymous: false,
        role: isAdminEmail ? 'admin' : registered.role,
      });

      setCurrentUser((prev) => {
        if (
          prev &&
          !prev.isAnonymous &&
          prev.uid === normalizedUser.uid &&
          prev.email === normalizedUser.email &&
          prev.name === normalizedUser.name &&
          prev.role === normalizedUser.role
        ) {
          return prev;
        }
        saveStoredUser(normalizedUser);
        if (isEffectiveAdmin(normalizedUser) && (!prev || !isEffectiveAdmin(prev))) {
          showToast(`Sessão iniciada como Administrador (${normalizedUser.name || normalizedUser.email}).`);
        }
        return normalizedUser;
      });
      setAuthModalOpen(false);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (currentUser && !currentUser.isAnonymous) {
      saveStoredUser(currentUser);
    }
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser || currentUser.isAnonymous) return;
    const userKey = currentUser.uid || currentUser.email || 'default';
    const seenKey = `ex-libris:first-open-seen:${userKey}`;
    try {
      if (window.localStorage.getItem(seenKey) === '1') return;
      window.localStorage.setItem(seenKey, '1');
    } catch {
      // ignora falha de storage
    }

    setData((prev) => {
      const hasRealShelf = prev.shelves.some(
        (s) => s.id !== DEMO_SHELF_ID && s.name.trim().toLowerCase() !== DEMO_SHELF_NAME.toLowerCase()
      );
      if (hasRealShelf) return prev;
      const hasDemoShelf = prev.shelves.some(
        (s) => s.id === DEMO_SHELF_ID || s.name.trim().toLowerCase() === DEMO_SHELF_NAME.toLowerCase()
      );
      if (hasDemoShelf) return prev;
      const demoShelf = {
        id: DEMO_SHELF_ID,
        name: DEMO_SHELF_NAME,
        description: 'Estante padrão disponível para visualização do visitante anônimo.',
        color: '#24473A',
        capacity: 100,
        createdAt: new Date().toISOString(),
      } as (typeof prev.shelves)[number];
      return {
        ...prev,
        shelves: [demoShelf, ...prev.shelves],
      };
    });

    setSharedShelfIds((prev) => (prev.includes(DEMO_SHELF_ID) ? prev : [...prev, DEMO_SHELF_ID]));
  }, [currentUser]);




  const DEMO_SHELF_ID = 'shelf_demo_anonimo';
  const DEMO_SHELF_NAME = 'Estante de Demonstração';
const buildLoanWhatsAppUrl = ({
  borrowerName,
  borrowerPhone,
  bookTitle,
  dueDate,
  ownerName,
}: {
  borrowerName: string;
  borrowerPhone?: string;
  bookTitle: string;
  dueDate?: string;
  ownerName?: string;
}): string | null => {
  const digits = (borrowerPhone || '').replace(/\D/g, '');
  if (!digits) return null;
  const phone = digits.length === 10 || digits.length === 11 ? `55${digits}` : digits;
  const dueText = dueDate ? ` com previsão de devolução em ${dueDate}` : '';
  const sender = ownerName ? ` — ${ownerName} (Ex Libris)` : ' — Ex Libris';
  const text =
    `Olá, ${borrowerName}!\n\n` +
    `Passando para lembrar sobre o livro "${bookTitle}" que está emprestado com você${dueText}.\n\n` +
    `Quando puder, me avise para combinarmos a devolução. Obrigado!${sender}`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
};

  const handleRequestLoanViaWhatsApp = (loan: {
    borrowerName?: string;
    borrowerPhone?: string;
    bookTitle?: string;
    dueDate?: string;
  }) => {
    const url = buildLoanWhatsAppUrl({
      borrowerName: loan.borrowerName || 'leitor',
      borrowerPhone: loan.borrowerPhone,
      bookTitle: loan.bookTitle || 'livro',
      dueDate: loan.dueDate,
      ownerName: currentUser?.name,
    });
    if (!url) {
      showToast('Cadastre o telefone/WhatsApp de quem pegou o livro para enviar a solicitação.', 'err');
      return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const DELETED_SHELVES_KEY = 'ex-libris:deleted-shelves:v1';
  const [deletedShelfIds, setDeletedShelfIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(DELETED_SHELVES_KEY);
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
    } catch {
      return [];
    }
  });

  const markShelfDeleted = (shelfId: string) => {
    setDeletedShelfIds((prev) => {
      if (prev.includes(shelfId)) return prev;
      const next = [...prev, shelfId];
      try {
        window.localStorage.setItem(DELETED_SHELVES_KEY, JSON.stringify(next));
      } catch {
        // ignora falha de storage
      }
      return next;
    });
  };

  const SHELF_OWNERS_KEY = 'ex-libris:shelf-owners:v1';
  const [shelfOwners, setShelfOwners] = useState<Record<string, string>>(() => {
    try {
      const raw = window.localStorage.getItem(SHELF_OWNERS_KEY);
      return raw ? (JSON.parse(raw) as Record<string, string>) : {};
    } catch {
      return {};
    }
  });

  const saveShelfOwner = (shelfId: string, ownerUid: string) => {
    setShelfOwners((prev) => {
      const next = { ...prev, [shelfId]: ownerUid };
      try {
        window.localStorage.setItem(SHELF_OWNERS_KEY, JSON.stringify(next));
      } catch {
        // Ignora falha de quota
      }
      return next;
    });
  };

  const getEffectiveShelfOwner = (shelfId: string): string | undefined => {
    const mapped = shelfOwners[shelfId];
    if (mapped) return mapped;
    const shelf = data.shelves.find((s) => s.id === shelfId) as
      | (Bookshelf & { ownerId?: string })
      | undefined;
    return shelf?.ownerId;
  };

  const removeShelfOwner = (shelfId: string) => {
    setShelfOwners((prev) => {
      const next = { ...prev };
      delete next[shelfId];
      try {
        window.localStorage.setItem(SHELF_OWNERS_KEY, JSON.stringify(next));
      } catch {
        // Ignora falha de quota
      }
      return next;
    });
  };

  const OWNER_PROFILES_KEY = 'ex-libris:owner-profiles:v1';
  const [ownerProfiles, setOwnerProfiles] = useState<Record<string, ShelfOwnerMeta>>(() => {
    try {
      const raw = window.localStorage.getItem(OWNER_PROFILES_KEY);
      return raw ? (JSON.parse(raw) as Record<string, ShelfOwnerMeta>) : {};
    } catch {
      return {};
    }
  });

  const saveOwnerProfile = (meta: ShelfOwnerMeta) => {
    if (!meta.uid) return;
    setOwnerProfiles((prev) => {
      const next = { ...prev, [meta.uid]: meta };
      try {
        window.localStorage.setItem(OWNER_PROFILES_KEY, JSON.stringify(next));
      } catch {
        // Ignora falha de quota
      }
      return next;
    });
  };

  const SHARED_SHELVES_KEY = 'ex-libris:shared-shelf-ids:v1';
  const [sharedShelfIds, setSharedShelfIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(SHARED_SHELVES_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const handleToggleShelfSharing = (shelfId: string, isShared: boolean) => {
    setSharedShelfIds((prev) => {
      const set = new Set(prev);
      if (isShared) set.add(shelfId);
      else set.delete(shelfId);
      const next = Array.from(set);
      try {
        window.localStorage.setItem(SHARED_SHELVES_KEY, JSON.stringify(next));
      } catch {
        // Ignora falha de quota
      }
      return next;
    });
    showToast(
      isShared
        ? 'Estante liberada para visualização por outras pessoas e anônimos.'
        : 'Estante definida como privada.'
    );
  };

  const assertCanManageShelf = (shelfId: string | undefined, actionLabel: string): boolean => {
    if (!canCreateShelf(currentUser)) {
      showToast(`Usuário anônimo não pode ${actionLabel}.`, 'err');
      setAuthModalOpen(true);
      return false;
    }
    const ownerId = shelfId ? getEffectiveShelfOwner(shelfId) : undefined;
    if (!canManageShelf(currentUser, ownerId)) {
      showToast(`Somente o dono da estante ou o Administrador pode ${actionLabel}.`, 'err');
      return false;
    }
    return true;
  };

  const openEditProfileModal = () => {
    if (!currentUser) return;
    setEditProfileName(currentUser.isAnonymous ? '' : currentUser.name || '');
    setEditProfileEmail(currentUser.isAnonymous ? '' : currentUser.email || '');
    setEditProfilePhoto(currentUser.photoUrl || '');
    setEditProfileOpen(true);
  };

  const handleProfilePhotoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Selecione uma imagem válida (JPG, PNG ou WebP).', 'err');
      e.target.value = '';
      return;
    }
    if (file.size > 1.5 * 1024 * 1024) {
      showToast('A imagem deve ter no máximo 1,5 MB.', 'err');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setEditProfilePhoto(reader.result);
        showToast('Foto carregada para pré-visualização.');
      }
    };
    reader.onerror = () => {
      showToast('Não foi possível ler a imagem selecionada.', 'err');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    const trimmedName = editProfileName.trim();
    const trimmedEmail = editProfileEmail.trim();
    const trimmedPhoto = editProfilePhoto.trim();
    const updated: UserProfile = normalizeAdminIdentity({
      ...currentUser,
      name: trimmedName || currentUser.name || 'Usuário',
      email: trimmedEmail || currentUser.email,
      photoUrl: trimmedPhoto || undefined,
      isAnonymous: false,
    });
    saveStoredUser(updated);
    setCurrentUser(updated);
    setEditProfileOpen(false);
    showToast('Dados do usuário atualizados.');
  };

  const handleLogout = async () => {
    try {
      await signOutFromFirebase();
    } catch {
      // Ignora erro caso tenha sido login manual ou anônimo
    }
    signOutUser();
    try {
      window.localStorage.removeItem('ex-libris:auth-draft');
      window.localStorage.removeItem('ex_libris_last_email');
    } catch {
      // Ignora falha de storage
    }
    explicitLogoutRef.current = true;
    setCurrentUser(null);
    setAuthSessionKey((k) => k + 1);
    setAuthModalOpen(true);
    setMenuOpen(false);
    showToast('Sessão encerrada com sucesso.');
  };

  const [sqliteReady, setSqliteReady] = useState(false);
  const cloudHydratedForUidRef = useRef<string | null>(null);
  const cloudSyncTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    initLibraryStorage()
      .then((loaded) => {
        if (!active) return;
        setData(loaded);
        setSqliteReady(true);
      })
      .catch((err) => {
        console.error('SQLite (sql.js) não pôde ser inicializado, usando localStorage:', err);
        if (active) setSqliteReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!currentUser) {
      const stored = loadStoredUser();
      if (stored && !stored.isAnonymous && !explicitLogoutRef.current) {
        setCurrentUser(stored);
        return;
      }
      if (explicitLogoutRef.current) {
        setAuthModalOpen(true);
      }
    } else {
      explicitLogoutRef.current = false;
    }
  }, [currentUser]);

  useEffect(() => {
    if (!sqliteReady) return;
    try {
      saveLibraryData(data);
    } catch (err) {
      console.error('Falha ao salvar dados da biblioteca:', err);
    }

    const uid = currentUser?.uid;
    if (!uid || currentUser?.isAnonymous || !isFirebaseConfigured()) return;
    if (cloudHydratedForUidRef.current !== uid) return;

    if (cloudSyncTimerRef.current !== null) {
      window.clearTimeout(cloudSyncTimerRef.current);
    }
    cloudSyncTimerRef.current = window.setTimeout(() => {
      cloudSyncTimerRef.current = null;
      void syncUserLibraryToFirestore(uid, data, {
        name: currentUser.name,
        email: currentUser.email,
      }).catch((err) => {
        console.error('[App] Falha ao sincronizar acervo com Firestore:', err);
      });
    }, 900);

    return () => {
      if (cloudSyncTimerRef.current !== null) {
        window.clearTimeout(cloudSyncTimerRef.current);
        cloudSyncTimerRef.current = null;
      }
    };
  }, [data, sqliteReady, currentUser]);

  useEffect(() => {
    const uid = currentUser?.uid;
    if (!sqliteReady || !uid || currentUser?.isAnonymous || !isFirebaseConfigured()) return;
    if (cloudHydratedForUidRef.current === uid) return;

    let active = true;
    fetchUserLibraryFromFirestore(uid)
      .then((cloud) => {
        if (!active) return;
        cloudHydratedForUidRef.current = uid;

        if (cloud && (cloud.shelves.length > 0 || cloud.books.length > 0 || cloud.loans.length > 0)) {
          setData((prev) => {
            const hasLocalData = prev.shelves.length > 0 || prev.books.length > 0 || prev.loans.length > 0;
            if (!hasLocalData) {
              return {
                ...prev,
                shelves: cloud.shelves,
                books: cloud.books,
                loans: cloud.loans,
              };
            }
            const shelfMap = new Map(cloud.shelves.map((s) => [s.id, s]));
            prev.shelves.forEach((s) => {
              if (!shelfMap.has(s.id)) shelfMap.set(s.id, s);
            });
            const bookMap = new Map(cloud.books.map((b) => [b.id, b]));
            prev.books.forEach((b) => {
              if (!bookMap.has(b.id)) bookMap.set(b.id, b);
            });
            const loanMap = new Map(cloud.loans.map((l) => [l.id, l]));
            prev.loans.forEach((l) => {
              if (!loanMap.has(l.id)) loanMap.set(l.id, l);
            });
            return {
              ...prev,
              shelves: Array.from(shelfMap.values()),
              books: Array.from(bookMap.values()),
              loans: Array.from(loanMap.values()),
            };
          });
        } else {
          setData((prev) => {
            if (prev.shelves.length > 0 || prev.books.length > 0 || prev.loans.length > 0) {
              void syncUserLibraryToFirestore(uid, prev, {
                name: currentUser.name,
                email: currentUser.email,
              }).catch(() => {});
            }
            return prev;
          });
        }
      })
      .catch((err) => {
        console.error('[App] Falha ao carregar acervo do Firestore:', err);
      });

    return () => {
      active = false;
    };
  }, [currentUser, sqliteReady]);

  useEffect(() => {
    if (deletedShelfIds.length === 0) return;
    const deletedSet = new Set(deletedShelfIds);
    setData((prev) => {
      const filtered = prev.shelves.filter((s) => !deletedSet.has(s.id));
      if (filtered.length === prev.shelves.length) return prev;
      return { ...prev, shelves: filtered };
    });
    setSharedShelfIds((prev) => prev.filter((id) => !deletedSet.has(id)));
  }, [deletedShelfIds]);


  const showToast = (text: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 3200);
  };

  // Leitura global via Scanner de Mão USB (HID)
  useUsbScanner({
    enabled: !bookFormOpen && !lendModalOpen,
    onScan: async (code, isIsbn13) => {
      const cleaned = cleanIsbn(code);
      const matches = data.books.filter(
        (b) =>
          (cleaned.length >= 10 && cleanIsbn(b.isbn) === cleaned) ||
          b.isbn.toLowerCase() === code.toLowerCase()
      );
      const existing = matches[0];

      if (existing) {
        setScannerOpen(false);
        setDuplicateUsbBook(existing);
        return;
      }

      if (isIsbn13 || cleaned.length === 10 || cleaned.length === 13) {
        showToast(`ISBN${isIsbn13 ? '-13' : ''} lido (${cleaned}). Buscando dados...`);
        try {
          const result = await lookupBookByIsbn(cleaned);
          setScannerOpen(false);
          setEditingBook(null);
          if (result) {
            setPrefillLookup(result);
            setPrefillIsbn(undefined);
            showToast(`Dados encontrados via ${result.source}!`);
          } else {
            setPrefillLookup(null);
            setPrefillIsbn(cleaned);
            showToast('ISBN lido, mas não encontrado online. Preencha manualmente.', 'err');
          }
          setBookFormOpen(true);
        } catch {
          setScannerOpen(false);
          setEditingBook(null);
          setPrefillLookup(null);
          setPrefillIsbn(cleaned);
          showToast('Falha na consulta online. Preencha os dados manualmente.', 'err');
          setBookFormOpen(true);
        }
      } else {
        showToast(`Código lido via USB: ${code}`);
      }
    },
  });

  const visibleShelves = useMemo(() => {
    if (currentUser?.isAnonymous) {
      const filtered = data.shelves.filter(
        (s) => sharedShelfIds.includes(s.id) || s.id === DEMO_SHELF_ID
      );
      if (filtered.some((s) => s.id === DEMO_SHELF_ID)) {
        return filtered;
      }
      const fallbackDemoShelf = {
        id: DEMO_SHELF_ID,
        name: DEMO_SHELF_NAME,
        description: 'Estante padrão disponível para visualização do visitante anônimo.',
        color: '#24473A',
        capacity: 100,
        createdAt: new Date().toISOString(),
      } as (typeof data.shelves)[number];
      return [fallbackDemoShelf, ...filtered];
    }
    const deletedSet = new Set(deletedShelfIds);
    const activeShelves = data.shelves.filter((s) => !deletedSet.has(s.id));
    const hasRealShelf = activeShelves.some(
      (s) => s.id !== DEMO_SHELF_ID && s.name.trim().toLowerCase() !== DEMO_SHELF_NAME.toLowerCase()
    );
    if (hasRealShelf) {
      return activeShelves.filter(
        (s) => s.id !== DEMO_SHELF_ID && s.name.trim().toLowerCase() !== DEMO_SHELF_NAME.toLowerCase()
      );
    }
    return activeShelves;
  }, [currentUser, data.shelves, sharedShelfIds, deletedShelfIds]);

  const visibleShelfIds = useMemo(
    () => new Set(visibleShelves.map((s) => s.id)),
    [visibleShelves]
  );

  const isEffectiveAdmin = (user: UserProfile | null | undefined): boolean => {
    if (!user) return false;
    const email = (user.email || '').trim().toLowerCase();
    return isAdminUser(user) || user.role === 'admin' || email === 'afesantos@hotmail.com';
  };

  const visibleBooks = useMemo(() => {
    if (currentUser?.isAnonymous) {
      const fromVisibleShelves = data.books.filter((b) => visibleShelfIds.has(b.shelfId));
      const pool = fromVisibleShelves.length > 0 ? fromVisibleShelves : data.books;
      return pool.slice(0, 2);
    }
    if (isEffectiveAdmin(currentUser)) {
      return data.books;
    }
    return data.books.filter((b) => visibleShelfIds.has(b.shelfId));
  }, [currentUser, data.books, visibleShelfIds, currentUser?.email, currentUser?.role]);

  const visibleBookIds = useMemo(
    () => new Set(visibleBooks.map((b) => b.id)),
    [visibleBooks]
  );

  const visibleLoans = useMemo(() => {
    if (currentUser?.isAnonymous) {
      return data.loans.filter((l) => visibleBookIds.has(l.bookId));
    }
    return data.loans;
  }, [currentUser, data.loans, visibleBookIds]);

  const booksById = useMemo(() => {
    const map = new Map<string, Book>();
    for (const b of data.books) {
      map.set(b.id, b);
    }
    return map;
  }, [data.books]);

  const loansById = useMemo(() => {
    const map = new Map<string, LoanRecord>();
    for (const l of data.loans) {
      map.set(l.id, l);
    }
    return map;
  }, [data.loans]);

  const mergedShelfOwners = useMemo<Record<string, string>>(() => {
    const merged: Record<string, string> = { ...shelfOwners };
    for (const s of data.shelves) {
      const sOwner = (s as Bookshelf & { ownerId?: string }).ownerId;
      if (sOwner && !merged[s.id]) merged[s.id] = sOwner;
    }
    return merged;
  }, [shelfOwners, data.shelves]);

  const userEditableShelves = useMemo(() => {
    if (isEffectiveAdmin(currentUser)) return visibleShelves;
    if (!currentUser?.uid) return visibleShelves;
    return visibleShelves.filter((s) => {
      const ownerId =
        mergedShelfOwners[s.id] ||
        (s as Bookshelf & { ownerId?: string }).ownerId ||
        '';
      return !ownerId || ownerId === currentUser.uid;
    });
  }, [currentUser, visibleShelves, mergedShelfOwners]);

  const availableOwners = useMemo<ShelfOwnerMeta[]>(() => {
    const adminEmail = getAdminEmail();
    const map = new Map<string, ShelfOwnerMeta>();

    for (const acc of listRegisteredUsers()) {
      map.set(acc.uid, {
        uid: acc.uid,
        name: acc.name,
        email: acc.email,
      });
    }

    for (const profile of Object.values(ownerProfiles)) {
      const email = (profile.email || '').trim().toLowerCase();
      if (!profile.uid || profile.uid.startsWith('admin-')) continue;
      if (email && email === adminEmail) continue;
      if (!map.has(profile.uid)) {
        map.set(profile.uid, profile);
      }
    }

    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }, [ownerProfiles, currentUser]);

  const userShelvesForSettings = useMemo(
    () =>
      data.shelves
        .filter((s) => isAdminUser(currentUser) || mergedShelfOwners[s.id] === currentUser?.uid)
        .map((s) => ({
          id: s.id,
          code: s.code,
          name: s.name,
          room: s.room,
          isShared: sharedShelfIds.includes(s.id),
        })),
    [data.shelves, currentUser, mergedShelfOwners, sharedShelfIds]
  );

  const selectedBook = useMemo(
    () => data.books.find((b) => b.id === selectedBookId) || null,
    [data.books, selectedBookId]
  );

  const overdueLoansCount = useMemo(
    () => data.loans.filter((l) => !l.returnedAt && isLoanOverdue(l)).length,
    [data.loans]
  );

  const activeLoansCount = useMemo(
    () => data.loans.filter((l) => !l.returnedAt).length,
    [data.loans]
  );

  const availableBooks = useMemo(
    () => data.books.filter((b) => !getActiveLoan(b.id, data.loans)),
    [data.books, data.loans]
  );

  const validateBookCompleteness = (
    bookData: Omit<Book, 'id' | 'createdAt'>
  ): string | null => {
    const title = (bookData.title || '').trim();
    const author = (bookData.author || '').trim();
    const shelfId = (bookData.shelfId || '').trim();
    const publisher = (bookData.publisher || '').trim();
    const rawIsbn = (bookData.isbn || '').replace(/[^0-9Xx]/g, '');

    if (!title && !author && !publisher && !rawIsbn) {
      return 'Preencha os dados do livro antes de salvar (não é permitido cadastrar com todos os campos em branco).';
    }
    if (!title || /^livro\s+isbn\s+/i.test(title)) {
      return 'Informe o título real do livro antes de salvar.';
    }
    if (!author || /^autor\s+n[aã]o\s+informado$/i.test(author)) {
      return 'Informe o autor do livro antes de salvar.';
    }
    if (!shelfId) {
      return 'Selecione ou crie uma estante antes de salvar o livro.';
    }
    const hasShelf = data.shelves.some((s) => s.id === shelfId);
    if (!hasShelf) {
      return 'A estante selecionada não existe mais. Escolha uma estante válida.';
    }
    if (rawIsbn && rawIsbn.length !== 10 && rawIsbn.length !== 13) {
      return 'ISBN inválido: informe um código com 10 ou 13 dígitos.';
    }
    return null;
  };

  const ensureOnline = (actionLabel: string): boolean => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      showToast(`Sem conexão com a internet para ${actionLabel}. Conecte-se para continuar.`, 'err');
      return false;
    }
    return true;
  };

  const REQUIRE_SHELF_MESSAGE =
    'É necessário incluir pelo menos uma estante para o registro do livro.';

  const redirectToShelfRegistration = (message: string = REQUIRE_SHELF_MESSAGE) => {
    setBookFormOpen(false);
    setScannerOpen(false);
    setActiveTab('estantes');
    showToast(message, 'err');
  };

  const ensureShelfForBookFlow = (
    flow: 'save' | 'scan' | 'isbn' = 'save'
  ): boolean => {
    const hasShelf = visibleShelves.length > 0 || data.shelves.length > 0;
    if (hasShelf) return true;

    if (flow === 'save') {
      redirectToShelfRegistration(
        'Você ainda não possui estante cadastrada. Cadastre uma estante para salvar o livro.'
      );
    } else if (flow === 'scan') {
      redirectToShelfRegistration(
        'Para escanear código ou capa, é necessário incluir pelo menos uma estante para o registro do livro.'
      );
    } else {
      redirectToShelfRegistration(
        'Para buscar ou informar ISBN, é necessário incluir pelo menos uma estante para o registro do livro.'
      );
    }
    return false;
  };

  // Book CRUD
  const handleSaveBook = (
    bookData: Omit<Book, 'id' | 'createdAt'>,
    existingId?: string,
    quantity: number = 1
  ) => {
    if (!ensureOnline(existingId ? 'editar este livro' : 'salvar este livro')) return;
    if (!existingId && !ensureShelfForBookFlow('save')) {
      return;
    }

    const userOwnedShelves =
      currentUser && !currentUser.isAnonymous && currentUser.uid
        ? visibleShelves.filter((s) => {
            const ownerId =
              mergedShelfOwners[s.id] ||
              (s as Bookshelf & { ownerId?: string }).ownerId ||
              '';
            return !ownerId || ownerId === currentUser.uid;
          })
        : visibleShelves;
    const resolvedShelfId =
      bookData.shelfId ||
      preferredShelfId ||
      userOwnedShelves[0]?.id ||
      visibleShelves[0]?.id ||
      '';
    const normalizedBookData = {
      ...bookData,
      shelfId: resolvedShelfId,
    };

    const completenessError = validateBookCompleteness(normalizedBookData);
    if (completenessError) {
      showToast(completenessError, 'err');
      return;
    }

    if (existingId) {
      const currentBook = data.books.find((b) => b.id === existingId);
      if (currentBook && !assertCanManageShelf(currentBook.shelfId, 'editar este livro')) {
        return;
      }
      if (!assertCanManageShelf(normalizedBookData.shelfId, 'mover/editar livros nesta estante')) {
        return;
      }
    } else {
      if (!assertCanManageShelf(normalizedBookData.shelfId, 'cadastrar livros nesta estante')) {
        return;
      }
    }
    if (existingId) {
      const ownerInfo = buildOwnerFromUser(currentUser);
      setData((prev) => {
        const next: LibraryData = {
          ...prev,
          books: prev.books.map((b) => {
            if (b.id !== existingId) return b;
            const preservedOwner =
              (b as Book & { ownerId?: string; ownerName?: string; ownerEmail?: string }).ownerId
                ? {}
                : ownerInfo
                  ? {
                      ownerId: ownerInfo.ownerId,
                      ownerName: ownerInfo.ownerName,
                      ownerEmail: ownerInfo.ownerEmail,
                    }
                  : {};
            return { ...b, ...normalizedBookData, ...preservedOwner };
          }),
        };
        try {
          saveLibraryData(next);
        } catch (err) {
          console.error('Falha ao persistir edição do livro:', err);
        }
        return next;
      });
      if (ownerInfo) {
        saveBookOwnerInfo(existingId, ownerInfo);
      }
      showToast(`“${normalizedBookData.title}” atualizado.`);
    } else {
      const count = Math.max(1, Math.min(50, Math.floor(quantity || 1)));
      const now = new Date().toISOString();
      const newBooks: Book[] = [];

      const ownerInfo = buildOwnerFromUser(currentUser);
      const occupiedPositions = new Set(
        data.books
          .filter(
            (b) =>
              b.shelfId === normalizedBookData.shelfId &&
              b.shelfLevel === normalizedBookData.shelfLevel
          )
          .map((b) => b.position)
      );
      let nextPos = Math.max(1, normalizedBookData.position);
      for (let i = 0; i < count; i++) {
        while (occupiedPositions.has(nextPos)) {
          nextPos++;
        }
        occupiedPositions.add(nextPos);
        const newBookId = createId('bk');
        const bookWithOwner = {
          ...normalizedBookData,
          ...(ownerInfo
            ? {
                ownerId: ownerInfo.ownerId,
                ownerName: ownerInfo.ownerName,
                ownerEmail: ownerInfo.ownerEmail,
              }
            : {}),
          position: nextPos,
          id: newBookId,
          createdAt: now,
        } as Book;
        nextPos++;
        if (ownerInfo) {
          saveBookOwnerInfo(newBookId, ownerInfo);
        }
        newBooks.push(bookWithOwner);
      }

      setData((prev) => {
        const next: LibraryData = {
          ...prev,
          books: [...newBooks, ...prev.books],
        };
        try {
          saveLibraryData(next);
        } catch (err) {
          console.error('Falha ao persistir novo livro:', err);
        }
        return next;
      });
      // Volta para a tela principal (Catálogo) após salvar o livro
      setHighlightedBookId(null);
      setActiveTab('catalogo');
      const savedLoc = getLocationCode(newBooks[0], data.shelves);
      showToast(
        count > 1
          ? `${count} exemplares de “${normalizedBookData.title}” salvos em ${savedLoc}!`
          : `“${normalizedBookData.title}” salvo em ${savedLoc}!`
      );
    }
    setEditingBook(null);
    setPrefillLookup(null);
    setPrefillIsbn(undefined);
    setIsCopyPrefill(false);
  };

  const openAddCopyForm = (book: Book) => {
    if (!assertCanManageShelf(book.shelfId, 'adicionar cópias nesta estante')) return;
    setEditingBook(null);
    setIsCopyPrefill(true);
    setPrefillIsbn(undefined);
    setPrefillLookup({
      isbn: book.isbn,
      title: book.title,
      subtitle: book.subtitle,
      author: book.author,
      publisher: book.publisher,
      year: book.year,
      pages: book.pages,
      genre: book.genre,
      language: book.language,
      coverUrl: book.coverUrl,
      synopsis: book.synopsis,
      source: 'Cópia do acervo',
    });
    setBookFormOpen(true);
  };

  const handleUpdateBook = (bookId: string, patch: Partial<Book>, toastMessage?: string) => {
    const target = data.books.find((b) => b.id === bookId);
    if (!assertCanManageShelf(target?.shelfId, 'alterar este livro')) return;
    if (patch.shelfId && patch.shelfId !== target?.shelfId) {
      if (!assertCanManageShelf(patch.shelfId, 'mover livros para esta estante')) return;
    }
    setData((prev) => ({
      ...prev,
      books: prev.books.map((b) => (b.id === bookId ? { ...b, ...patch } : b)),
    }));
    if (toastMessage) {
      showToast(toastMessage);
    }
  };

  const handleDeleteBook = (book: Book) => {
    if (!ensureOnline('excluir este livro')) return;
    if (!assertCanManageShelf(book.shelfId, 'excluir este livro')) return;
    removeBookOwnerInfo(book.id);
    setData((prev) => {
      const next: LibraryData = {
        ...prev,
        books: prev.books.filter((b) => b.id !== book.id),
        loans: prev.loans.filter((l) => l.bookId !== book.id),
      };
      try {
        saveLibraryData(next);
      } catch (err) {
        console.error('Falha ao persistir exclusão do livro:', err);
      }
      return next;
    });
    if (selectedBookId === book.id) setSelectedBookId(null);
    showToast(`“${book.title}” removido do acervo.`);
  };

  const handleChangeReadStatus = (bookId: string, status: ReadStatus) => {
    const target = data.books.find((b) => b.id === bookId);
    if (!assertCanManageShelf(target?.shelfId, 'alterar o status de leitura deste livro')) return;
    setData((prev) => ({
      ...prev,
      books: prev.books.map((b) =>
        b.id === bookId
          ? {
              ...b,
              readStatus: status,
              finishedAt: status === 'lido' ? b.finishedAt || getTodayISO() : undefined,
            }
          : b
      ),
    }));
  };

  const normalizeShelfLevels = (rawLevels: unknown): number => {
    const parsed = Number(rawLevels);
    if (!Number.isFinite(parsed)) return 1;
    return Math.max(1, Math.min(20, Math.floor(parsed)));
  };

  // Shelves CRUD
  const handleSaveShelf = (
    shelfData: Omit<Bookshelf, 'id'>,
    existingId?: string,
    ownerOverride?: ShelfOwnerMeta
  ) => {
    if (!ensureOnline(existingId ? 'atualizar esta estante' : 'criar esta estante')) return;
    if (!canCreateShelf(currentUser)) {
      showToast('Usuário anônimo não pode criar ou editar estantes.', 'err');
      setAuthModalOpen(true);
      return;
    }
    const admin = isAdminUser(currentUser);
    if (existingId) {
      const ownerId = getEffectiveShelfOwner(existingId);
      if (!canManageShelf(currentUser, ownerId)) {
        showToast('Somente o criador da estante ou o Administrador pode alterá-la.', 'err');
        return;
      }
      if (admin && ownerOverride?.uid) {
        saveShelfOwner(existingId, ownerOverride.uid);
        saveOwnerProfile(ownerOverride);
        void transferShelfOwnershipInFirestore(existingId, ownerOverride).catch((err) => {
          console.error('Falha ao sincronizar proprietário no Firestore:', err);
          showToast(
            'Proprietário salvo localmente, mas falhou ao sincronizar no Firestore.',
            'err'
          );
        });
      }
      setData((prev) => ({
        ...prev,
        shelves: prev.shelves.map((s) =>
          s.id === existingId
            ? ({
                ...s,
                ...shelfData,
                levels: normalizeShelfLevels(shelfData.levels ?? s.levels),
                ...(admin && ownerOverride?.uid
                  ? {
                      ownerId: ownerOverride.uid,
                      ownerName: ownerOverride.name,
                      ownerEmail: ownerOverride.email,
                    }
                  : {}),
              } as Bookshelf)
            : s
        ),
      }));
      showToast(`Estante “${shelfData.name}” atualizada.`);
    } else {
      const baseOwner: ShelfOwnerMeta | null =
        admin && ownerOverride?.uid
          ? ownerOverride
          : currentUser?.uid
            ? {
                uid: currentUser.uid,
                name: currentUser.name,
                email: currentUser.email || undefined,
              }
            : null;
      const normalizedLevels = normalizeShelfLevels(shelfData.levels);
      const newShelf: Bookshelf = {
        ...shelfData,
        levels: normalizedLevels,
        ...(baseOwner
          ? {
              ownerId: baseOwner.uid,
              ownerName: baseOwner.name,
              ownerEmail: baseOwner.email,
            }
          : {}),
        id: createId('shelf'),
      };
      const effectiveOwner: ShelfOwnerMeta | null =
        admin && ownerOverride?.uid
          ? ownerOverride
          : currentUser?.uid
            ? {
                uid: currentUser.uid,
                name: currentUser.name,
                email: currentUser.email || undefined,
              }
            : null;
      if (effectiveOwner) {
        saveShelfOwner(newShelf.id, effectiveOwner.uid);
        saveOwnerProfile(effectiveOwner);
      }
      setData((prev) => ({
        ...prev,
        shelves: [
          ...prev.shelves.filter(
            (s) => s.id !== DEMO_SHELF_ID && s.name.trim().toLowerCase() !== DEMO_SHELF_NAME.toLowerCase()
          ),
          newShelf,
        ],
      }));
      showToast(`Estante “${newShelf.name}” criada!`);
    }
  };

  const handleQuickCreateShelf = (shelfData: Omit<Bookshelf, 'id'>): Bookshelf => {
    if (!canCreateShelf(currentUser)) {
      showToast('Usuário anônimo não pode criar estantes.', 'err');
      setAuthModalOpen(true);
      throw new Error('Usuário anônimo não pode criar estantes.');
    }
    const newShelf: Bookshelf = {
      ...shelfData,
      levels: normalizeShelfLevels(shelfData.levels),
      id: createId('shelf'),
    };
    const shelfWithOwner = {
      ...newShelf,
      ...(currentUser?.uid ? { ownerId: currentUser.uid } : {}),
    } as Bookshelf;
    if (currentUser?.uid) {
      saveShelfOwner(newShelf.id, currentUser.uid);
    }
    setData((prev) => {
      const next: LibraryData = {
        ...prev,
        shelves: [
          ...prev.shelves.filter(
            (s) => s.id !== DEMO_SHELF_ID && s.name.trim().toLowerCase() !== DEMO_SHELF_NAME.toLowerCase()
          ),
          shelfWithOwner,
        ],
      };
      try {
        saveLibraryData(next);
      } catch (err) {
        console.error('Falha ao persistir nova estante:', err);
      }
      return next;
    });
    showToast(`Estante “${newShelf.name}” criada e selecionada!`);
    return newShelf;
  };

  const handleDeleteShelf = (shelfId: string) => {
    if (!ensureOnline('excluir esta estante')) return;
    if (!canCreateShelf(currentUser)) {
      showToast('Usuário anônimo não pode deletar estantes.', 'err');
      setAuthModalOpen(true);
      return;
    }
    const ownerId = getEffectiveShelfOwner(shelfId);
    if (!canManageShelf(currentUser, ownerId)) {
      showToast('Somente o criador da estante ou o Administrador pode deletá-la.', 'err');
      return;
    }
    const booksInShelf = data.books.filter((b) => b.shelfId === shelfId);
    if (booksInShelf.length > 0) {
      showToast(
        `Esta estante possui ${booksInShelf.length} ${booksInShelf.length === 1 ? 'livro' : 'livros'}. Mova ou exclua-os antes de remover a estante.`,
        'err'
      );
      return;
    }
    markShelfDeleted(shelfId);
    removeShelfOwner(shelfId);
    setSharedShelfIds((prev) => prev.filter((id) => id !== shelfId));
    setData((prev) => ({
      ...prev,
      shelves: prev.shelves.filter((s) => s.id !== shelfId),
    }));
    showToast('Estante removida.');
  };

  const handleReorganizeShelf = (shelfId: string, mode: 'titulo' | 'autor') => {
    setData((prev) => {
      const updated = prev.books.map((b) => ({ ...b }));
      const shelf = prev.shelves.find((s) => s.id === shelfId);
      if (!shelf) return prev;

      for (let lvl = 1; lvl <= shelf.levels; lvl++) {
        const levelBooks = updated
          .filter((b) => b.shelfId === shelfId && b.shelfLevel === lvl)
          .sort((a, b) => {
            if (mode === 'titulo') {
              return normalizeForSort(a.title).localeCompare(normalizeForSort(b.title), 'pt-BR');
            }
            const cmp = a.author.localeCompare(b.author, 'pt-BR');
            return cmp !== 0
              ? cmp
              : normalizeForSort(a.title).localeCompare(normalizeForSort(b.title), 'pt-BR');
          });
        levelBooks.forEach((bk, idx) => {
          bk.position = idx + 1;
        });
      }
      return { ...prev, books: updated };
    });
  };

  // Loans
  const handleConfirmLend = (payload: {
    bookId: string;
    borrowerName: string;
    borrowerContact?: string;
    loanDate: string;
    dueDate: string;
    notes?: string;
  }) => {
    if (!ensureOnline('registrar empréstimo')) return;
    const targetBook = data.books.find((b) => b.id === payload.bookId);
    if (!assertCanManageShelf(targetBook?.shelfId, 'emprestar livros desta estante')) return;
    const alreadyLoaned = data.loans.some((l) => l.bookId === payload.bookId && !l.returnedAt);
    if (alreadyLoaned) {
      showToast('Este exemplar já possui um empréstimo em aberto.', 'err');
      return;
    }
    const loan: LoanRecord = {
      id: createId('ln'),
      ...payload,
    };
    setData((prev) => ({
      ...prev,
      loans: [loan, ...prev.loans],
    }));
    const book = data.books.find((b) => b.id === payload.bookId);
    showToast(`Empréstimo registrado para ${payload.borrowerName}${book ? ` (${book.title})` : ''}.`);
  };

  const handleReturnLoan = (loanId: string) => {
    if (!ensureOnline('registrar devolução')) return;
    const loan = loansById.get(loanId);
    const targetBook = loan ? booksById.get(loan.bookId) : undefined;
    if (!assertCanManageShelf(targetBook?.shelfId, 'registrar devolução nesta estante')) return;
    const today = getTodayISO();
    setData((prev) => ({
      ...prev,
      loans: prev.loans.map((l) => (l.id === loanId ? { ...l, returnedAt: today } : l)),
    }));
    showToast('Devolução registrada! O livro voltou para a estante.');
  };

  const handleExtendLoan = (loanId: string, extraDays: number) => {
    const loan = loansById.get(loanId);
    const targetBook = loan ? booksById.get(loan.bookId) : undefined;
    if (!assertCanManageShelf(targetBook?.shelfId, 'prorrogar empréstimo nesta estante')) return;
    setData((prev) => ({
      ...prev,
      loans: prev.loans.map((l) =>
        l.id === loanId ? { ...l, dueDate: addDaysISO(l.dueDate, extraDays) } : l
      ),
    }));
    showToast(`Prazo estendido em +${extraDays} dias.`);
  };

  const handleDeleteLoan = (loanId: string) => {
    if (!ensureOnline('excluir empréstimo')) return;
    const loan = loansById.get(loanId);
    const targetBook = loan ? booksById.get(loan.bookId) : undefined;
    if (!assertCanManageShelf(targetBook?.shelfId, 'excluir empréstimo nesta estante')) return;
    setData((prev) => ({
      ...prev,
      loans: prev.loans.filter((l) => l.id !== loanId),
    }));
    showToast('Registro de empréstimo removido.');
  };

  // Navigation shortcuts
  const handleLocateBook = (book: Book) => {
    setHighlightedBookId(book.id);
    setActiveTab('estantes');
  };

  const handleGenerateLabelForBook = (bookId: string) => {
    setLabelPreselectedShelf(null);
    setLabelPreselectedBooks([bookId]);
    setActiveTab('etiquetas');
  };

  const handlePrintShelfLabels = (shelfId: string) => {
    setLabelPreselectedBooks([]);
    setLabelPreselectedShelf(shelfId);
    setActiveTab('etiquetas');
  };

  // Import / Export / Reset
  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isAdminUser(currentUser)) {
      showToast('Somente o Administrador pode importar backup global.', 'err');
      e.target.value = '';
      setMenuOpen(false);
      return;
    }
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const imported = await importLibraryJson(file);
      setData(imported);
      showToast(`Backup restaurado: ${imported.books.length} livros carregados.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao importar backup.', 'err');
    } finally {
      e.target.value = '';
      setMenuOpen(false);
    }
  };

  const handleResetDemo = () => {
    if (!isAdminUser(currentUser)) {
      showToast('Somente o Administrador pode restaurar os livros de exemplo.', 'err');
      setMenuOpen(false);
      return;
    }
    setData(createSeedData());
    setMenuOpen(false);
    showToast('Acervo de exemplo restaurado.');
  };

  const handleClearCatalogBooks = async () => {
    if (!ensureOnline('limpar os livros do Catálogo')) return;
    if (!isEffectiveAdmin(currentUser)) {
      showToast('Somente o Administrador pode limpar os livros do Catálogo.', 'err');
      return;
    }
    data.books.forEach((b) => removeBookOwnerInfo(b.id));
    const clearedData: LibraryData = {
      ...data,
      books: [],
      loans: [],
    };
    if (typeof clearAllLibraryData === 'function') {
      await clearAllLibraryData(clearedData);
    }
    setData(clearedData);
    setSelectedBookId(null);
    setHighlightedBookId(null);
    showToast('Todos os livros do Catálogo e banco de dados foram excluídos.');
  };

  const handleClearAllData = async () => {
    if (!ensureOnline('limpar todos os dados')) return;
    if (!isEffectiveAdmin(currentUser)) {
      showToast('Somente o Administrador pode limpar todos os dados.', 'err');
      return;
    }
    const deletedIds = Array.from(
      new Set([
        ...deletedShelfIds,
        ...data.shelves.map((s) => s.id),
        ...sharedShelfIds,
      ])
    );
    const emptyData = {
      version: (data as LibraryData & { version?: number }).version ?? 1,
      books: [],
      shelves: [],
      loans: [],
    } as LibraryData;

    data.books.forEach((b) => removeBookOwnerInfo(b.id));
    await clearAllLibraryData(emptyData);

    setData(emptyData);
    setSelectedBookId(null);
    setHighlightedBookId(null);
    setSharedShelfIds([]);
    setShelfOwners({});
    setOwnerProfiles({});
    setDeletedShelfIds(deletedIds);

    try {
      window.localStorage.removeItem(SHARED_SHELVES_KEY);
      window.localStorage.removeItem(SHELF_OWNERS_KEY);
      window.localStorage.removeItem(OWNER_PROFILES_KEY);
      window.localStorage.setItem(DELETED_SHELVES_KEY, JSON.stringify(deletedIds));

      const keysToRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (!k) continue;
        if (
          k.startsWith('ex-libris:book-owner') ||
          k.startsWith('ex-libris:shelf-owner') ||
          k.startsWith('ex-libris:first-open-seen') ||
          k.startsWith('exlibris:library') ||
          k.startsWith('ex-libris:library')
        ) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => window.localStorage.removeItem(k));
    } catch {
      // ignora falha de storage
    }

    try {
      if (typeof window.indexedDB !== 'undefined' && typeof window.indexedDB.databases === 'function') {
        const dbs = await window.indexedDB.databases();
        for (const db of dbs) {
          if (db?.name && /ex.?libris|firestore|firebase/i.test(db.name)) {
            window.indexedDB.deleteDatabase(db.name);
          }
        }
      }
    } catch {
      // ignora falha de indexedDB
    }

    showToast('Todos os dados, estantes e empréstimos foram limpos.');
  };

  const navItems: {
    id: ActiveTab;
    label: string;
    shortLabel: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
    badgeAlert?: boolean;
  }[] = [
    { id: 'catalogo', label: 'Catálogo', shortLabel: 'Catálogo', icon: BookOpen },
    { id: 'estantes', label: 'Estante Visual', shortLabel: 'Estantes', icon: Library },
    {
      id: 'emprestimos',
      label: 'Empréstimos',
      shortLabel: 'Emprést.',
      icon: HandHeart,
      badge: activeLoansCount > 0 ? activeLoansCount : undefined,
      badgeAlert: overdueLoansCount > 0,
    },
    { id: 'etiquetas', label: 'Etiquetas', shortLabel: 'Etiquetas', icon: Tag },
  ];

  return (
    <div className="min-h-screen paper-texture flex flex-col overscroll-y-none bg-[#F6F2EA] text-[#1D221F] dark:bg-[#141715] dark:text-[#F6F2EA] transition-colors">
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-[#FFFDF9]/92 backdrop-blur-md border-b border-[#E2D9C9] dark:bg-[#1A1F1C]/92 dark:border-[#2E3832] no-print">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* Brand */}
          <button
            type="button"
            onClick={() => setActiveTab('catalogo')}
            className="flex items-center gap-2 sm:gap-2.5 text-left cursor-pointer shrink-0 min-w-0"
          >
            <img
              src={`${import.meta.env.BASE_URL}logo_app.png`}
              alt="Logo Ex Libris"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl object-cover shadow-xs shrink-0 border border-[#E2D9C9] bg-[#24473A]"
            />
            <div className="leading-tight min-w-0">
              <h1 className="font-display text-lg sm:text-xl font-semibold tracking-tight text-[#1D221F] truncate">
                Ex Libris
              </h1>
              <p className="text-[10px] uppercase tracking-[0.16em] text-[#767E78] font-medium hidden sm:block">
                Biblioteca Pessoal
              </p>
            </div>
          </button>

          {/* Desktop Navigation Tabs */}
          <nav className="hidden md:flex items-center gap-1 p-1 rounded-xl bg-[#F6F2EA] border border-[#E2D9C9] shrink-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 lg:px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    active
                      ? 'bg-[#FFFDF9] text-[#1D221F] shadow-xs border border-[#E2D9C9]/80'
                      : 'text-[#4B534E] hover:text-[#1D221F] border border-transparent'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#B85C38]' : ''}`} />
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-semibold shrink-0 ${
                        item.badgeAlert
                          ? 'bg-[#B4372F] text-white'
                          : active
                            ? 'bg-[#B85C38]/15 text-[#97482A]'
                            : 'bg-[#E2D9C9] text-[#4B534E]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* User Profile Menu (moved to header) */}
          <div className="flex items-center gap-1 sm:gap-1.5 lg:gap-2 shrink-0">
            {currentUser && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setUserMenuOpen((v) => !v);
                  }}
                  className="flex items-center gap-2 px-2 py-1 rounded-xl hover:bg-[#EFE9DE] dark:hover:bg-[#2A322E] transition-colors cursor-pointer min-w-0"
                  title="Opções da conta"
                  aria-label="Abrir menu do usuário"
                  aria-expanded={userMenuOpen}
                >
                  {currentUser.photoUrl ? (
                    <img
                      src={currentUser.photoUrl}
                      alt={currentUser.name}
                      className="w-8 h-8 rounded-full object-cover border border-[#D8CEBC] shrink-0"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-[#24473A]/10 text-[#24473A] flex items-center justify-center shrink-0">
                      {currentUser.isAnonymous ? (
                        <Eye className="w-4 h-4 text-[#7D5211]" />
                      ) : (
                        <User className="w-4 h-4" />
                      )}
                    </div>
                  )}
                  <div className="hidden sm:block text-left leading-tight min-w-0 max-w-[160px] lg:max-w-[200px]">
                    <p className="text-xs font-semibold text-[#1D221F] truncate">
                      {currentUser.isAnonymous ? 'Visitante Anônimo' : currentUser.name}
                    </p>
                    <p className="text-[10px] text-[#767E78] truncate">
                      {currentUser.isAnonymous
                        ? 'Somente leitura'
                        : currentUser.email || (currentUser.provider === 'google' ? 'Conta Google' : 'Usuário cadastrado')}
                    </p>
                  </div>
                </button>

                {userMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setUserMenuOpen(false)} />
                    <div className="absolute right-0 mt-2 w-48 rounded-xl bg-[#FFFDF9] border border-[#E2D9C9] shadow-xl py-1.5 z-20 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setUserMenuOpen(false);
                          openEditProfileModal();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#F6F2EA] text-[#1D221F] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5 text-[#24473A]" />
                        Editar
                      </button>
                      <div className="my-1 border-t border-[#EFE9DE]" />
                      <button
                        type="button"
                        onClick={() => {
                          setUserMenuOpen(false);
                          setLogoutConfirmOpen(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#FBE9E7] text-[#9A2E26] font-medium cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        Logout
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Backup Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="p-2 rounded-xl hover:bg-[#EFE9DE] text-[#4B534E] cursor-pointer"
                aria-label="Mais opções"
              >
                <MoreVertical className="w-4 h-4" />
              </button>
              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                  <div className="absolute right-0 mt-2 w-56 rounded-xl bg-[#FFFDF9] border border-[#E2D9C9] shadow-xl py-1.5 z-20 text-xs">
                    <div className="px-3 py-1.5 text-[10px] uppercase tracking-wider text-[#767E78] font-semibold">
                      Backup dos dados
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        exportLibraryJson(data);
                        setMenuOpen(false);
                        showToast('Backup JSON exportado!');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#F6F2EA] text-[#1D221F] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[#24473A]" />
                      Exportar backup (JSON)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        exportLibrarySqlite(data);
                        setMenuOpen(false);
                        showToast('Banco SQLite exportado!');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#F6F2EA] text-[#1D221F] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[#B85C38]" />
                      Exportar banco (.sqlite)
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#F6F2EA] text-[#1D221F] cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#24473A]" />
                      Importar backup (JSON)
                    </button>
                    <div className="my-1 border-t border-[#EFE9DE]" />
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setHelpOpen(true);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#F6F2EA] text-[#1D221F] cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-[#B85C38]" />
                      Central de Ajuda
                    </button>
                    <div className="my-1 border-t border-[#EFE9DE]" />
                    <button
                      type="button"
                      onClick={handleResetDemo}
                      className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#FBE9E7] text-[#9A2E26] cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Restaurar livros de exemplo
                    </button>
                    {currentUser && (
                      <>
                        <div className="my-1 border-t border-[#EFE9DE]" />
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            setLogoutConfirmOpen(true);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#FBE9E7] text-[#9A2E26] font-medium cursor-pointer"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          Sair / Trocar conta
                        </button>
                      </>
                    )}
                  </div>
                </>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>
          </div>
        </div>

        {/* Mobile Tab Strip */}
        <nav className="md:hidden border-t border-[#EFE9DE] bg-[#FBF7F0] px-1.5 py-1.5 grid grid-cols-4 gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-lg text-[10px] font-medium min-w-0 cursor-pointer ${
                  active ? 'bg-white text-[#1D221F] shadow-xs' : 'text-[#767E78]'
                }`}
              >
                <span className="relative inline-flex items-center justify-center mb-0.5">
                  <Icon className={`w-4 h-4 ${active ? 'text-[#B85C38]' : ''}`} />
                  {item.badge !== undefined && (
                    <span
                      className={`absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-bold flex items-center justify-center ${
                        item.badgeAlert ? 'bg-[#B4372F] text-white' : 'bg-[#B85C38] text-white'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </span>
                <span className="truncate max-w-full">{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-8 space-y-5">
        <div className="flex flex-nowrap items-center justify-end gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-2 rounded-2xl bg-[#FFFDF9] border border-[#E2D9C9] shadow-xs no-print overflow-x-auto">
          {!isReadOnly && (
            <button
              type="button"
              onClick={() => {
                if (!ensureShelfForBookFlow('scan')) return;
                setScannerOpen(true);
              }}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl border border-[#D8CEBC] bg-white hover:bg-[#F6F2EA] text-[#1D221F] text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              title="Escanear código de barras / ISBN"
              aria-label="Escanear código de barras / ISBN"
            >
              <ScanBarcode className="w-4 h-4 text-[#B85C38] shrink-0" />
              <span>Escanear ISBN</span>
            </button>
          )}
          {!isReadOnly && (
            <button
              type="button"
              onClick={() => {
                setEditingBook(null);
                setPrefillLookup(null);
                setPrefillIsbn(undefined);
                setBookFormOpen(true);
              }}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-[#B85C38] hover:bg-[#97482A] text-white text-xs font-semibold whitespace-nowrap shrink-0 shadow-xs transition-colors cursor-pointer"
              aria-label="Novo livro"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Novo livro</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              setSettingsOpen(true);
            }}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl border border-[#D8CEBC] bg-white hover:bg-[#F6F2EA] text-[#1D221F] text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            title="Configuração"
            aria-label="Configuração"
          >
            <Settings className="w-4 h-4 text-[#24473A] shrink-0" />
            <span>Config.</span>
          </button>
        </div>
        {isReadOnly && (
          <SharedShelvesBanner
            summary={{
              total: data.shelves.filter((s) => sharedShelfIds.includes(s.id)).length,
              shelves: data.shelves
                .filter((s) => sharedShelfIds.includes(s.id))
                .map((s) => ({
                  id: s.id,
                  name: s.name,
                  ownerId: 'shared',
                })),
            }}
            currentUser={currentUser}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        )}
        {activeTab === 'catalogo' && (
          <CatalogView
            books={visibleBooks}
            shelves={visibleShelves}
            loans={visibleLoans}
            currentUserId={currentUser?.uid}
            currentUserName={currentUser?.displayName || currentUser?.name || currentUser?.email || undefined}
            shelfOwners={mergedShelfOwners}
            onSelectBook={(b) => setSelectedBookId(b.id)}
            onLocateBook={handleLocateBook}
            onChangeReadStatus={handleChangeReadStatus}
            onOpenLend={(b) => {
              setLendTargetBook(b);
              setLendModalOpen(true);
            }}
            onReturnLoan={handleReturnLoan}
            onOpenScanner={() => {
                  if (!ensureShelfForBookFlow('scan')) return;
                  setScannerOpen(true);
                }}
            onOpenAddBook={() => {
              setEditingBook(null);
              setPrefillLookup(null);
              setPrefillIsbn(undefined);
              setBookFormOpen(true);
            }}
          />
        )}

        {activeTab === 'estantes' && (
          <div className="w-full max-w-full overflow-x-clip space-y-4 min-w-0">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setShelfViewMode('mine')}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                  shelfViewMode === 'mine'
                    ? 'bg-[#EAE0D0] text-[#1D221F]'
                    : 'bg-[#24473A] text-white hover:bg-[#1C382E]'
                }`}
              >
                <Library className="h-4 w-4" />
                <span>Minhas Estantes</span>
              </button>
              <button
                type="button"
                onClick={() => setShelfViewMode('shared')}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                  shelfViewMode === 'shared'
                    ? 'bg-[#EAE0D0] text-[#1D221F]'
                    : 'border border-[#D8CEBC] bg-white text-[#1D221F] hover:bg-[#F5EFE6]'
                }`}
              >
                <Library className="h-4 w-4" />
                <span>Estantes Compartilhadas</span>
              </button>
            </div>
            <MyShelvesShelfView
              mode={shelfViewMode}
              sharedShelfIds={sharedShelfIds}
              shelves={visibleShelves}
              books={visibleBooks}
              loans={visibleLoans}
              currentUserId={currentUser?.uid}
              shelfOwners={mergedShelfOwners}
              onSelectBook={(b) => setSelectedBookId(b.id)}
              onAddBook={(shelfId) => { if (!ensureShelfForBookFlow('save')) return; setPreferredShelfId(shelfId); setEditingBook(null); setBookFormOpen(true); }}
              onBack={() => { setShelfViewMode('mine'); setActiveTab('catalogo'); }}
              onCreateShelf={() => {
                if (!ensureOnline('cadastrar estante')) return;
                if (!canCreateShelf(currentUser)) {
                  showToast('Usuário anônimo não pode criar estantes. Faça login para cadastrar.', 'err');
                  setAuthModalOpen(true);
                  return;
                }
                setNewShelfName('');
                setNewShelfCode('');
                setNewShelfLevels(4);
                setCreateShelfModalOpen(true);
              }}
              onEditShelf={(shelf) => {
                if (!ensureOnline('editar estante')) return;
                if (!canCreateShelf(currentUser)) {
                  showToast('Usuário anônimo não pode editar estantes. Faça login.', 'err');
                  setAuthModalOpen(true);
                  return;
                }
                setEditingShelf(shelf);
                setEditShelfName(shelf.name || '');
                setEditShelfCode(shelf.code || '');
                setEditShelfRoom(shelf.room || '');
                setEditShelfLevels(normalizeShelfLevels(shelf.levels || 4));
              }}
              onDeleteShelf={(shelf) => {
                const shelfBooksCount = data.books.filter((b) => b.shelfId === shelf.id).length;
                if (shelfBooksCount > 0) {
                  showToast(
                    `Não é possível excluir "${shelf.name}" pois existem ${shelfBooksCount} ${shelfBooksCount === 1 ? 'livro cadastrado' : 'livros cadastrados'} nela.`,
                    'err'
                  );
                  return;
                }
                handleDeleteShelf(shelf.id);
              }}
            />
            {false && (
              <BookshelfMapView
            shelves={visibleShelves}
            books={visibleBooks}
            loans={visibleLoans}
            highlightedBookId={highlightedBookId}
            onClearHighlight={() => setHighlightedBookId(null)}
            onSelectBook={(b) => setSelectedBookId(b.id)}
            onSaveShelf={handleSaveShelf}
            onDeleteShelf={handleDeleteShelf}
            onReorganizeShelf={handleReorganizeShelf}
            onPrintShelfLabels={handlePrintShelfLabels}
            canCreateShelf={canCreateShelf(currentUser)}
            canManageShelf={(shelfId: string) =>
              canManageShelf(currentUser, mergedShelfOwners[shelfId])
            }
            isAdmin={isEffectiveAdmin(currentUser)}
            currentUserId={currentUser?.uid || ''}
            currentUserName={currentUser?.name || 'Usuário'}
            currentUserEmail={currentUser?.email || ''}
            shelfOwners={mergedShelfOwners}
            ownerProfiles={ownerProfiles}
            availableOwners={availableOwners}
              />
            )}
          </div>
        )}

        {activeTab === 'emprestimos' && (
          <LoansView
            books={visibleBooks}
            shelves={visibleShelves}
            loans={visibleLoans}
            onReturnLoan={handleReturnLoan}
            onExtendLoan={handleExtendLoan}
            onOpenNewLoan={() => {
              setLendTargetBook(null);
              setLendModalOpen(true);
            }}
            onSelectBook={(b) => setSelectedBookId(b.id)}
            onLocateBook={handleLocateBook}
          
        onRequestWhatsApp={handleRequestLoanViaWhatsApp}
      
        onDeleteLoan={handleDeleteLoan}
      />
        )}

        {activeTab === 'etiquetas' && (
          <LabelsView
            books={visibleBooks}
            shelves={visibleShelves}
            preselectedBookIds={labelPreselectedBooks}
            preselectedShelfId={labelPreselectedShelf}
          />
        )}
      </main>

      {/* Subtle Footer */}
      <footer className="border-t border-[#E2D9C9] bg-[#FBF7F0]/60 py-4 px-6 text-center text-[11px] text-[#767E78] no-print">
        Ex Libris · Seus livros, empréstimos e estantes ficam salvos localmente neste navegador. Use{' '}
        <button
          type="button"
          onClick={() => exportLibraryJson(data)}
          className="text-[#24473A] font-medium hover:underline cursor-pointer"
        >
          Exportar backup
        </button>{' '}
        para guardar uma cópia.
      </footer>

      {/* Modals & Drawers */}
      <BarcodeScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        existingBooks={data.books}
        shelves={userEditableShelves}
        onBookDetected={(isbn) => {
          setPrefillIsbn(isbn);
        }}
        onSaveCatalogedBook={(payload) => {
          handleSaveBook({
            title: payload.title,
            author: payload.author,
            isbn: payload.isbn,
            publisher: payload.publisher,
            year: payload.year,
            pages: payload.pages,
            coverUrl: payload.coverUrl,
            shelfId: payload.shelfId,
            readStatus: payload.status,
            tags: payload.tags,
            availableForLoan: payload.availableForLoan,
            notes: payload.notes,
          } as Omit<Book, 'id' | 'createdAt'>);
        }}
        onCreateShelf={(name) => handleQuickCreateShelf(name)}
        onToast={(msg, kind) => showToast(msg, kind === 'err' ? 'err' : 'ok')}
      />

            {createShelfModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Cadastrar Estante"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E5DDD0] bg-[#FCF8F2] p-5 shadow-xl">
            <h3 className="text-lg font-semibold text-[#1D221F]">Cadastrar Estante</h3>
            <p className="mt-1 text-xs text-[#6B6257]">
              Crie uma estante para organizar seus livros e liberar o cadastro por ISBN ou scanner.
            </p>
            <form
              className="mt-4 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                const trimmedName = newShelfName.trim();
                if (!trimmedName) {
                  showToast('Informe o nome da estante.', 'err');
                  return;
                }
                try {
                  const created = handleQuickCreateShelf({
                    name: trimmedName,
                    code: newShelfCode.trim() || undefined,
                    levels: normalizeShelfLevels(newShelfLevels),
                  } as Omit<Bookshelf, 'id'>);
                  setCreateShelfModalOpen(false);
                  setShelfViewMode('mine');
                  setPreferredShelfId(created.id);
                  showToast(`Estante “${created.name}” cadastrada!`);
                } catch {
                  // toast já exibido por handleQuickCreateShelf
                }
              }}
            >
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#4A433B]">
                  Nome da estante *
                </label>
                <input
                  type="text"
                  required
                  value={newShelfName}
                  onChange={(e) => setNewShelfName(e.target.value)}
                  placeholder="Ex.: Estante Principal"
                  className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm text-[#1D221F] focus:border-[#24473A] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#4A433B]">
                    Código (opcional)
                  </label>
                  <input
                    type="text"
                    value={newShelfCode}
                    onChange={(e) => setNewShelfCode(e.target.value)}
                    placeholder="Ex.: E1"
                    className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm text-[#1D221F] focus:border-[#24473A] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#4A433B]">
                    Prateleiras (1–20)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={newShelfLevels}
                    onChange={(e) => setNewShelfLevels(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm text-[#1D221F] focus:border-[#24473A] focus:outline-none"
                  />
                </div>
              </div>
              <div className="mt-5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateShelfModalOpen(false)}
                  className="rounded-xl border border-[#D8CEBC] bg-white px-4 py-2 text-xs font-semibold text-[#4A433B] hover:bg-[#F5EFE6]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#24473A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1C382E]"
                >
                  Salvar Estante
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingShelf && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Editar Estante"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E5DDD0] bg-[#FCF8F2] p-5 shadow-xl">
            <h3 className="text-lg font-semibold text-[#1D221F]">Editar Estante</h3>
            <p className="mt-1 text-xs text-[#6B6257]">
              Atualize o nome, código, cômodo e número de prateleiras da estante.
            </p>
            <form
              className="mt-4 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                const trimmedName = editShelfName.trim();
                if (!trimmedName) {
                  showToast('Informe o nome da estante.', 'err');
                  return;
                }
                const nextCode = editShelfCode.trim();
                const nextRoom = editShelfRoom.trim();
                const nextLevels = normalizeShelfLevels(editShelfLevels);
                const maxUsedLevel = data.books
                  .filter((b) => b.shelfId === editingShelf.id)
                  .reduce((max, b) => Math.max(max, b.shelfLevel || 1), 0);

                if (nextLevels < maxUsedLevel) {
                  showToast(
                    `Não é possível reduzir para ${nextLevels} ${nextLevels === 1 ? 'prateleira' : 'prateleiras'}: há livros na prateleira ${maxUsedLevel}.`,
                    'err'
                  );
                  return;
                }

                setData((prev) => ({
                  ...prev,
                  shelves: prev.shelves.map((s) =>
                    s.id === editingShelf.id
                      ? {
                          ...s,
                          name: trimmedName,
                          code: nextCode || s.code,
                          room: nextRoom || undefined,
                          levels: nextLevels,
                        }
                      : s
                  ),
                }));
                showToast(`Estante "${trimmedName}" atualizada!`, 'ok');
                setEditingShelf(null);
              }}
            >
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#4A433B]">
                  Nome da estante *
                </label>
                <input
                  type="text"
                  required
                  value={editShelfName}
                  onChange={(e) => setEditShelfName(e.target.value)}
                  placeholder="Ex.: Estante da Sala"
                  className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm text-[#1D221F] focus:border-[#24473A] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#4A433B]">
                  Cômodo / Local (opcional)
                </label>
                <input
                  type="text"
                  value={editShelfRoom}
                  onChange={(e) => setEditShelfRoom(e.target.value)}
                  placeholder="Ex.: Sala de Estar, Escritório, Quarto"
                  className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm text-[#1D221F] focus:border-[#24473A] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#4A433B]">
                    Código
                  </label>
                  <input
                    type="text"
                    value={editShelfCode}
                    onChange={(e) => setEditShelfCode(e.target.value)}
                    placeholder="Ex.: E1"
                    className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm text-[#1D221F] focus:border-[#24473A] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#4A433B]">
                    Prateleiras (1–20)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={editShelfLevels}
                    onChange={(e) => setEditShelfLevels(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm text-[#1D221F] focus:border-[#24473A] focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingShelf(null)}
                  className="rounded-xl border border-[#D8CEBC] bg-white px-4 py-2 text-xs font-semibold text-[#4A433B] hover:bg-[#FAF6F0] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#24473A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1C382E] cursor-pointer"
                >
                  Salvar alterações
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <BookFormModal
        open={bookFormOpen}
        onClose={() => {
          setBookFormOpen(false);
          setEditingBook(null);
          setPrefillLookup(null);
          setPrefillIsbn(undefined);
          setIsCopyPrefill(false);
          setPreferredShelfId(undefined);
        }}
        onSave={handleSaveBook}
        editingBook={editingBook}
        prefillLookup={prefillLookup}
        prefillIsbn={prefillIsbn}
        preferredShelfId={preferredShelfId}
        isCopyMode={isCopyPrefill}
        shelves={editingBook ? visibleShelves : userEditableShelves}
        existingBooks={data.books}
        onOpenScanner={() => {
                  if (!ensureShelfForBookFlow('scan')) return;
                  setScannerOpen(true);
                }}
        onCreateShelf={handleQuickCreateShelf}
      />

      <BookDetailDrawer
        book={selectedBook}
        onClose={() => setSelectedBookId(null)}
        shelves={data.shelves}
        loans={data.loans}
        onEdit={(book) => {
          setEditingBook(book);
          setPrefillLookup(null);
          setPrefillIsbn(undefined);
          setBookFormOpen(true);
        }}
        onUpdateBook={handleUpdateBook}
        onDelete={handleDeleteBook}
        onChangeReadStatus={handleChangeReadStatus}
        onLocateOnShelf={handleLocateBook}
        onOpenLend={(book) => {
          setLendTargetBook(book);
          setLendModalOpen(true);
        }}
        onReturnLoan={handleReturnLoan}
        onGenerateLabel={handleGenerateLabelForBook}
        ownerProfiles={ownerProfiles}
        currentUserId={currentUser?.uid}
      />

      <LendModal
        open={lendModalOpen}
        onClose={() => setLendModalOpen(false)}
        book={lendTargetBook}
        availableBooks={availableBooks}
        onConfirmLend={handleConfirmLend}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        totalBooks={data.books.length}
        totalShelves={data.shelves.length}
        totalLoans={data.loans.length}
        onClearAllData={handleClearAllData}
        onClearCatalogBooks={handleClearCatalogBooks}
        isAppInstalled={isAppAlreadyInstalled()}
        onOpenInstallGuide={() => setInstallBannerOpen(true)}
        userName={currentUser?.isAnonymous ? 'Visitante Anônimo' : currentUser?.name}
        userEmail={currentUser?.email}
        isAnonymous={Boolean(currentUser?.isAnonymous)}
        isAdmin={isEffectiveAdmin(currentUser)}
        sharedShelvesCount={sharedShelfIds.filter((id) => data.shelves.some((s) => s.id === id)).length}
        userShelves={userShelvesForSettings}
        onToggleShelfSharing={handleToggleShelfSharing}
        onOpenAuth={() => setAuthModalOpen(true)}
        showWelcomeOnStart={showWelcomeOnStart}
        onToggleShowWelcome={handleToggleShowWelcome}
        onPreviewWelcome={() => {
          setSettingsOpen(false);
          setWelcomeOpen(true);
        }}
        themeMode={themeMode}
        onChangeThemeMode={handleChangeThemeMode}
      />

      <HelpCenterModal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        adminEmail={getAdminEmail()}
        onNavigateTab={(tab) => setActiveTab(tab)}
        onOpenScanner={() => {
                  if (!ensureShelfForBookFlow('scan')) return;
                  setScannerOpen(true);
                }}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <OnboardingModal
        open={welcomeOpen}
        onStartRegister={() => {
          setWelcomeOpen(false);
          setAuthModalOpen(true);
        }}
        onLoginExisting={() => {
          setWelcomeOpen(false);
          setAuthModalOpen(true);
        }}
        onSkip={(dontShowAgain) => {
          if (dontShowAgain) {
            handleToggleShowWelcome(false);
          }
          setWelcomeOpen(false);
          setAuthModalOpen(false);
          setCurrentUser((prev) => {
            if (prev && !prev.isAnonymous) return prev;
            const anon = createAnonymousUser();
            showToast('Modo anônimo ativado (somente estantes compartilhadas).');
            return anon;
          });
        }}
      />

      <AuthModal
        key={`auth-${authSessionKey}`}
        open={!welcomeOpen && authModalOpen}
        allowClose={Boolean(currentUser)}
        onGoogleSignIn={signInWithGoogle}
        onClose={() => {
          setCurrentUser((prev) => {
            if (prev) return prev;
            const stored = loadStoredUser();
            if (stored && !stored.isAnonymous) return stored;
            const anon = createAnonymousUser();
            showToast('Modo anônimo ativado (somente estantes compartilhadas).');
            return anon;
          });
          setAuthModalOpen(false);
        }}
        onAuthenticated={(user) => {
          const hasGoogleIdentity = Boolean(
            (user.email && user.email.trim()) || user.provider === 'google'
          );
          const resolvedAnonymous = Boolean(user.isAnonymous) && !hasGoogleIdentity;
          const isAdminEmail =
            !resolvedAnonymous &&
            Boolean(user.email) &&
            user.email!.trim().toLowerCase() === 'afesantos@hotmail.com';
          const normalizedUser: UserProfile = normalizeAdminIdentity({
            ...user,
            isAnonymous: resolvedAnonymous,
            provider: hasGoogleIdentity ? 'google' : user.provider,
            role: isAdminEmail ? 'admin' : user.role,
          });
          if (!normalizedUser.isAnonymous) {
            saveStoredUser(normalizedUser);
          }
          setCurrentUser(normalizedUser);
          setAuthModalOpen(false);
          showToast(
            normalizedUser.isAnonymous
              ? 'Modo anônimo ativado (somente estantes compartilhadas).'
              : isEffectiveAdmin(normalizedUser)
                ? `Bem-vindo, ${normalizedUser.name || normalizedUser.email} (Administrador).`
                : `Bem-vindo, ${normalizedUser.name || normalizedUser.email}!`
          );
        }}
      />

      {!authModalOpen &&
        !settingsOpen &&
        !bookFormOpen &&
        !scannerOpen &&
        !lendModalOpen &&
        !menuOpen &&
        !selectedBookId &&
        !duplicateUsbBook && (
          <InstallAppBanner
            delayMs={1200}
            forceOpen={installBannerOpen}
            onCloseForceOpen={() => setInstallBannerOpen(false)}
          />
        )}

      {/* Duplicate Book Confirmation Modal (USB Scanner) */}
      {duplicateUsbBook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1D221F]/55 backdrop-blur-[2px] p-3 no-print">
          <div className="bg-[#FFFDF9] border border-[#E2D9C9] rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2D9C9] bg-[#F7EFE0] flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 text-[#B9832F] shrink-0" />
              <h2 className="font-display text-base font-semibold text-[#1D221F]">
                Este livro já existe no banco de dados
              </h2>
            </div>
            <div className="p-5 space-y-4">
              <div className="space-y-1">
                <p className="font-display text-base font-semibold text-[#1D221F]">
                  {duplicateUsbBook.title}
                </p>
                <p className="text-xs text-[#4B534E]">{duplicateUsbBook.author}</p>
                <p className="text-[11px] font-mono text-[#24473A]">
                  Local atual: {getLocationCode(duplicateUsbBook, data.shelves)}
                </p>
              </div>
              <p className="text-sm text-[#1D221F]">
                Deseja acrescentar outra cópia deste livro?
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = duplicateUsbBook;
                    setDuplicateUsbBook(null);
                    openAddCopyForm(target);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#B85C38] hover:bg-[#97482A] text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Sim, acrescentar outra cópia
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = duplicateUsbBook;
                    setDuplicateUsbBook(null);
                    setSelectedBookId(target.id);
                    handleLocateBook(target);
                  }}
                  className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-[#24473A] hover:bg-[#1B362C] text-white text-xs font-medium cursor-pointer"
                >
                  Localizar na estante
                </button>
              </div>
              <button
                type="button"
                onClick={() => setDuplicateUsbBook(null)}
                className="w-full py-1.5 text-xs text-[#767E78] hover:text-[#1D221F] cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Barra de Status do Administrador */}
      {currentUser && isEffectiveAdmin(currentUser) && (() => {
        const registeredUsersCount = listRegisteredUsers().length;
        const firebaseOn = isFirebaseConfigured();
        const isOnlineNow = typeof navigator !== 'undefined' ? navigator.onLine : true;
        const dbLocation = firebaseOn
          ? `Firestore (users/${currentUser.uid}/library/state) + SQLite/IndexedDB`
          : 'Local (SQLite/IndexedDB + localStorage)';
        const activeLoansCount = data.loans.filter((l) => !l.returnedAt).length;
        const appVersion = 'v1.4.0';
        const lastModifiedDate = '01/01/2027';

        return (
          <>
            <footer
              role="button"
              tabIndex={0}
              onClick={() => setAdminStatusModalOpen(true)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setAdminStatusModalOpen(true);
                }
              }}
              className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#2E3832] bg-[#1D221F]/95 px-3 py-1.5 text-[11px] text-[#E6E1D8] backdrop-blur-sm no-print cursor-pointer hover:bg-[#242B27] transition-colors"
              aria-label="Barra de status do administrador (clique para abrir detalhes)"
              title="Clique para ver informações completas do sistema"
            >
              <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-1">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
                  <span className="inline-flex items-center gap-1 font-semibold text-[#7EC19F]">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                    <span>Administrador</span>
                  </span>
                  <span className="inline-flex items-center gap-1" title="Usuários cadastrados no sistema">
                    <Users className="h-3.5 w-3.5 text-[#C4A882] shrink-0" />
                    <span>
                      <strong className="text-white">{registeredUsersCount}</strong>{' '}
                      {registeredUsersCount === 1 ? 'usuário' : 'usuários'}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1" title="Registros no acervo atual">
                    <Database className="h-3.5 w-3.5 text-[#C4A882] shrink-0" />
                    <span>
                      <strong className="text-white">{data.shelves.length}</strong> est. ·{' '}
                      <strong className="text-white">{data.books.length}</strong> livros ·{' '}
                      <strong className="text-white">{activeLoansCount}</strong> empr.
                    </span>
                  </span>
                  <span
                    className="inline-flex items-center gap-1 truncate max-w-full sm:max-w-[340px]"
                    title={dbLocation}
                  >
                    <HardDrive className="h-3.5 w-3.5 text-[#C4A882] shrink-0" />
                    <span className="truncate font-mono text-[10px] text-[#D8CEBC]">
                      {dbLocation}
                    </span>
                  </span>
                  <span className="hidden md:inline-flex items-center gap-1 text-[10px] text-[#C4A882]">
                    <span>{appVersion} · {lastModifiedDate}</span>
                  </span>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`inline-flex items-center gap-1 font-medium ${
                      sqliteReady ? 'text-[#7EC19F]' : 'text-[#E3B341]'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        sqliteReady ? 'bg-[#7EC19F]' : 'bg-[#E3B341]'
                      }`}
                    />
                    <span>SQLite: {sqliteReady ? 'OK' : 'Carregando'}</span>
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 font-medium ${
                      firebaseOn && isOnlineNow ? 'text-[#7EC19F]' : 'text-[#E5989B]'
                    }`}
                  >
                    {isOnlineNow ? (
                      <Wifi className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <WifiOff className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>
                      {firebaseOn ? (isOnlineNow ? 'Firestore Online' : 'Offline') : 'Local'}
                    </span>
                  </span>
                </div>
              </div>
            </footer>

            {adminStatusModalOpen && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px] no-print"
                onClick={() => setAdminStatusModalOpen(false)}
              >
                <div
                  className="w-full max-w-lg rounded-2xl border border-[#2E3832] bg-[#1D221F] p-5 text-[#E6E1D8] shadow-2xl"
                  onClick={(e) => e.stopPropagation()}
                  role="dialog"
                  aria-modal="true"
                  aria-label="Informações completas do sistema"
                >
                  <div className="flex items-start justify-between gap-3 border-b border-[#2E3832] pb-3">
                    <div className="flex items-center gap-2">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2E3832] text-[#7EC19F]">
                        <ShieldCheck className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-white">
                          Status do Sistema — Administrador
                        </h3>
                        <p className="text-xs text-[#C4A882]">
                          {currentUser.name || 'Administrador'} · {currentUser.email || 'sem e-mail'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAdminStatusModalOpen(false)}
                      className="rounded-lg p-1.5 text-[#C4A882] hover:bg-[#2E3832] hover:text-white cursor-pointer"
                      aria-label="Fechar janela de status"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-4 space-y-3 text-xs">
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      <div className="rounded-xl border border-[#2E3832] bg-[#242B27] p-2.5">
                        <p className="text-[10px] text-[#C4A882]">Usuários</p>
                        <p className="mt-0.5 text-base font-semibold text-white">{registeredUsersCount}</p>
                      </div>
                      <div className="rounded-xl border border-[#2E3832] bg-[#242B27] p-2.5">
                        <p className="text-[10px] text-[#C4A882]">Estantes</p>
                        <p className="mt-0.5 text-base font-semibold text-white">{data.shelves.length}</p>
                      </div>
                      <div className="rounded-xl border border-[#2E3832] bg-[#242B27] p-2.5">
                        <p className="text-[10px] text-[#C4A882]">Livros</p>
                        <p className="mt-0.5 text-base font-semibold text-white">{data.books.length}</p>
                      </div>
                      <div className="rounded-xl border border-[#2E3832] bg-[#242B27] p-2.5">
                        <p className="text-[10px] text-[#C4A882]">Emprést. ativos</p>
                        <p className="mt-0.5 text-base font-semibold text-white">{activeLoansCount}</p>
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#2E3832] bg-[#242B27] p-3 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[#C4A882]">Local do banco:</span>
                        <span className="text-right font-mono text-[11px] text-white break-all">
                          {dbLocation}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#C4A882]">SQLite (IndexedDB):</span>
                        <span className={`font-semibold ${sqliteReady ? 'text-[#7EC19F]' : 'text-[#E3B341]'}`}>
                          {sqliteReady ? 'OK / Pronto' : 'Carregando'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#C4A882]">Firebase / Rede:</span>
                        <span className={`font-semibold ${firebaseOn && isOnlineNow ? 'text-[#7EC19F]' : 'text-[#E5989B]'}`}>
                          {firebaseOn ? (isOnlineNow ? 'Firestore Online' : 'Offline (cache local)') : 'Somente local'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#C4A882]">Versão da aplicação:</span>
                        <span className="font-mono font-semibold text-white">{appVersion}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#C4A882]">Última modificação:</span>
                        <span className="font-mono text-white">{lastModifiedDate}</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setAdminStatusModalOpen(false)}
                      className="rounded-xl bg-[#2E3832] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3A463F] cursor-pointer"
                    >
                      Fechar
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        );
      })()}

      {/* Editar Dados do Usuário */}
      {editProfileOpen && currentUser && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4 no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-profile-title"
          onClick={() => setEditProfileOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#E2D9C9] bg-[#FFFDF9] p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EFE9DE] pb-3">
              <div>
                <h3 id="edit-profile-title" className="font-display text-lg font-semibold text-[#1D221F]">
                  Editar perfil
                </h3>
                <p className="text-xs text-[#4B534E]">
                  Atualize seu nome, e-mail ou foto de perfil.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditProfileOpen(false)}
                className="rounded-lg p-1.5 text-[#5A625C] hover:bg-[#EFE9DE] cursor-pointer"
                aria-label="Fechar edição de perfil"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveProfile} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#4A433B] mb-1">
                  Nome
                </label>
                <input
                  type="text"
                  required
                  value={editProfileName}
                  onChange={(e) => setEditProfileName(e.target.value)}
                  placeholder="Seu nome completo"
                  className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm text-[#1D221F] focus:border-[#24473A] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4A433B] mb-1">
                  E-mail
                </label>
                <input
                  type="email"
                  value={editProfileEmail}
                  onChange={(e) => setEditProfileEmail(e.target.value)}
                  placeholder="seu@email.com"
                  className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm text-[#1D221F] focus:border-[#24473A] focus:outline-none"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#4A433B] mb-1">
                  Foto de perfil (arquivo local ou URL)
                </label>
                <div className="flex items-center gap-3">
                  {editProfilePhoto ? (
                    <img
                      src={editProfilePhoto}
                      alt="Pré-visualização do perfil"
                      className="h-12 w-12 rounded-full object-cover border border-[#D8CEBC] shrink-0"
                    />
                  ) : (
                    <div className="h-12 w-12 rounded-full bg-[#24473A]/10 text-[#24473A] flex items-center justify-center shrink-0">
                      <User className="h-5 w-5" />
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8CEBC] bg-white hover:bg-[#F5EFE6] px-3 py-1.5 text-xs font-semibold text-[#1D221F] cursor-pointer">
                      <Upload className="h-3.5 w-3.5 text-[#24473A]" />
                      Enviar foto
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleProfilePhotoFile}
                        className="hidden"
                      />
                    </label>
                    {editProfilePhoto && (
                      <button
                        type="button"
                        onClick={() => setEditProfilePhoto('')}
                        className="rounded-xl border border-[#E5B8B4] bg-[#FDF5F4] hover:bg-[#F5DCDA] px-2.5 py-1.5 text-xs font-semibold text-[#9A2E26] cursor-pointer"
                      >
                        Remover
                      </button>
                    )}
                  </div>
                </div>
                <input
                  type="text"
                  value={editProfilePhoto.startsWith('data:') ? '' : editProfilePhoto}
                  onChange={(e) => setEditProfilePhoto(e.target.value)}
                  placeholder="Ou cole a URL da imagem (https://...)"
                  className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm text-[#1D221F] focus:border-[#24473A] focus:outline-none"
                />
              </div>
              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditProfileOpen(false)}
                  className="rounded-xl border border-[#D8CEBC] bg-white px-4 py-2 text-xs font-semibold text-[#4A433B] hover:bg-[#F5EFE6] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#24473A] hover:bg-[#1C382E] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmação de Logout */}
      {logoutConfirmOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4 no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="logout-confirm-title"
          onClick={() => setLogoutConfirmOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-[#E2D9C9] bg-[#FFFDF9] p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1">
              <h3 id="logout-confirm-title" className="font-display text-lg font-semibold text-[#1D221F]">
                Confirmar logout
              </h3>
              <p className="text-xs text-[#4B534E]">
                Tem certeza que deseja encerrar sua sessão e voltar para a tela de login?
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setLogoutConfirmOpen(false)}
                className="rounded-xl border border-[#D8CEBC] bg-white px-4 py-2 text-xs font-semibold text-[#4A433B] hover:bg-[#F5EFE6] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  setLogoutConfirmOpen(false);
                  void handleLogout();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#9A2E26] hover:bg-[#7D241E] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sair
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed ${currentUser && isEffectiveAdmin(currentUser) ? 'bottom-12' : 'bottom-4'} left-4 right-4 sm:left-auto sm:right-5 sm:max-w-sm z-[60] flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg border text-xs font-medium no-print transition-all ${
            toast.type === 'err'
              ? 'bg-[#9A2E26] text-white border-[#7D241E]'
              : 'bg-[#1D221F] text-[#FAF6EE] border-[#363E39]'
          }`}
        >
          {toast.type === 'err' ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <Check className="w-4 h-4 text-[#7EC19F] shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
}
export default App;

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
import { BookshelfMapView } from './components/BookshelfMapView';
import { LoansView } from './components/LoansView';
import { LabelsView } from './components/LabelsView';
import { BarcodeScannerModal } from './components/BarcodeScannerModal';
import { BookFormModal } from './components/BookFormModal';
import { BookDetailDrawer } from './components/BookDetailDrawer';
import { LendModal } from './components/LendModal';
import { SettingsModal } from './components/SettingsModal';

export function App() {
  const [data, setData] = useState<LibraryData>(() => loadLibraryData());
  const [activeTab, setActiveTab] = useState<ActiveTab>('catalogo');

  // Modals & Drawers
  const [scannerOpen, setScannerOpen] = useState(false);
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

  // Cross-view navigation state
  const [highlightedBookId, setHighlightedBookId] = useState<string | null>(null);
  const [labelPreselectedBooks, setLabelPreselectedBooks] = useState<string[]>([]);
  const [labelPreselectedShelf, setLabelPreselectedShelf] = useState<string | null>(null);

  // Header menu & toast
  const [menuOpen, setMenuOpen] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [sqliteReady, setSqliteReady] = useState(false);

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
    if (!sqliteReady) return;
    saveLibraryData(data);
  }, [data, sqliteReady]);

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
          setBookFormOpen(true);
        }
      } else {
        showToast(`Código lido via USB: ${code}`);
      }
    },
  });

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

  // Book CRUD
  const handleSaveBook = (
    bookData: Omit<Book, 'id' | 'createdAt'>,
    existingId?: string,
    quantity: number = 1
  ) => {
    if (existingId) {
      setData((prev) => ({
        ...prev,
        books: prev.books.map((b) => (b.id === existingId ? { ...b, ...bookData } : b)),
      }));
      showToast(`“${bookData.title}” atualizado.`);
    } else {
      const count = Math.max(1, Math.min(50, Math.floor(quantity || 1)));
      const now = new Date().toISOString();
      const newBooks: Book[] = [];

      for (let i = 0; i < count; i++) {
        newBooks.push({
          ...bookData,
          position: bookData.position + i,
          id: createId('bk'),
          createdAt: now,
        });
      }

      setData((prev) => ({
        ...prev,
        books: [...newBooks, ...prev.books],
      }));
      // Volta para a tela principal (Catálogo) após salvar o livro
      setHighlightedBookId(null);
      setActiveTab('catalogo');
      const savedLoc = getLocationCode(newBooks[0], data.shelves);
      showToast(
        count > 1
          ? `${count} exemplares de “${bookData.title}” salvos em ${savedLoc}!`
          : `“${bookData.title}” salvo em ${savedLoc}!`
      );
    }
    setEditingBook(null);
    setPrefillLookup(null);
    setPrefillIsbn(undefined);
    setIsCopyPrefill(false);
  };

  const openAddCopyForm = (book: Book) => {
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
    setData((prev) => ({
      ...prev,
      books: prev.books.map((b) => (b.id === bookId ? { ...b, ...patch } : b)),
    }));
    if (toastMessage) {
      showToast(toastMessage);
    }
  };

  const handleDeleteBook = (book: Book) => {
    setData((prev) => ({
      ...prev,
      books: prev.books.filter((b) => b.id !== book.id),
      loans: prev.loans.filter((l) => l.bookId !== book.id),
    }));
    if (selectedBookId === book.id) setSelectedBookId(null);
    showToast(`“${book.title}” removido do acervo.`);
  };

  const handleChangeReadStatus = (bookId: string, status: ReadStatus) => {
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

  // Shelves CRUD
  const handleSaveShelf = (shelfData: Omit<Bookshelf, 'id'>, existingId?: string) => {
    if (existingId) {
      setData((prev) => ({
        ...prev,
        shelves: prev.shelves.map((s) => (s.id === existingId ? { ...s, ...shelfData } : s)),
      }));
      showToast(`Estante “${shelfData.name}” atualizada.`);
    } else {
      const newShelf: Bookshelf = {
        ...shelfData,
        id: createId('shelf'),
      };
      setData((prev) => ({
        ...prev,
        shelves: [...prev.shelves, newShelf],
      }));
      showToast(`Estante “${newShelf.name}” criada!`);
    }
  };

  const handleQuickCreateShelf = (shelfData: Omit<Bookshelf, 'id'>): Bookshelf => {
    const newShelf: Bookshelf = {
      ...shelfData,
      id: createId('shelf'),
    };
    setData((prev) => ({
      ...prev,
      shelves: [...prev.shelves, newShelf],
    }));
    showToast(`Estante “${newShelf.name}” criada e selecionada!`);
    return newShelf;
  };

  const handleDeleteShelf = (shelfId: string) => {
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
    const today = getTodayISO();
    setData((prev) => ({
      ...prev,
      loans: prev.loans.map((l) => (l.id === loanId ? { ...l, returnedAt: today } : l)),
    }));
    showToast('Devolução registrada! O livro voltou para a estante.');
  };

  const handleExtendLoan = (loanId: string, extraDays: number) => {
    setData((prev) => ({
      ...prev,
      loans: prev.loans.map((l) =>
        l.id === loanId ? { ...l, dueDate: addDaysISO(l.dueDate, extraDays) } : l
      ),
    }));
    showToast(`Prazo estendido em +${extraDays} dias.`);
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
    setData(createSeedData());
    setMenuOpen(false);
    showToast('Acervo de exemplo restaurado.');
  };

  const handleClearAllData = async () => {
    const emptyData: LibraryData = {
      books: [],
      shelves: data.shelves,
      loans: [],
    };
    await clearAllLibraryData(emptyData);
    setData(emptyData);
    setSelectedBookId(null);
    setHighlightedBookId(null);
    showToast('Todos os dados foram limpos.');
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
    <div className="min-h-screen paper-texture flex flex-col">
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-[#FFFDF9]/92 backdrop-blur-md border-b border-[#E2D9C9] no-print">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* Brand */}
          <button
            type="button"
            onClick={() => setActiveTab('catalogo')}
            className="flex items-center gap-2 sm:gap-2.5 text-left cursor-pointer shrink-0 min-w-0"
          >
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#24473A] text-[#FAF6EE] flex items-center justify-center shadow-xs shrink-0">
              <BookMarked className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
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

          {/* Primary Actions */}
          <div className="flex items-center gap-1 sm:gap-1.5 lg:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 p-2 sm:px-2.5 lg:px-3 sm:py-2 rounded-xl border border-[#D8CEBC] bg-white hover:bg-[#F6F2EA] text-[#1D221F] text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              title="Escanear código de barras / ISBN"
              aria-label="Escanear código de barras / ISBN"
            >
              <ScanBarcode className="w-4 h-4 text-[#B85C38] shrink-0" />
              <span className="hidden sm:inline">Escanear</span>
              <span className="hidden lg:inline">ISBN</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingBook(null);
                setPrefillLookup(null);
                setPrefillIsbn(undefined);
                setBookFormOpen(true);
              }}
              className="inline-flex items-center justify-center gap-1.5 p-2 sm:px-3 lg:px-3.5 sm:py-2 rounded-xl bg-[#B85C38] hover:bg-[#97482A] text-white text-xs font-semibold whitespace-nowrap shrink-0 shadow-xs transition-colors cursor-pointer"
              aria-label="Novo livro"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Novo livro</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 p-2 sm:px-2.5 lg:px-3 sm:py-2 rounded-xl border border-[#D8CEBC] bg-white hover:bg-[#F6F2EA] text-[#1D221F] text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              title="Configuração"
              aria-label="Configuração"
            >
              <Settings className="w-4 h-4 text-[#24473A] shrink-0" />
              <span className="hidden lg:inline">Configuração</span>
            </button>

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
                      onClick={handleResetDemo}
                      className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#FBE9E7] text-[#9A2E26] cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Restaurar livros de exemplo
                    </button>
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
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-8">
        {activeTab === 'catalogo' && (
          <CatalogView
            books={data.books}
            shelves={data.shelves}
            loans={data.loans}
            onSelectBook={(b) => setSelectedBookId(b.id)}
            onLocateBook={handleLocateBook}
            onChangeReadStatus={handleChangeReadStatus}
            onOpenLend={(b) => {
              setLendTargetBook(b);
              setLendModalOpen(true);
            }}
            onReturnLoan={handleReturnLoan}
            onOpenScanner={() => setScannerOpen(true)}
            onOpenAddBook={() => {
              setEditingBook(null);
              setPrefillLookup(null);
              setPrefillIsbn(undefined);
              setBookFormOpen(true);
            }}
          />
        )}

        {activeTab === 'estantes' && (
          <BookshelfMapView
            shelves={data.shelves}
            books={data.books}
            loans={data.loans}
            highlightedBookId={highlightedBookId}
            onClearHighlight={() => setHighlightedBookId(null)}
            onSelectBook={(b) => setSelectedBookId(b.id)}
            onSaveShelf={handleSaveShelf}
            onDeleteShelf={handleDeleteShelf}
            onReorganizeShelf={handleReorganizeShelf}
            onPrintShelfLabels={handlePrintShelfLabels}
          />
        )}

        {activeTab === 'emprestimos' && (
          <LoansView
            books={data.books}
            shelves={data.shelves}
            loans={data.loans}
            onReturnLoan={handleReturnLoan}
            onExtendLoan={handleExtendLoan}
            onOpenNewLoan={() => {
              setLendTargetBook(null);
              setLendModalOpen(true);
            }}
            onSelectBook={(b) => setSelectedBookId(b.id)}
            onLocateBook={handleLocateBook}
          />
        )}

        {activeTab === 'etiquetas' && (
          <LabelsView
            books={data.books}
            shelves={data.shelves}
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
        shelves={data.shelves}
        onSelectLookupResult={(result) => {
          setEditingBook(null);
          setIsCopyPrefill(false);
          setPrefillLookup(result);
          setPrefillIsbn(undefined);
          setBookFormOpen(true);
        }}
        onAddCopyOfExisting={(book) => openAddCopyForm(book)}
        onRegisterManualIsbn={(isbn) => {
          setEditingBook(null);
          setIsCopyPrefill(false);
          setPrefillLookup(null);
          setPrefillIsbn(isbn);
          setBookFormOpen(true);
        }}
        onLocateExistingBook={(book) => handleLocateBook(book)}
      />

      <BookFormModal
        open={bookFormOpen}
        onClose={() => {
          setBookFormOpen(false);
          setEditingBook(null);
          setPrefillLookup(null);
          setPrefillIsbn(undefined);
          setIsCopyPrefill(false);
        }}
        onSave={handleSaveBook}
        editingBook={editingBook}
        prefillLookup={prefillLookup}
        prefillIsbn={prefillIsbn}
        isCopyMode={isCopyPrefill}
        shelves={data.shelves}
        existingBooks={data.books}
        onOpenScanner={() => setScannerOpen(true)}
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
      />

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

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:max-w-sm z-[60] flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg border text-xs font-medium no-print transition-all ${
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

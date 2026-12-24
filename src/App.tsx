import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  MapPin,
  Handshake,
  Plus,
  Search,
  Library,
  CheckCircle2,
  Clock,
  Users,
} from 'lucide-react';
import { AppTab, Book, LoanDirection, LoanRecord, UserProfile } from './types';
import {
  loadBooks,
  loadCurrentUserId,
  loadLoans,
  loadUsers,
  saveBooks,
  saveCurrentUserId,
  saveLoans,
  saveUsers,
} from './services/storage';
import { BookFormModal } from './components/BookFormModal';
import { BookDetailModal } from './components/BookDetailModal';
import { ShelfLocatorView } from './components/ShelfLocatorView';
import { LoansView } from './components/LoansView';
import { LoanModal } from './components/LoanModal';
import { UserControlModal } from './components/UserControlModal';

export function App() {
  const [books, setBooks] = useState<Book[]>(() => loadBooks());
  const [loans, setLoans] = useState<LoanRecord[]>(() => loadLoans());
  const [users, setUsers] = useState<UserProfile[]>(() => loadUsers());
  const [currentUserId, setCurrentUserId] = useState<string>(() => loadCurrentUserId());
  const [activeTab, setActiveTab] = useState<AppTab>('books');

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'available' | 'loaned' | 'borrowed'>('all');

  const [showFormModal, setShowFormModal] = useState(false);
  const [showUserModal, setShowUserModal] = useState(false);
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [lendingBook, setLendingBook] = useState<Book | null>(null);

  useEffect(() => {
    saveBooks(books);
  }, [books]);

  useEffect(() => {
    saveLoans(loans);
  }, [loans]);

  useEffect(() => {
    saveUsers(users);
  }, [users]);

  useEffect(() => {
    saveCurrentUserId(currentUserId);
  }, [currentUserId]);

  const currentUser = useMemo(
    () => users.find((u) => u.id === currentUserId) || users[0],
    [users, currentUserId]
  );

  const existingBookcases = useMemo(() => {
    return Array.from(new Set(books.map((b) => b.location.bookcase))).sort();
  }, [books]);

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return books.filter((book) => {
      if (statusFilter !== 'all' && book.status !== statusFilter) return false;
      if (!q) return true;
      const activeLoan = loans.find((l) => l.id === book.currentLoanId && !l.returnDate);
      return (
        book.title.toLowerCase().includes(q) ||
        book.authors.some((a) => a.toLowerCase().includes(q)) ||
        (book.isbn && book.isbn.toLowerCase().includes(q)) ||
        book.location.bookcase.toLowerCase().includes(q) ||
        (activeLoan && activeLoan.borrowerName.toLowerCase().includes(q))
      );
    });
  }, [books, loans, searchQuery, statusFilter]);

  const activeLoansCount = useMemo(
    () => loans.filter((l) => !l.returnDate).length,
    [loans]
  );

  const handleSaveBook = (
    data: Omit<Book, 'id' | 'createdAt' | 'updatedAt' | 'status' | 'currentLoanId'>
  ) => {
    const now = new Date().toISOString();
    if (editingBook) {
      setBooks((prev) =>
        prev.map((b) =>
          b.id === editingBook.id ? { ...b, ...data, updatedAt: now } : b
        )
      );
      setEditingBook(null);
    } else {
      const newBook: Book = {
        ...data,
        id: `book-${Date.now()}`,
        status: 'available',
        createdAt: now,
        updatedAt: now,
      };
      setBooks((prev) => [newBook, ...prev]);
    }
    setShowFormModal(false);
  };

  const handleDeleteBook = (bookId: string) => {
    if (!window.confirm('Tem certeza que deseja excluir este livro da estante?')) return;
    setBooks((prev) => prev.filter((b) => b.id !== bookId));
    setSelectedBook(null);
  };

  const handleConfirmLoan = (data: {
    direction: LoanDirection;
    borrowerName: string;
    borrowerContact?: string;
    loanDate: string;
    dueDate?: string;
    notes?: string;
  }) => {
    if (!lendingBook) return;
    const loanId = `loan-${Date.now()}`;
    const newLoan: LoanRecord = {
      id: loanId,
      bookId: lendingBook.id,
      userId: currentUserId,
      ...data,
    };

    setLoans((prev) => [newLoan, ...prev]);
    setBooks((prev) =>
      prev.map((b) =>
        b.id === lendingBook.id
          ? {
              ...b,
              status: data.direction === 'borrowed' ? 'borrowed' : 'loaned',
              currentLoanId: loanId,
              updatedAt: new Date().toISOString(),
            }
          : b
      )
    );
    setLendingBook(null);
    setSelectedBook(null);
  };

  const handleAddUser = (userData: Omit<UserProfile, 'id'>) => {
    const newUser: UserProfile = {
      ...userData,
      id: `user-${Date.now()}`,
    };
    setUsers((prev) => [...prev, newUser]);
    setCurrentUserId(newUser.id);
  };

  const handleDeleteUser = (userId: string) => {
    if (users.length <= 1) return;
    setUsers((prev) => prev.filter((u) => u.id !== userId));
    if (currentUserId === userId) {
      const remaining = users.find((u) => u.id !== userId);
      if (remaining) setCurrentUserId(remaining.id);
    }
  };

  const handleReturnBook = (loanId: string) => {
    const today = new Date().toISOString().slice(0, 10);
    const targetLoan = loans.find((l) => l.id === loanId);
    if (!targetLoan) return;

    setLoans((prev) =>
      prev.map((l) => (l.id === loanId ? { ...l, returnDate: today } : l))
    );
    setBooks((prev) =>
      prev.map((b) =>
        b.id === targetLoan.bookId
          ? {
              ...b,
              status: 'available',
              currentLoanId: undefined,
              updatedAt: new Date().toISOString(),
            }
          : b
      )
    );
    setSelectedBook(null);
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-24 sm:pb-8">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <Library className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-slate-900">
                Minha Estante
              </h1>
              <p className="text-xs text-slate-500">
                {books.length} {books.length === 1 ? 'livro' : 'livros'} •{' '}
                {activeLoansCount} emprestado(s)
              </p>
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-1 rounded-xl bg-slate-100 p-1 sm:flex">
            <button
              type="button"
              onClick={() => setActiveTab('books')}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                activeTab === 'books'
                  ? 'bg-white text-indigo-600 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen className="h-4 w-4" />
              Livros
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('locator')}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                activeTab === 'locator'
                  ? 'bg-white text-indigo-600 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <MapPin className="h-4 w-4" />
              Estante
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('loans')}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                activeTab === 'loans'
                  ? 'bg-white text-indigo-600 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Handshake className="h-4 w-4" />
              Empréstimos
              {activeLoansCount > 0 && (
                <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {activeLoansCount}
                </span>
              )}
            </button>
          </nav>

          <button
            type="button"
            onClick={() => {
              setEditingBook(null);
              setShowFormModal(true);
            }}
            className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">Novo Livro</span>
            <span className="sm:hidden">Novo</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 py-6">
        {activeTab === 'books' && (
          <div className="space-y-5">
            {/* Search & Status Filter */}
            <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar por título, autor, ISBN ou estante..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
              </div>
              <div className="flex gap-1.5">
                {(['all', 'available', 'loaned'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStatusFilter(status)}
                    className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                      statusFilter === status
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {status === 'all'
                      ? 'Todos'
                      : status === 'available'
                      ? 'Disponíveis'
                      : 'Emprestados'}
                  </button>
                ))}
              </div>
            </div>

            {/* Book Grid */}
            {filteredBooks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
                <BookOpen className="mx-auto h-12 w-12 text-slate-300" />
                <h3 className="mt-3 text-base font-semibold text-slate-800">
                  Nenhum livro encontrado
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Cadastre um novo livro usando código de barras, ISBN, QR Code ou foto da capa.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredBooks.map((book) => (
                  <button
                    key={book.id}
                    type="button"
                    onClick={() => setSelectedBook(book)}
                    className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition hover:border-indigo-300 hover:shadow-md"
                  >
                    <div className="flex gap-3.5">
                      <div className="flex h-28 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-100 bg-slate-100">
                        {book.coverUrl ? (
                          <img
                            src={book.coverUrl}
                            alt={book.title}
                            className="h-full w-full object-cover transition group-hover:scale-105"
                          />
                        ) : (
                          <BookOpen className="h-7 w-7 text-slate-300" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="mb-1">
                          {book.status === 'available' ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                              <CheckCircle2 className="h-3 w-3" />
                              Na estante
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                              <Clock className="h-3 w-3" />
                              Emprestado
                            </span>
                          )}
                        </div>
                        <h3 className="line-clamp-2 text-sm font-bold text-slate-900">
                          {book.title}
                        </h3>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {book.authors.join(', ') || 'Autor não informado'}
                        </p>
                        <p className="mt-2 line-clamp-2 text-xs text-slate-600">
                          {book.summary || 'Sem resumo cadastrado.'}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
                      <span className="flex items-center gap-1 font-medium text-emerald-700">
                        <MapPin className="h-3.5 w-3.5" />
                        {book.location.bookcase} • Prat. {book.location.shelf} ({book.location.position})
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'locator' && (
          <ShelfLocatorView
            books={books}
            onSelectBook={(book) => setSelectedBook(book)}
          />
        )}

        {activeTab === 'loans' && (
          <LoansView
            books={books}
            loans={loans}
            onReturnBook={handleReturnBook}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed right-0 bottom-0 left-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white/95 px-2 py-2 backdrop-blur-md sm:hidden">
        <button
          type="button"
          onClick={() => setActiveTab('books')}
          className={`flex flex-col items-center gap-0.5 rounded-xl px-4 py-1.5 text-[11px] font-semibold ${
            activeTab === 'books' ? 'text-indigo-600' : 'text-slate-500'
          }`}
        >
          <BookOpen className="h-5 w-5" />
          Livros
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('locator')}
          className={`flex flex-col items-center gap-0.5 rounded-xl px-4 py-1.5 text-[11px] font-semibold ${
            activeTab === 'locator' ? 'text-indigo-600' : 'text-slate-500'
          }`}
        >
          <MapPin className="h-5 w-5" />
          Estante
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('loans')}
          className={`relative flex flex-col items-center gap-0.5 rounded-xl px-4 py-1.5 text-[11px] font-semibold ${
            activeTab === 'loans' ? 'text-indigo-600' : 'text-slate-500'
          }`}
        >
          <Handshake className="h-5 w-5" />
          Empréstimos
          {activeLoansCount > 0 && (
            <span className="absolute top-1 right-2.5 flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 text-[9px] font-bold text-white">
              {activeLoansCount}
            </span>
          )}
        </button>
      </nav>

      {/* Modals */}
      {showFormModal && (
        <BookFormModal
          initialBook={editingBook}
          existingBookcases={existingBookcases}
          onSave={handleSaveBook}
          onClose={() => {
            setShowFormModal(false);
            setEditingBook(null);
          }}
        />
      )}

      {selectedBook && (
        <BookDetailModal
          book={selectedBook}
          activeLoan={loans.find((l) => l.id === selectedBook.currentLoanId && !l.returnDate)}
          onEdit={() => {
            setEditingBook(selectedBook);
            setSelectedBook(null);
            setShowFormModal(true);
          }}
          onDelete={() => handleDeleteBook(selectedBook.id)}
          onLend={() => setLendingBook(selectedBook)}
          onReturn={handleReturnBook}
          onClose={() => setSelectedBook(null)}
        />
      )}

      {lendingBook && (
        <LoanModal
          book={lendingBook}
          onConfirm={handleConfirmLoan}
          onClose={() => setLendingBook(null)}
        />
      )}
    </div>
  );
}

export default App;

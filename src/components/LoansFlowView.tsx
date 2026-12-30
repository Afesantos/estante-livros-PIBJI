import React, { useMemo, useState } from 'react';
import {
  Search,
  SlidersHorizontal,
  Plus,
  BookOpen,
  Repeat,
  Tag,
  ArrowLeft,
  MoreVertical,
  Calendar,
  Clock,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Send,
  Phone,
  Mail,
  User,
  X,
  ChevronRight,
} from 'lucide-react';
import { BookItem, Bookshelf, LoanRecord } from '../types';

interface LoansFlowViewProps {
  books: BookItem[];
  shelves: Bookshelf[];
  loans: LoanRecord[];
  currentUserName?: string;
  canManage: boolean;
  onCreateLoan: (payload: {
    bookId: string;
    borrowerName: string;
    borrowerContact?: string;
    borrowerOrganization?: string;
    loanDate: string;
    dueDate: string;
    notes?: string;
    autoReminder?: boolean;
  }) => void;
  onReturnLoan: (loanId: string) => void;
  onRenewLoan: (loanId: string, extraDays?: number) => void;
  onNavigateTab: (tab: 'catalogo' | 'estantes' | 'emprestimos' | 'etiquetas') => void;
  onToast?: (msg: string, kind?: 'ok' | 'err') => void;
}

type LoanFilterTab = 'active' | 'borrowed' | 'history';
type FlowScreen = 'dashboard' | 'create' | 'details';

const todayIso = () => new Date().toISOString().slice(0, 10);

const addDaysIso = (baseIso: string, days: number) => {
  const dt = new Date(`${baseIso}T12:00:00`);
  if (Number.isNaN(dt.getTime())) return todayIso();
  dt.setDate(dt.getDate() + days);
  return dt.toISOString().slice(0, 10);
};

const formatDateBr = (iso?: string) => {
  if (!iso) return '—';
  const dt = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString('pt-BR');
};

const getDaysDiffFromToday = (dueIso?: string): number | null => {
  if (!dueIso) return null;
  const due = new Date(`${dueIso}T12:00:00`);
  const now = new Date(`${todayIso()}T12:00:00`);
  if (Number.isNaN(due.getTime())) return null;
  return Math.round((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
};

export const LoansFlowView: React.FC<LoansFlowViewProps> = ({
  books,
  shelves,
  loans,
  currentUserName = 'Agnaldo',
  canManage,
  onCreateLoan,
  onReturnLoan,
  onRenewLoan,
  onNavigateTab,
  onToast,
}) => {
  const [screen, setScreen] = useState<FlowScreen>('dashboard');
  const [filterTab, setFilterTab] = useState<LoanFilterTab>('active');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [selectedLoanId, setSelectedLoanId] = useState<string | null>(null);
  const [detailsMenuOpen, setDetailsMenuOpen] = useState(false);

  const availableBooks = useMemo(
    () => books.filter((b) => b.status !== 'emprestado'),
    [books]
  );
  const [selectedBookId, setSelectedBookId] = useState<string>(() => availableBooks[0]?.id || books[0]?.id || '');
  const [bookPickerOpen, setBookPickerOpen] = useState(false);
  const [borrowerName, setBorrowerName] = useState('');
  const [borrowerContact, setBorrowerContact] = useState('');
  const [borrowerOrg, setBorrowerOrg] = useState('');
  const [loanDate, setLoanDate] = useState<string>(todayIso());
  const [dueDate, setDueDate] = useState<string>(addDaysIso(todayIso(), 14));
  const [autoReminder, setAutoReminder] = useState(true);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const bookMap = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);
  const shelfMap = useMemo(() => new Map(shelves.map((s) => [s.id, s])), [shelves]);

  const activeLoans = useMemo(
    () => loans.filter((l) => l.status === 'ativo'),
    [loans]
  );
  const historyLoans = useMemo(
    () => loans.filter((l) => l.status !== 'ativo'),
    [loans]
  );

  const overdueCount = useMemo(
    () =>
      activeLoans.filter((l) => {
        const diff = getDaysDiffFromToday(l.dueDate);
        return diff !== null && diff < 0;
      }).length,
    [activeLoans]
  );

  const onTimeCount = Math.max(0, activeLoans.length - overdueCount);

  const visibleLoans = useMemo(() => {
    const base =
      filterTab === 'history'
        ? historyLoans
        : filterTab === 'borrowed'
          ? activeLoans.filter((l) => Boolean(l.borrowerContact || l.borrowerName))
          : activeLoans;

    const q = searchQuery.trim().toLowerCase();
    return base.filter((loan) => {
      if (filterTab === 'active' && onlyOverdue) {
        const diff = getDaysDiffFromToday(loan.dueDate);
        if (diff === null || diff >= 0) return false;
      }
      if (!q) return true;
      const book = bookMap.get(loan.bookId);
      const hay = [
        book?.title || '',
        book?.author || '',
        loan.borrowerName || '',
        loan.borrowerContact || '',
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [filterTab, historyLoans, activeLoans, onlyOverdue, searchQuery, bookMap]);

  const selectedLoan = useMemo(
    () => loans.find((l) => l.id === selectedLoanId) || activeLoans[0] || loans[0] || null,
    [loans, selectedLoanId, activeLoans]
  );

  const selectedFormBook = useMemo(
    () => bookMap.get(selectedBookId) || availableBooks[0] || books[0] || null,
    [bookMap, selectedBookId, availableBooks, books]
  );

  const openCreateForm = () => {
    if (!canManage) {
      onToast?.('Entre com uma conta para registrar empréstimos.', 'err');
      return;
    }
    const defaultBook = availableBooks[0] || books[0];
    setSelectedBookId(defaultBook?.id || '');
    setBorrowerName('');
    setBorrowerContact('');
    setBorrowerOrg('');
    const today = todayIso();
    setLoanDate(today);
    setDueDate(addDaysIso(today, 14));
    setAutoReminder(true);
    setNotes('');
    setFormError(null);
    setScreen('create');
  };

  const handleConfirmCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFormBook) {
      setFormError('Selecione um livro disponível.');
      return;
    }
    if (!borrowerName.trim()) {
      setFormError('Informe o nome da pessoa que receberá o livro.');
      return;
    }
    onCreateLoan({
      bookId: selectedFormBook.id,
      borrowerName: borrowerName.trim(),
      borrowerContact: borrowerContact.trim() || undefined,
      borrowerOrganization: borrowerOrg.trim() || undefined,
      loanDate,
      dueDate,
      notes: notes.trim() || undefined,
      autoReminder,
    });
    setScreen('dashboard');
    setFilterTab('active');
  };

  const renderStatusPill = (loan: LoanRecord) => {
    if (loan.status !== 'ativo') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#E9EFEA] px-2.5 py-0.5 text-[11px] font-semibold text-[#24473A]">
          Devolvido
        </span>
      );
    }
    const diff = getDaysDiffFromToday(loan.dueDate);
    if (diff !== null && diff < 0) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#FDECEC] border border-[#F3C5C5] px-2.5 py-0.5 text-[11px] font-semibold text-[#B42318]">
          <AlertTriangle className="w-3 h-3" />
          Atrasado · {Math.abs(diff)}d
        </span>
      );
    }
    if (diff === 0) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF4E6] border border-[#F5D6A7] px-2.5 py-0.5 text-[11px] font-semibold text-[#9A5B13]">
          Vence hoje
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#F4ECE3] border border-[#E5D7C6] px-2.5 py-0.5 text-[11px] font-semibold text-[#6F5239]">
        Faltam {diff ?? 14} dias
      </span>
    );
  };

  return (
    <div className="min-h-[70vh] rounded-3xl bg-[#FAF6F1] border border-[#E6DDD0] overflow-hidden flex flex-col">
      {screen === 'dashboard' && (
        <div className="flex-1 flex flex-col">
          <div className="px-4 sm:px-6 pt-4 pb-3 bg-[#FAF6F1] border-b border-[#EAE2D7] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#24473A] text-[#FAF6F1] flex items-center justify-center shrink-0 shadow-xs">
                <BookOpen className="w-5 h-5" />
              </div>
              <div className="leading-tight min-w-0">
                <p className="text-[11px] font-medium text-[#7A6F67]">Ex Libris</p>
                <h2 className="text-lg sm:text-xl font-bold text-[#1D221F] truncate">
                  Empréstimos
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSearchOpen((v) => !v)}
                className="p-2 rounded-full hover:bg-[#EFE7DC] text-[#241F1C] cursor-pointer"
                aria-label="Buscar empréstimo"
              >
                <Search className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => setOnlyOverdue((v) => !v)}
                className={`p-2 rounded-full border cursor-pointer transition-colors ${
                  onlyOverdue
                    ? 'bg-[#B4532A] text-white border-[#B4532A]'
                    : 'hover:bg-[#EFE7DC] text-[#241F1C] border-transparent'
                }`}
                aria-label="Filtrar atrasados"
                title="Filtrar apenas atrasados"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            </div>
          </div>

          {searchOpen && (
            <div className="px-4 sm:px-6 py-2.5 bg-[#FFFDF9] border-b border-[#EAE2D7] flex items-center gap-2">
              <Search className="w-4 h-4 text-[#7A6F67]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por livro, autor ou leitor..."
                className="w-full bg-transparent text-sm text-[#1D221F] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="p-1 text-[#7A6F67] hover:text-[#1D221F] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          )}

          <div className="px-4 sm:px-6 pt-3 pb-2 flex items-center gap-2 overflow-x-auto">
            <button
              type="button"
              onClick={() => setFilterTab('active')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                filterTab === 'active'
                  ? 'bg-[#B4532A] text-white'
                  : 'bg-[#F3ECE3] text-[#4A423D] hover:bg-[#E9DFD2]'
              }`}
            >
              Emprestados ({activeLoans.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('borrowed')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                filterTab === 'borrowed'
                  ? 'bg-[#B4532A] text-white'
                  : 'bg-[#F3ECE3] text-[#4A423D] hover:bg-[#E9DFD2]'
              }`}
            >
              Pegos Emprestados ({activeLoans.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('history')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                filterTab === 'history'
                  ? 'bg-[#B4532A] text-white'
                  : 'bg-[#F3ECE3] text-[#4A423D] hover:bg-[#E9DFD2]'
              }`}
            >
              Histórico ({historyLoans.length})
            </button>
          </div>

          <div className="px-4 sm:px-6 py-2 grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl bg-[#FFFDF9] border border-[#EAE2D7] px-3.5 py-2.5">
              <p className="text-[11px] font-medium text-[#7A6F67]">Total Ativos</p>
              <p className="text-xl font-bold text-[#1D221F] mt-0.5">{activeLoans.length}</p>
            </div>
            <div className="rounded-2xl bg-[#FFFDF9] border border-[#EAE2D7] px-3.5 py-2.5">
              <p className="text-[11px] font-medium text-[#B42318]">Atrasados</p>
              <p className="text-xl font-bold text-[#B42318] mt-0.5">{overdueCount}</p>
            </div>
            <div className="rounded-2xl bg-[#FFFDF9] border border-[#EAE2D7] px-3.5 py-2.5">
              <p className="text-[11px] font-medium text-[#24473A]">No Prazo</p>
              <p className="text-xl font-bold text-[#24473A] mt-0.5">{onTimeCount}</p>
            </div>
          </div>

          <div className="px-4 sm:px-6 py-3 space-y-2.5 flex-1">
            {visibleLoans.length === 0 ? (
              <div className="rounded-2xl bg-[#FFFDF9] border border-dashed border-[#D8CEBC] p-8 text-center space-y-2">
                <p className="text-sm font-semibold text-[#1D221F]">
                  Nenhum empréstimo encontrado
                </p>
                <p className="text-xs text-[#7A6F67]">
                  Registe um novo empréstimo para acompanhar prazos e devoluções.
                </p>
              </div>
            ) : (
              visibleLoans.map((loan) => {
                const book = bookMap.get(loan.bookId);
                const shelf = book ? shelfMap.get(book.shelfId) : undefined;
                return (
                  <button
                    key={loan.id}
                    type="button"
                    onClick={() => {
                      setSelectedLoanId(loan.id);
                      setDetailsMenuOpen(false);
                      setScreen('details');
                    }}
                    className="w-full text-left rounded-2xl bg-[#FFFDF9] hover:bg-[#F7F1E8] border border-[#EAE2D7] p-3.5 flex items-center gap-3.5 transition-colors cursor-pointer"
                  >
                    {book?.coverUrl ? (
                      <img
                        src={book.coverUrl}
                        alt={book.title}
                        className="w-12 h-16 rounded-lg object-cover border border-[#E2D9C9] shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-16 rounded-lg bg-[#24473A] text-white flex items-center justify-center text-[10px] font-bold shrink-0 px-1 text-center leading-tight">
                        {book?.title?.slice(0, 14) || 'Livro'}
                      </div>
                    )}

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#1D221F] truncate">
                            {book?.title || 'Livro'}
                          </p>
                          <p className="text-xs text-[#7A6F67] truncate">
                            {book?.author || shelf?.name || 'Acervo'}
                          </p>
                        </div>
                        <div className="shrink-0">{renderStatusPill(loan)}</div>
                      </div>
                      <p className="text-xs font-medium text-[#4A423D] flex items-center gap-1.5 truncate">
                        <User className="w-3.5 h-3.5 text-[#8A7F76] shrink-0" />
                        {loan.borrowerName}
                      </p>
                      <p className="text-[11px] text-[#7A6F67] truncate">
                        Emprestado em {formatDateBr(loan.loanDate)} · Devolução:{' '}
                        {formatDateBr(loan.dueDate)}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div className="sticky bottom-0 bg-[#FAF6F1]/95 backdrop-blur-xs border-t border-[#EAE2D7]">
            <div className="px-4 sm:px-6 py-2.5 flex justify-end">
              <button
                type="button"
                onClick={openCreateForm}
                className="inline-flex items-center gap-2 rounded-2xl bg-[#B4532A] hover:bg-[#994320] text-white text-xs sm:text-sm font-semibold px-4 py-3 shadow-md cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Novo Empréstimo
              </button>
            </div>
            <div className="grid grid-cols-3 border-t border-[#EAE2D7] bg-[#FFFDF9] text-center">
              <button
                type="button"
                onClick={() => onNavigateTab('catalogo')}
                className="py-2.5 flex flex-col items-center gap-0.5 text-[11px] font-medium text-[#6B615A] hover:text-[#1D221F] cursor-pointer"
              >
                <BookOpen className="w-4 h-4" />
                Catálogo
              </button>
              <button
                type="button"
                onClick={() => setScreen('dashboard')}
                className="py-2.5 flex flex-col items-center gap-0.5 text-[11px] font-semibold text-[#B4532A] bg-[#FAF6F1] cursor-pointer"
              >
                <Repeat className="w-4 h-4" />
                Empréstimos
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('etiquetas')}
                className="py-2.5 flex flex-col items-center gap-0.5 text-[11px] font-medium text-[#6B615A] hover:text-[#1D221F] cursor-pointer"
              >
                <Tag className="w-4 h-4" />
                Etiquetas
              </button>
            </div>
          </div>
        </div>
      )}

      {screen === 'create' && (
        <form onSubmit={handleConfirmCreate} className="flex-1 flex flex-col">
          <div className="px-4 sm:px-6 py-4 bg-[#FFFDF9] border-b border-[#EAE2D7] flex items-center gap-3">
            <button
              type="button"
              onClick={() => setScreen('dashboard')}
              className="p-1.5 -ml-1.5 rounded-full hover:bg-[#EFE7DC] text-[#1D221F] cursor-pointer"
              aria-label="Voltar"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#1D221F]">Novo Empréstimo</h2>
              <p className="text-[11px] text-[#7A6F67]">Passo 1 de 2 · Detalhes</p>
            </div>
          </div>

          <div className="p-4 sm:p-6 space-y-4 flex-1">
            <div className="rounded-2xl bg-[#FFFDF9] border border-[#EAE2D7] p-4 space-y-2.5">
              <p className="text-xs font-semibold text-[#4A423D]">Livro Selecionado</p>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {selectedFormBook?.coverUrl ? (
                    <img
                      src={selectedFormBook.coverUrl}
                      alt={selectedFormBook.title}
                      className="w-10 h-14 rounded-md object-cover border border-[#E2D9C9]"
                    />
                  ) : (
                    <div className="w-10 h-14 rounded-md bg-[#24473A] text-white flex items-center justify-center text-[10px] font-bold">
                      ISBN
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#1D221F] truncate">
                      {selectedFormBook?.title || 'Nenhum livro disponível'}
                    </p>
                    <p className="text-xs text-[#7A6F67] truncate">
                      {selectedFormBook?.author || 'Selecione uma obra'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setBookPickerOpen((v) => !v)}
                  className="px-3 py-1.5 rounded-xl border border-[#D8CEBC] bg-[#FAF6F1] hover:bg-[#EFE7DC] text-xs font-semibold text-[#1D221F] cursor-pointer shrink-0"
                >
                  Alterar
                </button>
              </div>
              {bookPickerOpen && (
                <select
                  value={selectedBookId}
                  onChange={(e) => {
                    setSelectedBookId(e.target.value);
                    setBookPickerOpen(false);
                  }}
                  className="mt-2 w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-xs text-[#1D221F]"
                >
                  {books.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title} — {b.author} {b.status === 'emprestado' ? '(Emprestado)' : ''}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="rounded-2xl bg-[#FFFDF9] border border-[#EAE2D7] p-4 space-y-3">
              <p className="text-xs font-semibold text-[#4A423D]">Para Quem?</p>
              <input
                type="text"
                required
                value={borrowerName}
                onChange={(e) => setBorrowerName(e.target.value)}
                placeholder="Nome completo do leitor (ex.: Dra. Mariana Santos)"
                className="w-full rounded-xl border border-[#D8CEBC] bg-[#FAF6F1] px-3.5 py-2.5 text-sm text-[#1D221F] focus:outline-none focus:border-[#B4532A]"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={borrowerContact}
                  onChange={(e) => setBorrowerContact(e.target.value)}
                  placeholder="E-mail ou telefone"
                  className="w-full rounded-xl border border-[#D8CEBC] bg-[#FAF6F1] px-3.5 py-2 text-xs text-[#1D221F] focus:outline-none focus:border-[#B4532A]"
                />
                <input
                  type="text"
                  value={borrowerOrg}
                  onChange={(e) => setBorrowerOrg(e.target.value)}
                  placeholder="Área / Departamento (opcional)"
                  className="w-full rounded-xl border border-[#D8CEBC] bg-[#FAF6F1] px-3.5 py-2 text-xs text-[#1D221F] focus:outline-none focus:border-[#B4532A]"
                />
              </div>
            </div>

            <div className="rounded-2xl bg-[#FFFDF9] border border-[#EAE2D7] p-4 space-y-3">
              <p className="text-xs font-semibold text-[#4A423D]">Prazos & Condições</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 block">
                  <span className="text-[11px] font-medium text-[#7A6F67] flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" /> Data de Empréstimo
                  </span>
                  <input
                    type="date"
                    value={loanDate}
                    onChange={(e) => setLoanDate(e.target.value)}
                    className="w-full rounded-xl border border-[#D8CEBC] bg-[#FAF6F1] px-3 py-2 text-xs text-[#1D221F]"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="text-[11px] font-medium text-[#7A6F67] flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> Data de Devolução
                  </span>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full rounded-xl border border-[#D8CEBC] bg-[#FAF6F1] px-3 py-2 text-xs text-[#1D221F]"
                  />
                </label>
              </div>

              <label className="flex items-center justify-between gap-3 pt-1 cursor-pointer">
                <div>
                  <p className="text-xs font-semibold text-[#1D221F]">Enviar lembrete automático</p>
                  <p className="text-[11px] text-[#7A6F67]">
                    Notificação e e-mail 2 dias antes do prazo
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={autoReminder}
                  onChange={(e) => setAutoReminder(e.target.checked)}
                  className="w-4 h-4 accent-[#B4532A]"
                />
              </label>
            </div>

            <div className="rounded-2xl bg-[#FFFDF9] border border-[#EAE2D7] p-4 space-y-2">
              <label className="text-xs font-semibold text-[#4A423D] block">Observações</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex.: Emprestado para leitura do clube de estudos..."
                className="w-full rounded-xl border border-[#D8CEBC] bg-[#FAF6F1] px-3.5 py-2 text-xs text-[#1D221F] focus:outline-none focus:border-[#B4532A]"
              />
            </div>

            {formError && (
              <p className="text-xs font-medium text-[#B42318] bg-[#FDECEC] border border-[#F3C5C5] rounded-xl px-3.5 py-2">
                {formError}
              </p>
            )}
          </div>

          <div className="px-4 sm:px-6 py-4 bg-[#FFFDF9] border-t border-[#EAE2D7]">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#B4532A] hover:bg-[#994320] text-white text-sm font-semibold py-3.5 shadow-sm cursor-pointer"
            >
              Confirmar Empréstimo
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      )}

      {screen === 'details' && (
        <div className="flex-1 flex flex-col">
          <div className="px-4 sm:px-6 py-4 bg-[#FFFDF9] border-b border-[#EAE2D7] flex items-center justify-between gap-3 relative">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setScreen('dashboard')}
                className="p-1.5 -ml-1.5 rounded-full hover:bg-[#EFE7DC] text-[#1D221F] cursor-pointer"
                aria-label="Voltar"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h2 className="text-base sm:text-lg font-bold text-[#1D221F]">
                Detalhes do Empréstimo
              </h2>
            </div>

            <button
              type="button"
              onClick={() => setDetailsMenuOpen((v) => !v)}
              className="p-2 rounded-full hover:bg-[#EFE7DC] text-[#1D221F] cursor-pointer"
              aria-label="Mais opções"
            >
              <MoreVertical className="w-5 h-5" />
            </button>

            {detailsMenuOpen && selectedLoan && (
              <div className="absolute right-4 top-14 z-20 w-48 rounded-2xl bg-[#FFFDF9] border border-[#E2D9C9] shadow-lg py-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setDetailsMenuOpen(false);
                    onRenewLoan(selectedLoan.id, 7);
                    onToast?.('Prazo renovado em +7 dias.', 'ok');
                  }}
                  className="w-full text-left px-4 py-2.5 hover:bg-[#FAF6F1] cursor-pointer"
                >
                  Renovar +7 dias
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDetailsMenuOpen(false);
                    onReturnLoan(selectedLoan.id);
                    setScreen('dashboard');
                  }}
                  className="w-full text-left px-4 py-2.5 text-[#24473A] font-semibold hover:bg-[#FAF6F1] cursor-pointer"
                >
                  Registrar Devolução
                </button>
              </div>
            )}
          </div>

          {!selectedLoan ? (
            <div className="p-8 text-center text-sm text-[#7A6F67]">
              Selecione um empréstimo para ver os detalhes.
            </div>
          ) : (
            <div className="p-4 sm:p-6 space-y-4 flex-1">
              <div className="rounded-2xl bg-[#FFFDF9] border border-[#EAE2D7] p-4 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-[#1D221F] flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#B4532A]" />
                    {selectedLoan.status === 'ativo'
                      ? (() => {
                          const diff = getDaysDiffFromToday(selectedLoan.dueDate);
                          if (diff !== null && diff < 0) {
                            return `Atrasado há ${Math.abs(diff)} dias`;
                          }
                          return `Emprestado · Faltam ${diff ?? 14} dias`;
                        })()
                      : 'Devolução concluída'}
                  </p>
                  {renderStatusPill(selectedLoan)}
                </div>
                <p className="text-xs text-[#7A6F67]">
                  Devolução prevista para {formatDateBr(selectedLoan.dueDate)}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(() => {
                  const book = bookMap.get(selectedLoan.bookId);
                  return (
                    <div className="rounded-2xl bg-[#24473A] text-white p-4 flex flex-col justify-between gap-3">
                      <div>
                        <p className="text-[11px] text-white/75 truncate">
                          {book?.author || 'Autor'}
                        </p>
                        <h3 className="text-lg font-bold leading-snug mt-0.5">
                          {book?.title || 'Livro'}
                        </h3>
                      </div>
                      <p className="text-[11px] text-white/80 font-mono truncate">
                        ISBN: {book?.isbn || selectedLoan.bookId}
                      </p>
                    </div>
                  );
                })()}

                <div className="rounded-2xl bg-[#FFFDF9] border border-[#EAE2D7] p-4 space-y-2.5">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full bg-[#F4ECE3] text-[#B4532A] flex items-center justify-center font-bold text-sm shrink-0">
                      {selectedLoan.borrowerName.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#1D221F] truncate">
                        {selectedLoan.borrowerName}
                      </p>
                      <p className="text-[11px] text-[#7A6F67] truncate">
                        {selectedLoan.borrowerContact || 'Contato não informado'}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    {selectedLoan.borrowerContact?.includes('@') ? (
                      <a
                        href={`mailto:${selectedLoan.borrowerContact}`}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D8CEBC] py-2 text-xs font-semibold text-[#1D221F] hover:bg-[#FAF6F1]"
                      >
                        <Mail className="w-3.5 h-3.5" /> Mensagem
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onToast?.('Lembrete copiado para envio.', 'ok')}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D8CEBC] py-2 text-xs font-semibold text-[#1D221F] hover:bg-[#FAF6F1] cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" /> Mensagem
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onToast?.('Contato exibido no cartão.', 'ok')}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D8CEBC] py-2 text-xs font-semibold text-[#1D221F] hover:bg-[#FAF6F1] cursor-pointer"
                    >
                      <Phone className="w-3.5 h-3.5" /> Ligar
                    </button>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-[#FFFDF9] border border-[#EAE2D7] p-4 space-y-2.5">
                <h3 className="text-xs font-bold text-[#1D221F]">Histórico do Empréstimo</h3>
                <ul className="space-y-2 text-xs text-[#4A423D]">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#24473A] shrink-0" />
                    <span>
                      <strong>{formatDateBr(selectedLoan.loanDate)}</strong> · Empréstimo registrado
                      por {currentUserName}
                    </span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#B4532A] shrink-0" />
                    <span>
                      <strong>{formatDateBr(selectedLoan.dueDate)}</strong> · Data limite para
                      devolução
                    </span>
                  </li>
                  {selectedLoan.returnedAt && (
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#24473A] shrink-0" />
                      <span>
                        <strong>{formatDateBr(selectedLoan.returnedAt.slice(0, 10))}</strong> ·
                        Devolução registrada
                      </span>
                    </li>
                  )}
                </ul>
              </div>

              {selectedLoan.status === 'ativo' && canManage && (
                <div className="space-y-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onReturnLoan(selectedLoan.id);
                      setScreen('dashboard');
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#24473A] hover:bg-[#1B362C] text-white text-sm font-semibold py-3 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Registrar Devolução
                  </button>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        onRenewLoan(selectedLoan.id, 7);
                        onToast?.('Prazo renovado em +7 dias.', 'ok');
                      }}
                      className="inline-flex items-center justify-center gap-2 rounded-2xl border border-[#D8CEBC] bg-[#FFFDF9] hover:bg-[#FAF6F1] text-xs font-semibold text-[#1D221F] py-2.5 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Renovar Prazo (+7 dias)
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onToast?.(
                          `Lembrete preparado para ${selectedLoan.borrowerName}.`,
                          'ok'
                        )
                      }
                      className="inline-flex items-center justify-center gap-2 rounded-2xl border border-[#D8CEBC] bg-[#FFFDF9] hover:bg-[#FAF6F1] text-xs font-semibold text-[#1D221F] py-2.5 cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                      Enviar Lembrete
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-3 border-t border-[#EAE2D7] bg-[#FFFDF9] text-center">
            <button
              type="button"
              onClick={() => onNavigateTab('catalogo')}
              className="py-2.5 flex flex-col items-center gap-0.5 text-[11px] font-medium text-[#6B615A] hover:text-[#1D221F] cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              Catálogo
            </button>
            <button
              type="button"
              onClick={() => setScreen('dashboard')}
              className="py-2.5 flex flex-col items-center gap-0.5 text-[11px] font-semibold text-[#B4532A] bg-[#FAF6F1] cursor-pointer"
            >
              <Repeat className="w-4 h-4" />
              Empréstimos
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('etiquetas')}
              className="py-2.5 flex flex-col items-center gap-0.5 text-[11px] font-medium text-[#6B615A] hover:text-[#1D221F] cursor-pointer"
            >
              <Tag className="w-4 h-4" />
              Etiquetas
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

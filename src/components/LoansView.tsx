import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  HandHeart,
  RotateCcw,
  CalendarPlus,
  Search,
  MapPin,
  History,
  User,
} from 'lucide-react';
import { Book, Bookshelf, LoanRecord } from '../types';
import {
  formatDateBR,
  getDaysDiffFromToday,
  getLocationCode,
  getOverdueDays,
  isLoanOverdue,
  normalizeText,
} from '../utils/location';
import { BookCover } from './BookCover';

interface LoansViewProps {
  books: Book[];
  shelves: Bookshelf[];
  loans: LoanRecord[];
  onReturnLoan: (loanId: string) => void;
  onExtendLoan: (loanId: string, extraDays: number) => void;
  onOpenNewLoan: () => void;
  onSelectBook: (book: Book) => void;
  onLocateBook: (book: Book) => void;
  canManageBook?: (bookId: string) => boolean;
  canCreateAnyLoan?: boolean;
}

export const LoansView: React.FC<LoansViewProps> = ({
  books,
  shelves,
  loans,
  onReturnLoan,
  onExtendLoan,
  onOpenNewLoan,
  onSelectBook,
  onLocateBook,
  canManageBook,
  canCreateAnyLoan = true,
}) => {
  const [subTab, setSubTab] = useState<'ativos' | 'historico'>('ativos');
  const [search, setSearch] = useState('');

  const bookMap = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);

  const activeLoans = useMemo(() => {
    return loans
      .filter((l) => !l.returnedAt)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [loans]);

  const returnedLoans = useMemo(() => {
    return loans
      .filter((l) => !!l.returnedAt)
      .sort((a, b) => (b.returnedAt || '').localeCompare(a.returnedAt || ''));
  }, [loans]);

  const overdueCount = useMemo(
    () => activeLoans.filter((l) => isLoanOverdue(l)).length,
    [activeLoans]
  );

  const dueSoonCount = useMemo(
    () =>
      activeLoans.filter((l) => {
        const diff = getDaysDiffFromToday(l.dueDate);
        return diff >= 0 && diff <= 3;
      }).length,
    [activeLoans]
  );

  const filteredList = useMemo(() => {
    const source = subTab === 'ativos' ? activeLoans : returnedLoans;
    const q = normalizeText(search.trim());
    if (!q) return source;
    return source.filter((l) => {
      const book = bookMap.get(l.bookId);
      const hay = normalizeText(
        `${l.borrowerName} ${l.borrowerContact || ''} ${l.notes || ''} ${book?.title || ''} ${
          book?.author || ''
        }`
      );
      return hay.includes(q);
    });
  }, [subTab, activeLoans, returnedLoans, search, bookMap]);

  return (
    <div className="space-y-5">
      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        <div className="bg-[#FFFDF9] border border-[#E2D9C9] rounded-xl p-3 sm:p-4 min-w-0">
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-[#767E78] font-medium">
            <span className="truncate">Emprestados agora</span>
            <Clock className="w-4 h-4 text-[#B85C38] shrink-0" />
          </div>
          <p className="font-display text-2xl sm:text-3xl font-semibold text-[#1D221F] mt-1">
            {activeLoans.length}
          </p>
        </div>

        <div
          className={`border rounded-xl p-3 sm:p-4 min-w-0 ${
            overdueCount > 0
              ? 'bg-[#FBE9E7] border-[#E4B4AD]'
              : 'bg-[#FFFDF9] border-[#E2D9C9]'
          }`}
        >
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs font-medium text-[#767E78]">
            <span className={`truncate ${overdueCount > 0 ? 'text-[#9A2E26]' : ''}`}>Atrasados</span>
            <AlertCircle
              className={`w-4 h-4 shrink-0 ${overdueCount > 0 ? 'text-[#B4372F]' : 'text-[#767E78]'}`}
            />
          </div>
          <p
            className={`font-display text-2xl sm:text-3xl font-semibold mt-1 ${
              overdueCount > 0 ? 'text-[#9A2E26]' : 'text-[#1D221F]'
            }`}
          >
            {overdueCount}
          </p>
        </div>

        <div className="bg-[#FFFDF9] border border-[#E2D9C9] rounded-xl p-3 sm:p-4 min-w-0">
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-[#767E78] font-medium">
            <span className="truncate">Vencem em até 3d</span>
            <CalendarPlus className="w-4 h-4 text-[#C48A3A] shrink-0" />
          </div>
          <p className="font-display text-2xl sm:text-3xl font-semibold text-[#875813] mt-1">{dueSoonCount}</p>
        </div>

        <div className="bg-[#FFFDF9] border border-[#E2D9C9] rounded-xl p-3 sm:p-4 min-w-0">
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-[#767E78] font-medium">
            <span className="truncate">Devolvidos</span>
            <CheckCircle2 className="w-4 h-4 text-[#24473A] shrink-0" />
          </div>
          <p className="font-display text-2xl sm:text-3xl font-semibold text-[#24473A] mt-1">
            {returnedLoans.length}
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="bg-[#FFFDF9] border border-[#E2D9C9] rounded-2xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F6F2EA] border border-[#E2D9C9] w-full sm:w-fit">
          <button
            type="button"
            onClick={() => setSubTab('ativos')}
            className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              subTab === 'ativos'
                ? 'bg-white text-[#1D221F] shadow-xs'
                : 'text-[#767E78] hover:text-[#1D221F]'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            Ativos ({activeLoans.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('historico')}
            className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              subTab === 'historico'
                ? 'bg-white text-[#1D221F] shadow-xs'
                : 'text-[#767E78] hover:text-[#1D221F]'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Histórico ({returnedLoans.length})
          </button>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1 sm:justify-end">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="w-4 h-4 text-[#767E78] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar pessoa ou livro..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#D8CEBC] bg-[#FBF7F0] text-xs focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#24473A]/25"
            />
          </div>
          <button
            type="button"
            disabled={!canCreateAnyLoan}
            onClick={onOpenNewLoan}
            title={
              !canCreateAnyLoan
                ? 'Somente o proprietário da estante ou o Administrador pode registrar empréstimos'
                : 'Registrar novo empréstimo'
            }
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#B85C38] hover:bg-[#97482A] disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-medium shrink-0 cursor-pointer"
          >
            <HandHeart className="w-3.5 h-3.5" />
            Novo empréstimo
          </button>
        </div>
      </div>

      {/* Loan List */}
      {filteredList.length === 0 ? (
        <div className="bg-[#FFFDF9] border border-dashed border-[#D8CEBC] rounded-2xl p-12 text-center space-y-2">
          <CheckCircle2 className="w-8 h-8 text-[#24473A]/60 mx-auto" />
          <h3 className="font-display text-lg font-semibold text-[#1D221F]">
            {subTab === 'ativos'
              ? 'Nenhum empréstimo em aberto'
              : 'Nenhum registro no histórico'}
          </h3>
          <p className="text-sm text-[#767E78]">
            {subTab === 'ativos'
              ? 'Todos os seus livros estão na estante!'
              : 'Quando um livro for devolvido, ele aparecerá aqui.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredList.map((loan) => {
            const book = bookMap.get(loan.bookId);
            const overdue = !loan.returnedAt && isLoanOverdue(loan);
            const overdueDays = getOverdueDays(loan);
            const diffDays = getDaysDiffFromToday(loan.dueDate);

            return (
              <div
                key={loan.id}
                className={`bg-[#FFFDF9] border rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all ${
                  overdue ? 'border-[#E4B4AD] bg-[#FFF8F7]' : 'border-[#E2D9C9]'
                }`}
              >
                <div className="flex items-start gap-4 min-w-0 flex-1">
                  {book ? (
                    <button
                      type="button"
                      onClick={() => onSelectBook(book)}
                      className="shrink-0 cursor-pointer"
                    >
                      <BookCover book={book} size="sm" />
                    </button>
                  ) : (
                    <div className="w-12 h-[72px] rounded bg-[#EFE9DE] shrink-0" />
                  )}

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {book ? (
                        <button
                          type="button"
                          onClick={() => onSelectBook(book)}
                          className="font-display font-semibold text-base text-[#1D221F] hover:text-[#97482A] text-left break-words cursor-pointer"
                        >
                          {book.title}
                        </button>
                      ) : (
                        <span className="font-display font-semibold text-base text-[#767E78]">
                          Livro removido
                        </span>
                      )}

                      {!loan.returnedAt ? (
                        overdue ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#B4372F] text-white text-[10px] font-semibold">
                            <AlertCircle className="w-3 h-3" />
                            Atrasado há {overdueDays} dia{overdueDays > 1 ? 's' : ''}
                          </span>
                        ) : diffDays <= 3 ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F7EFE0] text-[#875813] border border-[#E6CE9E] text-[10px] font-semibold">
                            <Clock className="w-3 h-3" />
                            {diffDays === 0
                              ? 'Vence hoje'
                              : `Vence em ${diffDays} dia${diffDays > 1 ? 's' : ''}`}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EFE9DE] text-[#4B534E] text-[10px] font-medium">
                            No prazo ({diffDays}d)
                          </span>
                        )
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E3ECE7] text-[#1E4636] text-[10px] font-medium">
                          <CheckCircle2 className="w-3 h-3" />
                          Devolvido em {formatDateBR(loan.returnedAt)}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#4B534E]">
                      <span className="inline-flex items-center gap-1 font-medium text-[#1D221F]">
                        <User className="w-3.5 h-3.5 text-[#B85C38]" />
                        {loan.borrowerName}
                      </span>
                      {loan.borrowerContact && (
                        <span className="text-[#767E78]">{loan.borrowerContact}</span>
                      )}
                      {book && (
                        <button
                          type="button"
                          onClick={() => onLocateBook(book)}
                          className="inline-flex items-center gap-1 font-mono text-[11px] text-[#24473A] hover:underline cursor-pointer"
                        >
                          <MapPin className="w-3 h-3" />
                          Vaga: {getLocationCode(book, shelves)}
                        </button>
                      )}
                    </div>

                    <p className="text-[11px] text-[#767E78]">
                      Saída: <strong className="text-[#4B534E]">{formatDateBR(loan.loanDate)}</strong>{' '}
                      · Previsão:{' '}
                      <strong className={overdue ? 'text-[#9A2E26]' : 'text-[#4B534E]'}>
                        {formatDateBR(loan.dueDate)}
                      </strong>
                      {loan.notes ? ` — “${loan.notes}”` : ''}
                    </p>
                  </div>
                </div>

                {!loan.returnedAt && (() => {
                  const canManage = canManageBook ? canManageBook(loan.bookId) : true;
                  return (
                    <div className="flex flex-wrap items-center gap-2 shrink-0 self-stretch sm:self-end md:self-center">
                      <button
                        type="button"
                        disabled={!canManage}
                        onClick={() => onExtendLoan(loan.id, 7)}
                        className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl border border-[#D8CEBC] bg-white hover:bg-[#F6F2EA] disabled:opacity-45 disabled:cursor-not-allowed text-xs font-medium text-[#4B534E] cursor-pointer"
                        title={
                          canManage
                            ? 'Adicionar 7 dias ao prazo'
                            : 'Somente o proprietário da estante ou o Administrador pode prorrogar'
                        }
                      >
                        <CalendarPlus className="w-3.5 h-3.5" />
                        +7 dias
                      </button>
                      <button
                        type="button"
                        disabled={!canManage}
                        onClick={() => onReturnLoan(loan.id)}
                        className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#24473A] hover:bg-[#1B362C] disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-medium cursor-pointer"
                        title={
                          canManage
                            ? 'Registrar devolução deste livro'
                            : 'Somente o proprietário da estante ou o Administrador pode registrar devolução'
                        }
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Registrar devolução
                      </button>
                    </div>
                  );
                })()}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

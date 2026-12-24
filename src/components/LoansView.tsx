import React, { useMemo, useState } from 'react';
import {
  Clock,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  BookOpen,
  User,
  Search,
  ArrowUpRight,
  ArrowDownLeft,
} from 'lucide-react';
import { Book, LoanRecord } from '../types';

interface LoansViewProps {
  books: Book[];
  loans: LoanRecord[];
  onReturnBook: (loanId: string) => void;
}

export const LoansView: React.FC<LoansViewProps> = ({ books, loans, onReturnBook }) => {
  const [filter, setFilter] = useState<'active' | 'returned'>('active');
  const [directionFilter, setDirectionFilter] = useState<'all' | 'lent' | 'borrowed'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const today = new Date().toISOString().slice(0, 10);

  const getBook = (bookId: string) => books.find((b) => b.id === bookId);

  const activeLoans = loans.filter((l) => !l.returnDate);
  const returnedLoans = loans.filter((l) => Boolean(l.returnDate));

  const displayedLoans = useMemo(() => {
    const base = filter === 'active' ? activeLoans : returnedLoans;
    const q = searchQuery.trim().toLowerCase();

    return base.filter((loan) => {
      const dir = loan.direction || 'lent';
      if (directionFilter !== 'all' && dir !== directionFilter) return false;
      if (!q) return true;
      const book = getBook(loan.bookId);
      return (
        loan.borrowerName.toLowerCase().includes(q) ||
        (loan.borrowerContact && loan.borrowerContact.toLowerCase().includes(q)) ||
        (book && book.title.toLowerCase().includes(q))
      );
    });
  }, [filter, activeLoans, returnedLoans, directionFilter, searchQuery, books]);

  return (
    <div className="space-y-4">
      {/* Status Tabs */}
      <div className="flex gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs">
        <button
          type="button"
          onClick={() => setFilter('active')}
          className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition ${
            filter === 'active'
              ? 'bg-amber-100 text-amber-900'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Clock className="h-4 w-4" />
          Em andamento ({activeLoans.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter('returned')}
          className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition ${
            filter === 'returned'
              ? 'bg-emerald-100 text-emerald-900'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <CheckCircle2 className="h-4 w-4" />
          Devolvidos ({returnedLoans.length})
        </button>
      </div>

      {/* Search & Direction Filter */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por pessoa (quem emprestou/pegou) ou livro..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-4 pl-10 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
        </div>
        <div className="flex gap-1.5">
          {(['all', 'lent', 'borrowed'] as const).map((dir) => (
            <button
              key={dir}
              type="button"
              onClick={() => setDirectionFilter(dir)}
              className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                directionFilter === dir
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {dir === 'all'
                ? 'Todos'
                : dir === 'lent'
                ? 'Emprestei'
                : 'Peguei emprestado'}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      {displayedLoans.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <BookOpen className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-2 text-sm font-medium text-slate-600">
            {filter === 'active'
              ? 'Nenhum empréstimo em andamento encontrado.'
              : 'Nenhum registro de devolução encontrado.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {displayedLoans.map((loan) => {
            const book = getBook(loan.bookId);
            const isBorrowed = loan.direction === 'borrowed';
            const isOverdue = !loan.returnDate && loan.dueDate && loan.dueDate < today;

            return (
              <div
                key={loan.id}
                className={`flex flex-col justify-between rounded-2xl border bg-white p-4 shadow-xs ${
                  isOverdue ? 'border-red-200 bg-red-50/30' : 'border-slate-200'
                }`}
              >
                <div className="flex gap-3">
                  <div className="flex h-16 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100">
                    {book?.coverUrl ? (
                      <img
                        src={book.coverUrl}
                        alt={book.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <BookOpen className="h-5 w-5 text-slate-400" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="mb-1">
                      {isBorrowed ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                          <ArrowDownLeft className="h-3 w-3" />
                          Peguei emprestado
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                          <ArrowUpRight className="h-3 w-3" />
                          Emprestei
                        </span>
                      )}
                    </div>
                    <h4 className="truncate font-bold text-slate-900">
                      {book?.title || 'Livro removido'}
                    </h4>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-slate-700">
                      <User className="h-3.5 w-3.5 text-slate-400" />
                      {isBorrowed ? 'De: ' : 'Para: '}
                      {loan.borrowerName}
                      {loan.borrowerContact && (
                        <span className="text-slate-400">• {loan.borrowerContact}</span>
                      )}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-2 text-[11px] text-slate-500">
                      <span>Empréstimo: {loan.loanDate}</span>
                      {loan.dueDate && !loan.returnDate && (
                        <span className={isOverdue ? 'font-bold text-red-600' : ''}>
                          • Previsão: {loan.dueDate}
                        </span>
                      )}
                      {loan.returnDate && (
                        <span className="font-semibold text-emerald-700">
                          • Devolvido em: {loan.returnDate}
                        </span>
                      )}
                    </div>
                    {isOverdue && (
                      <div className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                        <AlertTriangle className="h-3 w-3" />
                        Devolução atrasada
                      </div>
                    )}
                    {loan.notes && (
                      <p className="mt-1.5 text-xs text-slate-500 italic">"{loan.notes}"</p>
                    )}
                  </div>
                </div>

                {!loan.returnDate && (
                  <button
                    type="button"
                    onClick={() => onReturnBook(loan.id)}
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Marcar como Devolvido
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

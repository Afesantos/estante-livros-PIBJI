import React from 'react';
import {
  X,
  MapPin,
  Edit3,
  Trash2,
  Handshake,
  RotateCcw,
  BookOpen,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { Book, LoanRecord } from '../types';

interface BookDetailModalProps {
  book: Book;
  activeLoan?: LoanRecord;
  onEdit: () => void;
  onDelete: () => void;
  onLend: () => void;
  onReturn: (loanId: string) => void;
  onClose: () => void;
}

export const BookDetailModal: React.FC<BookDetailModalProps> = ({
  book,
  activeLoan,
  onEdit,
  onDelete,
  onLend,
  onReturn,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/60 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <span className="text-xs font-bold tracking-wider text-slate-400 uppercase">
            Detalhes do Livro
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          <div className="flex gap-4">
            <div className="flex h-36 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100 shadow-xs">
              {book.coverUrl ? (
                <img
                  src={book.coverUrl}
                  alt={book.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <BookOpen className="h-8 w-8 text-slate-300" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="mb-1.5">
                {book.status === 'available' ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Disponível na estante
                  </span>
                ) : book.status === 'borrowed' ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-semibold text-indigo-800">
                    <Clock className="h-3.5 w-3.5" />
                    Peguei emprestado
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                    <Clock className="h-3.5 w-3.5" />
                    Emprestado
                  </span>
                )}
              </div>

              <h2 className="text-lg leading-snug font-bold text-slate-900">{book.title}</h2>
              <p className="mt-0.5 text-sm text-slate-600">
                {book.authors.length > 0 ? book.authors.join(', ') : 'Autor não informado'}
              </p>

              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                {book.isbn && <span>ISBN: {book.isbn}</span>}
                {book.publishedYear && <span>Ano: {book.publishedYear}</span>}
                {book.category && <span>• {book.category}</span>}
              </div>
            </div>
          </div>

          {/* Localização na Estante */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
            <div className="flex items-center gap-2 text-emerald-900">
              <MapPin className="h-4 w-4 shrink-0" />
              <span className="text-xs font-bold uppercase">Onde encontrar na estante</span>
            </div>
            <p className="mt-1 text-sm font-semibold text-emerald-950">
              {book.location.bookcase} • Prateleira {book.location.shelf} • Posição:{' '}
              {book.location.position}
            </p>
            {book.location.notes && (
              <p className="mt-1 text-xs text-emerald-800">{book.location.notes}</p>
            )}
          </div>

          {/* Empréstimo ativo */}
          {activeLoan && (
            <div
              className={`rounded-xl border p-3.5 ${
                activeLoan.direction === 'borrowed'
                  ? 'border-indigo-200 bg-indigo-50'
                  : 'border-amber-200 bg-amber-50'
              }`}
            >
              <p
                className={`text-xs font-bold uppercase ${
                  activeLoan.direction === 'borrowed' ? 'text-indigo-900' : 'text-amber-900'
                }`}
              >
                {activeLoan.direction === 'borrowed'
                  ? 'Peguei Emprestado'
                  : 'Empréstimo Atual'}
              </p>
              <p
                className={`mt-1 text-sm font-semibold ${
                  activeLoan.direction === 'borrowed' ? 'text-indigo-950' : 'text-amber-950'
                }`}
              >
                {activeLoan.direction === 'borrowed' ? 'De: ' : 'Com: '}
                {activeLoan.borrowerName}
              </p>
              <p
                className={`text-xs ${
                  activeLoan.direction === 'borrowed' ? 'text-indigo-800' : 'text-amber-800'
                }`}
              >
                Desde {activeLoan.loanDate}
                {activeLoan.dueDate ? ` • Devolução prevista: ${activeLoan.dueDate}` : ''}
              </p>
            </div>
          )}

          {/* Breve Resumo */}
          <div>
            <h3 className="mb-1 text-xs font-bold tracking-wide text-slate-500 uppercase">
              Breve Resumo
            </h3>
            <p className="text-sm leading-relaxed text-slate-700">
              {book.summary || 'Nenhum resumo cadastrado para este livro.'}
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3.5">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onEdit}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Editar
            </button>
            <button
              type="button"
              onClick={onDelete}
              className="flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Excluir
            </button>
          </div>

          {book.status === 'available' ? (
            <button
              type="button"
              onClick={onLend}
              className="flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
            >
              <Handshake className="h-4 w-4" />
              Emprestar
            </button>
          ) : (
            activeLoan && (
              <button
                type="button"
                onClick={() => onReturn(activeLoan.id)}
                className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <RotateCcw className="h-4 w-4" />
                Marcar Devolvido
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import {
  X,
  MapPin,
  ArrowUpRight,
  Pencil,
  Trash2,
  Tag,
  HandHeart,
  RotateCcw,
  Star,
  AlertCircle,
  Clock,
  CheckCircle2,
  BookOpen,
} from 'lucide-react';
import { Book, Bookshelf, LoanRecord, ReadStatus } from '../types';
import {
  formatDateBR,
  formatIsbn,
  getActiveLoan,
  getAuthorCutter,
  getLocationCode,
  getOverdueDays,
  getReadStatusMeta,
  getShelfDisplayName,
  isLoanOverdue,
} from '../utils/location';
import { BookCover } from './BookCover';
import { BarcodeDisplay } from './BarcodeDisplay';
import { QrCodeDisplay } from './QrCodeDisplay';

interface BookDetailDrawerProps {
  book: Book | null;
  onClose: () => void;
  shelves: Bookshelf[];
  loans: LoanRecord[];
  onEdit: (book: Book) => void;
  onDelete: (book: Book) => void;
  onChangeReadStatus: (bookId: string, status: ReadStatus) => void;
  onLocateOnShelf: (book: Book) => void;
  onOpenLend: (book: Book) => void;
  onReturnLoan: (loanId: string) => void;
  onGenerateLabel: (bookId: string) => void;
}

export const BookDetailDrawer: React.FC<BookDetailDrawerProps> = ({
  book,
  onClose,
  shelves,
  loans,
  onEdit,
  onDelete,
  onChangeReadStatus,
  onLocateOnShelf,
  onOpenLend,
  onReturnLoan,
  onGenerateLabel,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!book) return null;

  const activeLoan = getActiveLoan(book.id, loans);
  const overdue = activeLoan ? isLoanOverdue(activeLoan) : false;
  const overdueDays = activeLoan ? getOverdueDays(activeLoan) : 0;
  const bookLoans = loans
    .filter((l) => l.bookId === book.id)
    .sort((a, b) => b.loanDate.localeCompare(a.loanDate));
  const locCode = getLocationCode(book, shelves);
  const shelf = shelves.find((s) => s.id === book.shelfId);
  const statusMeta = getReadStatusMeta(book.readStatus);
  const qrPayload = JSON.stringify({
    app: 'ExLibris',
    loc: locCode,
    isbn: book.isbn,
    title: book.title,
  });

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#1D221F]/45 backdrop-blur-[1px] no-print">
      <div className="flex-1" onClick={onClose} />
      <aside className="relative w-full max-w-md bg-[#FFFDF9] border-l border-[#E2D9C9] shadow-2xl h-full flex flex-col overflow-hidden">
        {/* Top bar */}
        <div className="px-5 py-3.5 border-b border-[#E2D9C9] bg-[#FBF7F0] flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-mono font-semibold text-[#24473A]">
            <MapPin className="w-3.5 h-3.5" />
            <span>{locCode}</span>
            <span className="text-[#B9AC96]">·</span>
            <span className="text-[#767E78]">{getAuthorCutter(book.author)}</span>
          </div>
          <button
            onClick={() => {
              setConfirmDelete(false);
              onClose();
            }}
            className="p-1.5 rounded-lg hover:bg-[#EFE9DE] text-[#4B534E] cursor-pointer"
            aria-label="Fechar detalhes"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scroll content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 sm:space-y-6">
          {/* Header with Cover + Title */}
          <div className="flex gap-3.5 sm:gap-5">
            <div className="w-20 sm:w-28 shrink-0">
              <BookCover book={book} />
            </div>
            <div className="flex-1 min-w-0 flex flex-col justify-between">
              <div>
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${statusMeta.bg} ${statusMeta.text}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
                  {statusMeta.label}
                </span>
                <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#1D221F] leading-tight mt-2 break-words">
                  {book.title}
                </h2>
                <p className="text-sm text-[#4B534E] font-medium mt-1 break-words">{book.author}</p>
              </div>
              <div className="pt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#767E78]">
                {book.year && <span>{book.year}</span>}
                {book.pages && <span>• {book.pages} págs.</span>}
                <span>• {book.genre}</span>
              </div>
              {book.rating ? (
                <div className="flex items-center gap-0.5 pt-2">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`w-3.5 h-3.5 ${
                        s <= (book.rating || 0) ? 'fill-[#C48A3A] text-[#C48A3A]' : 'text-[#E2D9C9]'
                      }`}
                    />
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          {/* Quick Reading Status Switch */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#767E78]">
              Status de leitura
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { v: 'lido', label: 'Lido' },
                  { v: 'lendo', label: 'Lendo' },
                  { v: 'nao_lido', label: 'Não lido' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.v}
                  type="button"
                  onClick={() => onChangeReadStatus(book.id, opt.v)}
                  className={`py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    book.readStatus === opt.v
                      ? 'bg-[#24473A] text-white border-[#24473A]'
                      : 'bg-white text-[#4B534E] border-[#E2D9C9] hover:bg-[#F6F2EA]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Physical Location Card */}
          <div className="rounded-xl border border-[#D8CEBC] bg-[#FBF7F0] p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#767E78] flex items-center gap-1">
                <MapPin className="w-3 h-3 text-[#B85C38]" />
                Localização física
              </div>
              <div className="font-mono text-base font-semibold text-[#1D221F]">{locCode}</div>
              <div className="text-xs text-[#4B534E] break-words">
                {getShelfDisplayName(book.shelfId, shelves)}
                {shelf?.shelfLabels?.[book.shelfLevel] ? ` · ${shelf.shelfLabels[book.shelfLevel]}` : ''}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onLocateOnShelf(book);
                onClose();
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#24473A] hover:bg-[#1B362C] text-white text-xs font-medium shrink-0 cursor-pointer"
            >
              Ver estante
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Active Loan Status */}
          {activeLoan ? (
            <div
              className={`rounded-xl border p-4 space-y-3 ${
                overdue
                  ? 'bg-[#FBE9E7] border-[#E4B4AD]'
                  : 'bg-[#F7EFE0] border-[#E6CE9E]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                    overdue ? 'text-[#9A2E26]' : 'text-[#875813]'
                  }`}
                >
                  {overdue ? <AlertCircle className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                  {overdue ? `Empréstimo atrasado (${overdueDays} dia${overdueDays > 1 ? 's' : ''})` : 'Livro emprestado'}
                </span>
              </div>
              <div className="text-sm text-[#1D221F]">
                <p>
                  Com <strong className="font-semibold">{activeLoan.borrowerName}</strong>
                  {activeLoan.borrowerContact ? ` (${activeLoan.borrowerContact})` : ''}
                </p>
                <p className="text-xs text-[#4B534E] mt-1">
                  Emprestado em {formatDateBR(activeLoan.loanDate)} · Devolução prevista:{' '}
                  <strong>{formatDateBR(activeLoan.dueDate)}</strong>
                </p>
                {activeLoan.notes && (
                  <p className="text-xs italic text-[#4B534E] mt-1">“{activeLoan.notes}”</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => onReturnLoan(activeLoan.id)}
                className="w-full inline-flex items-center justify-center gap-2 py-2 rounded-lg bg-[#24473A] hover:bg-[#1B362C] text-white text-xs font-medium cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Registrar devolução agora
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onOpenLend(book)}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-[#B85C38]/40 bg-[#B85C38]/8 hover:bg-[#B85C38]/15 text-[#97482A] text-sm font-medium transition-colors cursor-pointer"
            >
              <HandHeart className="w-4 h-4" />
              Registrar empréstimo deste livro
            </button>
          )}

          {/* Synopsis & Notes */}
          {(book.synopsis || book.notes) && (
            <div className="space-y-3">
              {book.synopsis && (
                <div>
                  <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#767E78] mb-1">
                    Sinopse
                  </h4>
                  <p className="text-sm text-[#4B534E] leading-relaxed">{book.synopsis}</p>
                </div>
              )}
              {book.notes && (
                <div className="p-3 rounded-lg bg-[#F6F2EA] border border-[#E2D9C9]">
                  <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#767E78] mb-1">
                    Anotações pessoais
                  </h4>
                  <p className="text-xs text-[#1D221F] leading-relaxed">{book.notes}</p>
                </div>
              )}
            </div>
          )}

          {/* Technical details */}
          <div className="grid grid-cols-2 gap-3 text-xs border-t border-[#E2D9C9] pt-4">
            <div>
              <span className="text-[#767E78] block">ISBN / Código</span>
              <span className="font-mono font-medium text-[#1D221F]">{formatIsbn(book.isbn)}</span>
            </div>
            <div>
              <span className="text-[#767E78] block">Editora</span>
              <span className="font-medium text-[#1D221F]">{book.publisher || '—'}</span>
            </div>
            <div>
              <span className="text-[#767E78] block">Idioma</span>
              <span className="font-medium text-[#1D221F]">{book.language || 'Português'}</span>
            </div>
            <div>
              <span className="text-[#767E78] block">Cadastrado em</span>
              <span className="font-medium text-[#1D221F]">{formatDateBR(book.createdAt)}</span>
            </div>
          </div>

          {/* Generated Barcode & QR Code */}
          <div className="rounded-xl border border-[#E2D9C9] bg-white p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#767E78] flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" />
                Etiqueta & Código de Barras
              </span>
              <button
                type="button"
                onClick={() => {
                  onGenerateLabel(book.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#B85C38] hover:underline cursor-pointer"
              >
                <Tag className="w-3 h-3" />
                Imprimir etiqueta
              </button>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
              <div className="max-w-full overflow-x-auto">
                <BarcodeDisplay value={book.isbn} height={44} width={1.35} fontSize={10} />
              </div>
              <div className="shrink-0 border border-[#E2D9C9] p-1 rounded-md">
                <QrCodeDisplay value={qrPayload} size={62} />
              </div>
            </div>
          </div>

          {/* Loan History */}
          {bookLoans.length > 0 && (
            <div className="space-y-2 border-t border-[#E2D9C9] pt-4">
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#767E78]">
                Histórico de empréstimos ({bookLoans.length})
              </h4>
              <div className="space-y-2">
                {bookLoans.map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center justify-between gap-2 text-xs p-2.5 rounded-lg bg-[#F6F2EA] border border-[#E2D9C9]"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[#1D221F] truncate">{l.borrowerName}</p>
                      <p className="text-[11px] text-[#767E78]">
                        {formatDateBR(l.loanDate)} →{' '}
                        {l.returnedAt ? `Devolvido ${formatDateBR(l.returnedAt)}` : `Prev. ${formatDateBR(l.dueDate)}`}
                      </p>
                    </div>
                    {l.returnedAt ? (
                      <CheckCircle2 className="w-4 h-4 text-[#24473A] shrink-0" />
                    ) : (
                      <Clock className={`w-4 h-4 shrink-0 ${isLoanOverdue(l) ? 'text-[#B4372F]' : 'text-[#C48A3A]'}`} />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="px-5 py-3.5 border-t border-[#E2D9C9] bg-[#FBF7F0] flex items-center justify-between gap-2">
          {confirmDelete ? (
            <div className="flex items-center gap-2 w-full justify-between">
              <span className="text-xs font-medium text-[#9A2E26]">Excluir este livro?</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-[#4B534E] hover:bg-[#EFE9DE] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDelete(book);
                    setConfirmDelete(false);
                    onClose();
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#B4372F] hover:bg-[#932B24] text-white cursor-pointer"
                >
                  Confirmar
                </button>
              </div>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-[#9A2E26] hover:bg-[#FBE9E7] transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Excluir
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(book);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1D221F] hover:bg-[#313834] text-white text-xs font-medium transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                Editar livro
              </button>
            </>
          )}
        </div>
      </aside>
    </div>
  );
};

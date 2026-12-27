import React, { useEffect, useState } from 'react';
import { X, HandHeart, Calendar } from 'lucide-react';
import { Book } from '../types';
import { addDaysISO, getTodayISO } from '../utils/location';
import { BookCover } from './BookCover';

interface LendModalProps {
  open: boolean;
  onClose: () => void;
  book: Book | null;
  availableBooks?: Book[];
  onConfirmLend: (payload: {
    bookId: string;
    borrowerName: string;
    borrowerContact?: string;
    loanDate: string;
    dueDate: string;
    notes?: string;
  }) => void;
}

export const LendModal: React.FC<LendModalProps> = ({
  open,
  onClose,
  book,
  availableBooks = [],
  onConfirmLend,
}) => {
  const today = getTodayISO();
  const [selectedBookId, setSelectedBookId] = useState('');
  const [borrowerName, setBorrowerName] = useState('');
  const [borrowerContact, setBorrowerContact] = useState('');
  const [loanDate, setLoanDate] = useState(today);
  const [dueDate, setDueDate] = useState(addDaysISO(today, 15));
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!open) return;
    setSelectedBookId(book?.id || availableBooks[0]?.id || '');
    setBorrowerName('');
    setBorrowerContact('');
    const t = getTodayISO();
    setLoanDate(t);
    setDueDate(addDaysISO(t, 15));
    setNotes('');
  }, [open, book]);

  if (!open) return null;

  const currentBook = book || availableBooks.find((b) => b.id === selectedBookId) || null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentBook || !borrowerName.trim()) return;
    onConfirmLend({
      bookId: currentBook.id,
      borrowerName: borrowerName.trim(),
      borrowerContact: borrowerContact.trim() || undefined,
      loanDate,
      dueDate,
      notes: notes.trim() || undefined,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1D221F]/55 backdrop-blur-[2px] p-2.5 sm:p-4 no-print">
      <form
        onSubmit={handleSubmit}
        className="bg-[#FFFDF9] border border-[#E2D9C9] rounded-2xl shadow-2xl w-full max-w-md max-h-[92vh] flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 border-b border-[#E2D9C9] bg-[#FBF7F0] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#B85C38]/15 text-[#B85C38] flex items-center justify-center">
              <HandHeart className="w-4 h-4" />
            </div>
            <h2 className="font-display text-lg font-semibold text-[#1D221F]">
              Registrar Empréstimo
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#EFE9DE] text-[#4B534E] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
          {!book && (
            <div>
              <label className="block text-xs font-medium text-[#4B534E] mb-1">
                Selecione o livro <span className="text-[#B85C38]">*</span>
              </label>
              <select
                required
                value={selectedBookId}
                onChange={(e) => setSelectedBookId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#D8CEBC] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/30"
              >
                {availableBooks.length === 0 && <option value="">Nenhum livro disponível</option>}
                {availableBooks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title} — {b.author}
                  </option>
                ))}
              </select>
            </div>
          )}

          {currentBook && (
            <div className="flex items-center gap-3 p-3 rounded-xl bg-[#F6F2EA] border border-[#E2D9C9]">
              <BookCover book={currentBook} size="sm" />
              <div className="min-w-0">
                <p className="font-display font-semibold text-sm text-[#1D221F] truncate">
                  {currentBook.title}
                </p>
                <p className="text-xs text-[#767E78] truncate">{currentBook.author}</p>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#4B534E] mb-1">
              Emprestado para <span className="text-[#B85C38]">*</span>
            </label>
            <input
              type="text"
              required
              autoFocus
              value={borrowerName}
              onChange={(e) => setBorrowerName(e.target.value)}
              placeholder="Nome completo da pessoa"
              className="w-full px-3 py-2 rounded-lg border border-[#D8CEBC] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/30"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4B534E] mb-1">
              Contato (WhatsApp, telefone ou e-mail)
            </label>
            <input
              type="text"
              value={borrowerContact}
              onChange={(e) => setBorrowerContact(e.target.value)}
              placeholder="Ex: (11) 99999-0000"
              className="w-full px-3 py-2 rounded-lg border border-[#D8CEBC] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/30"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#4B534E] mb-1">Data do empréstimo</label>
              <input
                type="date"
                required
                value={loanDate}
                onChange={(e) => setLoanDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#D8CEBC] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/30"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4B534E] mb-1">Previsão de devolução</label>
              <input
                type="date"
                required
                min={loanDate}
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#D8CEBC] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/30"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#767E78]">
            <Calendar className="w-3.5 h-3.5" />
            <span>Prazo rápido:</span>
            {[7, 15, 30, 60].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDueDate(addDaysISO(loanDate, d))}
                className="px-2 py-0.5 rounded-full bg-[#EFE9DE] hover:bg-[#E2D9C9] text-[#4B534E] font-medium cursor-pointer"
              >
                +{d}d
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4B534E] mb-1">Observações</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Combinamos devolver no próximo domingo..."
              className="w-full px-3 py-2 rounded-lg border border-[#D8CEBC] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/30"
            />
          </div>
        </div>

        <div className="px-4 sm:px-6 py-3 sm:py-4 border-t border-[#E2D9C9] bg-[#FBF7F0] flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-medium text-[#4B534E] hover:bg-[#EFE9DE] cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={!currentBook}
            className="px-4 py-2 rounded-xl bg-[#B85C38] hover:bg-[#97482A] disabled:opacity-50 text-white text-sm font-medium cursor-pointer"
          >
            Confirmar empréstimo
          </button>
        </div>
      </form>
    </div>
  );
};

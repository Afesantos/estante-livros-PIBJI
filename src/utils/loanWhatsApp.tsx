import React from 'react';

export interface LoanWhatsAppInput {
  borrowerName: string;
  borrowerPhone?: string;
  bookTitle: string;
  dueDate?: string;
  ownerName?: string;
}

export const buildLoanWhatsAppUrl = ({
  borrowerName,
  borrowerPhone,
  bookTitle,
  dueDate,
  ownerName,
}: LoanWhatsAppInput): string | null => {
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

export const LoanWhatsAppButton: React.FC<{
  borrowerName: string;
  borrowerPhone?: string;
  bookTitle: string;
  dueDate?: string;
  ownerName?: string;
  onMissingPhone?: () => void;
}> = ({ borrowerName, borrowerPhone, bookTitle, dueDate, ownerName, onMissingPhone }) => {
  const url = buildLoanWhatsAppUrl({ borrowerName, borrowerPhone, bookTitle, dueDate, ownerName });

  const handleClick = () => {
    if (!url) {
      onMissingPhone?.();
      return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className="inline-flex items-center gap-1.5 rounded-xl bg-[#24473A] hover:bg-[#1B352B] text-white px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors"
    >
      WhatsApp
    </button>
  );
};

import React from 'react';
import { User } from 'lucide-react';
import { Book } from '../types';
import { getBookOwner } from '../utils/bookOwner';

interface BookOwnerBadgeProps {
  book: Book;
  /** Exibe o proprietário sempre ou apenas quando a estante estiver compartilhada */
  isShelfShared?: boolean;
  className?: string;
}

export const BookOwnerBadge: React.FC<BookOwnerBadgeProps> = ({
  book,
  isShelfShared = true,
  className = '',
}) => {
  if (!isShelfShared) return null;
  const owner = getBookOwner(book);
  if (!owner?.ownerName) return null;

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F6F2EA] border border-[#E2D9C9] text-[11px] font-medium text-[#4B534E] ${className}`}
      title={`Proprietário: ${owner.ownerName}`}
    >
      <User className="w-3 h-3 text-[#24473A] shrink-0" />
      <span className="truncate">Proprietário: {owner.ownerName}</span>
    </span>
  );
};

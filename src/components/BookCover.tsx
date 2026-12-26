import React, { useEffect, useState } from 'react';
import { Book } from '../types';

interface BookCoverProps {
  book: Pick<Book, 'title' | 'author' | 'spineColor' | 'coverUrl' | 'genre' | 'year'>;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const BookCover: React.FC<BookCoverProps> = ({ book, size = 'md', className = '' }) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [book.coverUrl]);

  const dims =
    size === 'sm'
      ? 'w-12 h-[72px]'
      : size === 'lg'
        ? 'w-40 h-60'
        : 'w-full aspect-[2/3]';

  if (book.coverUrl && !imgError) {
    return (
      <div className={`relative overflow-hidden rounded-r-md rounded-l-[2px] book-cover-shadow bg-[#EFE9DE] ${dims} ${className}`}>
        <img
          src={book.coverUrl}
          alt={`Capa de ${book.title}`}
          className="w-full h-full object-cover"
          onError={() => setImgError(true)}
          loading="lazy"
        />
        <div className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-gradient-to-r from-black/30 to-transparent" />
      </div>
    );
  }

  const isSmall = size === 'sm';

  return (
    <div
      className={`relative overflow-hidden rounded-r-md rounded-l-[2px] book-cover-shadow flex flex-col justify-between text-[#FAF6EE] select-none ${dims} ${className}`}
      style={{
        backgroundColor: book.spineColor || '#24473A',
        backgroundImage:
          'linear-gradient(135deg, rgba(255,255,255,0.12) 0%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.22) 100%)',
      }}
    >
      {/* Binding crease */}
      <div className="pointer-events-none absolute inset-y-0 left-0 w-2 bg-gradient-to-r from-black/35 via-white/10 to-transparent" />

      {/* Subtle gold/cream editorial frame */}
      {!isSmall && (
        <div className="pointer-events-none absolute inset-2.5 border border-[#F5EBD6]/25 rounded-[1px]" />
      )}

      {isSmall ? (
        <div className="relative z-10 p-1.5 h-full flex flex-col justify-center items-center text-center pl-2.5">
          <span className="font-display text-[8px] font-semibold leading-tight line-clamp-3 opacity-95">
            {book.title}
          </span>
        </div>
      ) : (
        <div className="relative z-10 h-full flex flex-col justify-between p-4 pl-5">
          <div className="flex items-center justify-between gap-2 text-[9px] uppercase tracking-[0.14em] text-[#F5EBD6]/75 font-medium">
            <span className="truncate">{book.genre || 'Acervo'}</span>
            {book.year && <span className="font-mono shrink-0">{book.year}</span>}
          </div>

          <div className="my-auto py-2">
            <div className="w-6 h-px bg-[#F5EBD6]/45 mb-2.5" />
            <h4
              className={`font-display font-semibold leading-[1.15] tracking-tight text-[#FFFBF2] line-clamp-4 ${
                size === 'lg' ? 'text-lg' : 'text-[15px]'
              }`}
            >
              {book.title}
            </h4>
          </div>

          <div className="text-[11px] text-[#F5EBD6]/85 font-medium leading-snug line-clamp-2 border-t border-[#F5EBD6]/20 pt-2">
            {book.author?.trim() ? book.author : 'Autor não informado'}
          </div>
        </div>
      )}
    </div>
  );
};

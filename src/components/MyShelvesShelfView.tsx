import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Library,
  Plus,
} from 'lucide-react';
import { Book, Bookshelf, LoanRecord } from '../types';

export interface MyShelvesShelfViewProps {
  shelves: Bookshelf[];
  books: Book[];
  loans?: LoanRecord[];
  mode?: 'mine' | 'shared';
  sharedShelfIds?: string[];
  currentUserId?: string;
  shelfOwners?: Record<string, string>;
  onSelectBook: (book: Book) => void;
  onAddBook: (shelfId?: string) => void;
  onBack?: () => void;
  onCreateShelf?: () => void;
}

export const MyShelvesShelfView: React.FC<MyShelvesShelfViewProps> = ({
  shelves,
  books,
  mode = 'mine',
  sharedShelfIds = [],
  currentUserId,
  shelfOwners = {},
  onSelectBook,
  onAddBook,
  onBack,
  onCreateShelf,
}) => {
  const [expandedShelfIds, setExpandedShelfIds] = useState<Record<string, boolean>>({});

  const sharedSet = useMemo(() => new Set(sharedShelfIds), [sharedShelfIds]);

  const filteredShelves = useMemo(() => {
    if (mode === 'shared') {
      return shelves.filter((s) => {
        const ownerId =
          shelfOwners[s.id] ||
          (s as Bookshelf & { ownerId?: string }).ownerId ||
          '';
        const flaggedShared = Boolean((s as Bookshelf & { isShared?: boolean }).isShared);
        return (
          sharedSet.has(s.id) ||
          flaggedShared ||
          (currentUserId && ownerId && ownerId !== currentUserId)
        );
      });
    }
    if (!currentUserId) return shelves;
    return shelves.filter((s) => {
      const ownerId =
        shelfOwners[s.id] ||
        (s as Bookshelf & { ownerId?: string }).ownerId ||
        '';
      return !ownerId || ownerId === currentUserId;
    });
  }, [shelves, shelfOwners, currentUserId, mode, sharedSet]);

  const booksByShelf = useMemo(() => {
    const map = new Map<string, Book[]>();
    for (const shelf of filteredShelves) {
      map.set(shelf.id, []);
    }
    for (const book of books) {
      const list = map.get(book.shelfId);
      if (list) list.push(book);
    }
    return map;
  }, [filteredShelves, books]);

  const toggleShelf = (shelfId: string) => {
    setExpandedShelfIds((prev) => ({
      ...prev,
      [shelfId]: !prev[shelfId],
    }));
  };

  if (filteredShelves.length === 0) {
    return (
      <div className="w-full max-w-full rounded-2xl border border-[#E5DDD0] bg-[#FAF6F0] p-8 text-center">
        <Library className="mx-auto mb-3 h-10 w-10 text-[#9B8F80]" />
        <h3 className="text-base font-semibold text-[#1D221F]">
          {mode === 'shared'
            ? 'Nenhuma estante compartilhada disponível'
            : 'Você ainda não possui estantes cadastradas'}
        </h3>
        <p className="mt-1 text-sm text-[#6B6257]">
          {mode === 'shared'
            ? 'Quando houver estantes compartilhadas com você, elas aparecerão aqui.'
            : 'Cadastre sua primeira estante para visualizar e organizar seus livros aqui.'}
        </p>
        {mode !== 'shared' && (onCreateShelf || onBack) && (
          <button
            type="button"
            onClick={onCreateShelf ?? onBack}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#24473A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1C382E] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Cadastrar Estante
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="w-full max-w-full overflow-x-clip rounded-3xl border border-[#E8DFD1] bg-[#FCF8F2] p-4 shadow-sm sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-2.5 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#1D221F] hover:bg-[#EFE6D8] cursor-pointer"
              aria-label="Voltar"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <h2 className="truncate text-lg font-semibold text-[#1D221F]">
            {mode === 'shared' ? 'Estantes Compartilhadas' : 'Minhas Estantes'}
          </h2>
        </div>
        {mode !== 'shared' && onCreateShelf && (
          <button
            type="button"
            onClick={onCreateShelf}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#24473A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1C382E] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Cadastrar Estante
          </button>
        )}
      </div>

      <ul className="space-y-2.5">
        {filteredShelves.map((shelf) => {
          const shelfBooks = booksByShelf.get(shelf.id) || [];
          const isExpanded = Boolean(expandedShelfIds[shelf.id]);

          return (
            <li
              key={shelf.id}
              className="overflow-hidden rounded-2xl border border-[#E5DDD0] bg-white"
            >
              <button
                type="button"
                onClick={() => toggleShelf(shelf.id)}
                aria-expanded={isExpanded}
                className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#FAF6F0] cursor-pointer min-w-0"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  {isExpanded ? (
                    <ChevronDown className="h-4 w-4 shrink-0 text-[#24473A]" />
                  ) : (
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#6B6257]" />
                  )}
                  <span className="truncate text-sm font-semibold text-[#1D221F]">
                    {shelf.name}
                  </span>
                </span>
                <span className="shrink-0 rounded-full bg-[#EFE7DA] px-2.5 py-0.5 text-xs font-semibold text-[#24473A]">
                  {shelfBooks.length} {shelfBooks.length === 1 ? 'livro' : 'livros'}
                </span>
              </button>

              {isExpanded && (
                <div className="border-t border-[#EFE7DA] bg-[#FCF8F2]/60 px-4 py-3">
                  {shelfBooks.length === 0 ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 py-1 text-xs text-[#6B6257]">
                      <span>Nenhum livro cadastrado nesta estante.</span>
                      {mode !== 'shared' && (
                        <button
                          type="button"
                          onClick={() => onAddBook(shelf.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#C05A2C] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#A64B22] cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Adicionar Livro
                        </button>
                      )}
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#ECE4D6]">
                      {shelfBooks.map((book) => (
                        <li key={book.id}>
                          <button
                            type="button"
                            onClick={() => onSelectBook(book)}
                            className="flex w-full items-center justify-between gap-3 py-2 text-left hover:text-[#24473A] cursor-pointer min-w-0"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <BookOpen className="h-4 w-4 shrink-0 text-[#6B6257]" />
                              <span className="truncate text-sm text-[#1D221F]">
                                {book.title}
                              </span>
                            </span>
                            {book.author && (
                              <span className="shrink-0 max-w-[40%] truncate text-xs text-[#6B6257]">
                                {book.author}
                              </span>
                            )}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
};

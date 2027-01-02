import React, { useMemo, useState } from 'react';
import {
  LayoutGrid,
  List,
  Plus,
  Pencil,
  Trash2,
  BookOpen,
  ArrowLeft,
} from 'lucide-react';
import { Book, Bookshelf, LoanRecord } from '../types';
import { getActiveLoan } from '../utils/location';

export interface MyShelvesShelfViewProps {
  mode: 'mine' | 'shared';
  sharedShelfIds: string[];
  shelves: Bookshelf[];
  books: Book[];
  loans: LoanRecord[];
  currentUserId?: string;
  shelfOwners?: Record<string, string>;
  onSelectBook: (book: Book) => void;
  onAddBook: (shelfId: string) => void;
  onBack: () => void;
  onCreateShelf: () => void;
  onEditShelf: (shelf: Bookshelf) => void;
  onDeleteShelf: (shelf: Bookshelf) => void;
}

const READ_STATUS_LABEL: Record<string, string> = {
  lido: 'Lido',
  lendo: 'Lendo',
  nao_lido: 'Não lido',
};

const ShelfHeroIllustration: React.FC = () => (
  <svg
    viewBox="0 0 240 96"
    className="w-48 h-20 mx-auto object-contain"
    role="img"
    aria-label="Pessoa lendo ao lado de uma estante"
  >
    <ellipse cx="128" cy="54" rx="76" ry="34" fill="#EFE4D6" />
    <rect x="64" y="16" width="54" height="62" rx="6" fill="#C9A882" />
    <rect x="70" y="22" width="42" height="14" rx="2" fill="#8C6239" />
    <rect x="70" y="42" width="42" height="14" rx="2" fill="#6F8C7A" />
    <rect x="70" y="60" width="42" height="12" rx="2" fill="#B85C38" />
    <rect x="44" y="46" width="12" height="32" rx="4" fill="#5D8A68" />
    <circle cx="50" cy="40" r="9" fill="#6FA37A" />
    <circle cx="144" cy="36" r="8" fill="#3B4954" />
    <path d="M132 78c2-18 8-30 14-34 8 3 14 12 16 24l18 6v4h-48z" fill="#3E6385" />
    <rect x="148" y="46" width="22" height="14" rx="2" fill="#FFFDF9" stroke="#B85C38" strokeWidth="1.5" />
    <rect x="174" y="64" width="24" height="14" rx="3" fill="#B85C38" />
  </svg>
);

export const MyShelvesShelfView: React.FC<MyShelvesShelfViewProps> = ({
  mode,
  sharedShelfIds,
  shelves,
  books,
  loans,
  currentUserId,
  shelfOwners = {},
  onSelectBook,
  onAddBook,
  onBack,
  onCreateShelf,
  onEditShelf,
  onDeleteShelf,
}) => {
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [selectedShelfId, setSelectedShelfId] = useState<string | null>(null);

  const filteredShelves = useMemo(() => {
    if (mode === 'shared') {
      const sharedSet = new Set(sharedShelfIds);
      const shared = shelves.filter((s) => sharedSet.has(s.id));
      return shared.length > 0 ? shared : shelves;
    }
    if (!currentUserId) return shelves;
    const owned = shelves.filter((s) => {
      const ownerId =
        shelfOwners[s.id] || (s as Bookshelf & { ownerId?: string }).ownerId || '';
      return !ownerId || ownerId === currentUserId;
    });
    return owned.length > 0 ? owned : shelves;
  }, [mode, sharedShelfIds, shelves, currentUserId, shelfOwners]);

  const activeShelf = useMemo(() => {
    if (filteredShelves.length === 0) return null;
    if (selectedShelfId) {
      const found = filteredShelves.find((s) => s.id === selectedShelfId);
      if (found) return found;
    }
    return filteredShelves[0];
  }, [filteredShelves, selectedShelfId]);

  const shelfBooks = useMemo(() => {
    if (!activeShelf) return books;
    const matches = books.filter((b) => b.shelfId === activeShelf.id);
    return matches.length > 0 ? matches : books;
  }, [activeShelf, books]);

  return (
    <div className="space-y-4">
      {/* Banner editorial superior (conforme referência) */}
      <section className="rounded-2xl border border-[#E7DDD0] bg-[#F6EFE6] dark:border-[#2E3832] dark:bg-[#1C211E] px-4 py-5 text-center space-y-2">
        <ShelfHeroIllustration />
        <h2 className="font-display text-lg sm:text-xl font-semibold text-[#1D221F] dark:text-[#F2EDE4]">
          Organize suas estantes
        </h2>
        <p className="text-xs sm:text-sm text-[#6B6257] dark:text-[#B5BEB8]">
          Crie categorias personalizadas para suas leituras.
        </p>
        <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={onCreateShelf}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#24473A] hover:bg-[#1C382E] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Nova estante
          </button>
          {activeShelf && mode === 'mine' && (
            <>
              <button
                type="button"
                onClick={() => onAddBook(activeShelf.id)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8CEBC] dark:border-[#343F38] bg-white dark:bg-[#252B28] px-3 py-1.5 text-xs font-semibold text-[#1D221F] dark:text-[#F2EDE4] hover:bg-[#EFE9DE] dark:hover:bg-[#2E3631] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 text-[#B85C38]" />
                Adicionar livro
              </button>
              <button
                type="button"
                onClick={() => onEditShelf(activeShelf)}
                className="inline-flex items-center gap-1 rounded-xl border border-[#D8CEBC] dark:border-[#343F38] bg-white dark:bg-[#252B28] px-2.5 py-1.5 text-xs font-medium text-[#4B534E] dark:text-[#C7CFC9] hover:bg-[#EFE9DE] cursor-pointer"
                title="Editar estante"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDeleteShelf(activeShelf)}
                className="inline-flex items-center gap-1 rounded-xl border border-[#E5B8B4] bg-[#FDF5F4] dark:bg-[#2A1B1A] px-2.5 py-1.5 text-xs font-medium text-[#9A2E26] dark:text-[#F2A29B] hover:bg-[#F5DCDA] cursor-pointer"
                title="Excluir estante"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 rounded-xl border border-[#D8CEBC] dark:border-[#343F38] bg-white dark:bg-[#252B28] px-3 py-1.5 text-xs font-medium text-[#4B534E] dark:text-[#C7CFC9] hover:bg-[#EFE9DE] cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Catálogo
          </button>
        </div>
      </section>

      {/* Seletor de estantes quando houver mais de uma */}
      {filteredShelves.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {filteredShelves.map((shelf) => {
            const isSelected = activeShelf?.id === shelf.id;
            return (
              <button
                key={shelf.id}
                type="button"
                onClick={() => setSelectedShelfId(shelf.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#B85C38] text-white'
                    : 'bg-white dark:bg-[#1C211E] border border-[#E2D9C9] dark:border-[#2E3832] text-[#4B534E] dark:text-[#C7CFC9] hover:bg-[#F6F2EA]'
                }`}
              >
                {shelf.name}
              </button>
            );
          })}
        </div>
      )}

      {/* Cabeçalho da estante ativa + seletor Grade / Lista */}
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-display text-base sm:text-lg font-semibold text-[#1D221F] dark:text-[#F2EDE4]">
          {activeShelf ? activeShelf.name : 'Estante Principal'}{' '}
          <span className="font-normal text-sm text-[#6B6257] dark:text-[#9AA49E]">
            ({shelfBooks.length} {shelfBooks.length === 1 ? 'livro' : 'livros'})
          </span>
        </h3>

        <div className="inline-flex rounded-xl border border-[#DFD5C6] dark:border-[#2E3832] bg-white dark:bg-[#1C211E] p-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`p-2 rounded-lg transition-colors cursor-pointer ${
              viewMode === 'grid'
                ? 'bg-[#F3E7DA] text-[#B85C38] dark:bg-[#2B332E] dark:text-[#E59B7B]'
                : 'text-[#6B6257] dark:text-[#9AA49E] hover:text-[#1D221F]'
            }`}
            aria-label="Visualização em grade"
            title="Grade"
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`p-2 rounded-lg transition-colors cursor-pointer ${
              viewMode === 'list'
                ? 'bg-[#F3E7DA] text-[#B85C38] dark:bg-[#2B332E] dark:text-[#E59B7B]'
                : 'text-[#6B6257] dark:text-[#9AA49E] hover:text-[#1D221F]'
            }`}
            aria-label="Visualização em lista"
            title="Lista"
          >
            <List className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Lista ou grade de livros */}
      {shelfBooks.length === 0 ? (
        <div className="rounded-2xl border border-[#E5DDD0] dark:border-[#2E3832] bg-white dark:bg-[#1C211E] p-8 text-center space-y-2">
          <BookOpen className="h-8 w-8 mx-auto text-[#767E78]" />
          <p className="text-sm font-medium text-[#1D221F] dark:text-[#F2EDE4]">
            Nenhum livro nesta estante ainda.
          </p>
          <p className="text-xs text-[#6B6257] dark:text-[#9AA49E]">
            Use o botão &ldquo;Adicionar livro&rdquo; para catalogar exemplares.
          </p>
        </div>
      ) : viewMode === 'list' ? (
        <div className="space-y-3">
          {shelfBooks.map((book) => {
            const activeLoan = getActiveLoan(book.id, loans);
            const statusText = activeLoan
              ? 'Emprestado'
              : READ_STATUS_LABEL[book.readStatus || 'nao_lido'] || 'Não lido';
            return (
              <button
                key={book.id}
                type="button"
                onClick={() => onSelectBook(book)}
                className="w-full flex items-center gap-4 rounded-2xl border border-[#E5DDD0] dark:border-[#2E3832] bg-white dark:bg-[#1C211E] p-3.5 text-left hover:border-[#C8B9A6] dark:hover:border-[#46554C] transition-colors cursor-pointer"
              >
                {book.coverUrl ? (
                  <img
                    src={book.coverUrl}
                    alt={book.title}
                    className="h-20 w-14 rounded-lg object-cover border border-[#E2D9C9] dark:border-[#2E3832] shrink-0 bg-[#F6F2EA]"
                  />
                ) : (
                  <div className="h-20 w-14 rounded-lg bg-[#EFE9DE] dark:bg-[#252B28] flex items-center justify-center shrink-0">
                    <BookOpen className="h-5 w-5 text-[#767E78]" />
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-1">
                  <h4 className="font-display text-base font-semibold text-[#1D221F] dark:text-[#F2EDE4] truncate">
                    {book.title}
                  </h4>
                  <p className="text-xs sm:text-sm text-[#6B6257] dark:text-[#B5BEB8] truncate">
                    {book.author || 'Autor não informado'}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {book.genre && (
                      <span className="rounded-md bg-[#F6EFE6] dark:bg-[#252B28] px-2.5 py-0.5 text-[11px] font-medium text-[#7A624B] dark:text-[#D5C3AE]">
                        {book.genre}
                      </span>
                    )}
                    <span className="rounded-md bg-[#F6EFE6] dark:bg-[#252B28] px-2.5 py-0.5 text-[11px] font-medium text-[#7A624B] dark:text-[#D5C3AE]">
                      {statusText}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {shelfBooks.map((book) => {
            const activeLoan = getActiveLoan(book.id, loans);
            const statusText = activeLoan
              ? 'Emprestado'
              : READ_STATUS_LABEL[book.readStatus || 'nao_lido'] || 'Não lido';
            return (
              <button
                key={book.id}
                type="button"
                onClick={() => onSelectBook(book)}
                className="flex flex-col rounded-2xl border border-[#E5DDD0] dark:border-[#2E3832] bg-white dark:bg-[#1C211E] p-3 text-left hover:border-[#C8B9A6] transition-colors cursor-pointer"
              >
                {book.coverUrl ? (
                  <img
                    src={book.coverUrl}
                    alt={book.title}
                    className="w-full h-36 rounded-lg object-cover border border-[#E2D9C9] dark:border-[#2E3832] bg-[#F6F2EA] mb-2"
                  />
                ) : (
                  <div className="w-full h-36 rounded-lg bg-[#EFE9DE] dark:bg-[#252B28] flex items-center justify-center mb-2">
                    <BookOpen className="h-6 w-6 text-[#767E78]" />
                  </div>
                )}
                <h4 className="font-display text-sm font-semibold text-[#1D221F] dark:text-[#F2EDE4] line-clamp-2">
                  {book.title}
                </h4>
                <p className="text-xs text-[#6B6257] dark:text-[#B5BEB8] truncate mt-0.5">
                  {book.author || 'Autor não informado'}
                </p>
                <div className="flex flex-wrap gap-1 mt-auto pt-2">
                  {book.genre && (
                    <span className="rounded-md bg-[#F6EFE6] dark:bg-[#252B28] px-2 py-0.5 text-[10px] font-medium text-[#7A624B] dark:text-[#D5C3AE]">
                      {book.genre}
                    </span>
                  )}
                  <span className="rounded-md bg-[#F6EFE6] dark:bg-[#252B28] px-2 py-0.5 text-[10px] font-medium text-[#7A624B] dark:text-[#D5C3AE]">
                    {statusText}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Search,
  SlidersHorizontal,
  MoreVertical,
  BookOpen,
  LayoutGrid,
  List,
  Plus,
  Library,
  Repeat,
  User,
  Star,
  Check,
  X,
} from 'lucide-react';
import { Book, Bookshelf, LoanRecord, ReadStatus } from '../types';
import { getActiveLoan, getLocationCode } from '../utils/location';

interface ShelfShowcaseViewProps {
  shelves: Bookshelf[];
  books: Book[];
  loans: LoanRecord[];
  activeShelfId?: string | null;
  onSelectShelf?: (shelfId: string) => void;
  onBack?: () => void;
  onSelectBook: (book: Book) => void;
  onAddBookToShelf: (shelfId: string) => void;
  onToggleFavorite?: (bookId: string) => void;
  onChangeReadStatus?: (bookId: string, status: ReadStatus) => void;
  onNavigateTab: (tab: 'estantes' | 'catalogo' | 'emprestimos' | 'perfil') => void;
}

type ViewMode = 'shelf' | 'grid' | 'list';
type FilterChip = 'all' | 'unread' | 'reading' | 'favorites';

export const ShelfShowcaseView: React.FC<ShelfShowcaseViewProps> = ({
  shelves,
  books,
  loans,
  activeShelfId,
  onSelectShelf,
  onBack,
  onSelectBook,
  onAddBookToShelf,
  onToggleFavorite,
  onChangeReadStatus,
  onNavigateTab,
}) => {
  const [selectedShelfId, setSelectedShelfId] = useState<string>(
    () => activeShelfId || shelves[0]?.id || 'shelf_a'
  );
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [filterChip, setFilterChip] = useState<FilterChip>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('shelf');
  const [sortBy, setSortBy] = useState<'position' | 'title' | 'author'>('position');
  const [menuOpen, setMenuOpen] = useState(false);
  const [cardMenuBookId, setCardMenuBookId] = useState<string | null>(null);

  const currentShelfId = activeShelfId || selectedShelfId || shelves[0]?.id || '';
  const currentShelf = useMemo(
    () => shelves.find((s) => s.id === currentShelfId) || shelves[0] || null,
    [shelves, currentShelfId]
  );

  const shelfBooks = useMemo(() => {
    if (!currentShelf) return books;
    const scoped = books.filter((b) => b.shelfId === currentShelf.id);
    return scoped.length > 0 ? scoped : books;
  }, [books, currentShelf]);

  const stats = useMemo(() => {
    const total = shelfBooks.length;
    const readingBooks = shelfBooks.filter((b) => b.readStatus === 'lendo');
    const unreadCount = shelfBooks.filter((b) => b.readStatus === 'nao_lido').length;
    const loanedCount = shelfBooks.filter((b) => Boolean(getActiveLoan(b.id, loans))).length;
    const readingPct = total > 0 ? Math.round((readingBooks.length / total) * 100) : 0;
    const unreadPct = total > 0 ? Math.round((unreadCount / total) * 100) : 0;
    const loanedPct = total > 0 ? Math.round((loanedCount / total) * 100) : 0;
    return {
      total,
      readingCount: readingBooks.length,
      unreadCount,
      loanedCount,
      readingPct,
      unreadPct,
      loanedPct,
    };
  }, [shelfBooks, loans]);

  const filteredBooks = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = shelfBooks.filter((b) => {
      if (filterChip === 'unread' && b.readStatus !== 'nao_lido') return false;
      if (filterChip === 'reading' && b.readStatus !== 'lendo') return false;
      if (filterChip === 'favorites') {
        const fav = Boolean((b as Book & { favorite?: boolean }).favorite) || (b.rating || 0) >= 4;
        if (!fav) return false;
      }
      if (!q) return true;
      return [b.title, b.author, b.genre || '', b.isbn || ''].join(' ').toLowerCase().includes(q);
    });

    return [...base].sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title, 'pt-BR');
      if (sortBy === 'author') return a.author.localeCompare(b.author, 'pt-BR');
      return (a.position || 0) - (b.position || 0);
    });
  }, [shelfBooks, filterChip, query, sortBy]);

  const shelfRows = useMemo(() => {
    const rows: Book[][] = [];
    for (let i = 0; i < filteredBooks.length; i += 3) {
      rows.push(filteredBooks.slice(i, i + 3));
    }
    return rows;
  }, [filteredBooks]);

  const getBookProgress = (book: Book): number => {
    const b = book as Book & { progress?: number; currentPage?: number };
    if (typeof b.progress === 'number') return Math.max(0, Math.min(100, b.progress));
    if (book.readStatus === 'lido') return 100;
    if (book.readStatus === 'lendo') {
      if (book.pages && b.currentPage) {
        return Math.max(5, Math.min(99, Math.round((b.currentPage / book.pages) * 100)));
      }
      return 34;
    }
    return 0;
  };

  const renderStars = (rating?: number) => {
    const value = Math.max(0, Math.min(5, Math.round(rating || 0)));
    if (!value) return null;
    return (
      <div className="flex items-center justify-center gap-0.5 mt-1" aria-label={`Avaliação ${value} de 5`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Star
            key={n}
            className={`w-3 h-3 ${
              n <= value ? 'fill-[#D9822B] text-[#D9822B]' : 'text-[#CFC4B4]'
            }`}
          />
        ))}
      </div>
    );
  };

  const renderBookCard = (book: Book) => {
    const progress = getBookProgress(book);
    const isReading = book.readStatus === 'lendo';
    const menuOpenForBook = cardMenuBookId === book.id;

    return (
      <div key={book.id} className="relative flex flex-col items-center min-w-0">
        <button
          type="button"
          onClick={() => onSelectBook(book)}
          className="group relative w-full aspect-[3/4.2] rounded-xl overflow-hidden border border-[#DFD5C5] bg-[#24473A] shadow-sm hover:shadow-md transition-all cursor-pointer text-left"
        >
          {book.coverUrl ? (
            <img
              src={book.coverUrl}
              alt={book.title}
              className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
            />
          ) : (
            <div className="w-full h-full p-2.5 flex flex-col justify-between bg-gradient-to-b from-[#6B2D26] to-[#3E1915] text-[#FAF6F1]">
              <span className="text-[9px] uppercase tracking-wider opacity-80 truncate">
                {book.author}
              </span>
              <span className="font-display text-xs sm:text-sm font-bold leading-tight line-clamp-3">
                {book.title}
              </span>
              <span className="text-[9px] opacity-75 truncate">
                {getLocationCode(book, shelves)}
              </span>
            </div>
          )}

          {/* Genre pill on cover bottom */}
          <span className="absolute bottom-2 left-1/2 -translate-x-1/2 max-w-[90%] truncate rounded-full bg-[#F6EFE4]/95 text-[#5C4632] px-2.5 py-0.5 text-[10px] font-medium shadow-xs">
            {book.genre || 'Clássico'}
          </span>
        </button>

        {/* 3-dot card menu */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setCardMenuBookId(menuOpenForBook ? null : book.id);
          }}
          className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-white/90 hover:bg-white text-[#1D221F] flex items-center justify-center shadow-xs cursor-pointer"
          aria-label={`Opções de ${book.title}`}
        >
          <MoreVertical className="w-3.5 h-3.5" />
        </button>

        {menuOpenForBook && (
          <>
            <div className="fixed inset-0 z-20" onClick={() => setCardMenuBookId(null)} />
            <div className="absolute top-8 right-1 z-30 w-40 rounded-xl bg-[#FFFDF9] border border-[#E2D9C9] shadow-lg py-1 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  setCardMenuBookId(null);
                  onSelectBook(book);
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-[#F6EFE4] cursor-pointer"
              >
                Ver detalhes
              </button>
              {onChangeReadStatus && (
                <button
                  type="button"
                  onClick={() => {
                    setCardMenuBookId(null);
                    onChangeReadStatus(book.id, isReading ? 'lido' : 'lendo');
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-[#F6EFE4] cursor-pointer"
                >
                  {isReading ? 'Marcar como Lido' : 'Marcar como Lendo'}
                </button>
              )}
              {onToggleFavorite && (
                <button
                  type="button"
                  onClick={() => {
                    setCardMenuBookId(null);
                    onToggleFavorite(book.id);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-[#F6EFE4] cursor-pointer"
                >
                  Favoritar
                </button>
              )}
            </div>
          </>
        )}

        {/* Status label below cover */}
        <div className="mt-2 text-center w-full">
          {book.readStatus === 'lido' ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#E6EFE9] text-[#24473A] px-2.5 py-0.5 text-[10px] font-semibold">
              <Check className="w-3 h-3" /> Lido
            </span>
          ) : isReading ? (
            <div className="space-y-1">
              <span className="inline-block rounded-full bg-[#E3EFE8] text-[#24473A] px-2.5 py-0.5 text-[10px] font-semibold">
                Lendo · {progress}%
              </span>
              <div className="w-16 mx-auto h-1.5 rounded-full bg-[#E5DDD2] overflow-hidden">
                <div
                  className="h-full bg-[#24473A] rounded-full"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          ) : (
            <span className="inline-block rounded-full bg-[#F2ECE3] text-[#6B615A] px-2.5 py-0.5 text-[10px] font-medium">
              Não lido
            </span>
          )}
          {renderStars(book.rating)}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-[78vh] rounded-3xl bg-[#FAF6F1] border border-[#E6DDD0] overflow-hidden flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-[#FAF6F1]/95 backdrop-blur-xs border-b border-[#EAE2D7] px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="p-2 -ml-2 rounded-full hover:bg-[#EFE7DC] text-[#1D221F] cursor-pointer"
              aria-label="Voltar"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div className="min-w-0 leading-tight">
            <h2 className="text-lg sm:text-xl font-bold text-[#1D221F] truncate">
              Minha Estante
            </h2>
            <p className="text-xs text-[#7A6F67] truncate">
              {currentShelf?.name || 'Estante Principal'} · {stats.total} livros catalogados
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 relative">
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            className="p-2 rounded-full hover:bg-[#EFE7DC] text-[#1D221F] cursor-pointer"
            aria-label="Buscar livros nesta estante"
          >
            <Search className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() =>
              setSortBy((prev) =>
                prev === 'position' ? 'title' : prev === 'title' ? 'author' : 'position'
              )
            }
            className="p-2 rounded-full hover:bg-[#EFE7DC] text-[#1D221F] cursor-pointer"
            aria-label="Ordenar estante"
            title={`Ordenação atual: ${sortBy}`}
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="p-2 rounded-full hover:bg-[#EFE7DC] text-[#1D221F] cursor-pointer"
            aria-label="Mais opções da estante"
          >
            <MoreVertical className="w-5 h-5" />
          </button>

          {menuOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-0 top-11 w-52 rounded-2xl bg-[#FFFDF9] border border-[#E2D9C9] shadow-lg py-1.5 z-20 text-xs">
                {shelves.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setSelectedShelfId(s.id);
                      onSelectShelf?.(s.id);
                      setMenuOpen(false);
                    }}
                    className={`w-full text-left px-3.5 py-2 hover:bg-[#F6EFE4] cursor-pointer ${
                      s.id === currentShelf?.id ? 'font-bold text-[#B4532A]' : 'text-[#1D221F]'
                    }`}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </header>

      {/* Optional search bar */}
      {searchOpen && (
        <div className="px-4 sm:px-6 py-2.5 bg-[#FFFDF9] border-b border-[#EAE2D7] flex items-center gap-2">
          <Search className="w-4 h-4 text-[#7A6F67]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar livros nesta estante..."
            className="w-full bg-transparent text-sm text-[#1D221F] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="p-1 text-[#7A6F67] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* Body */}
      <div className="px-4 sm:px-6 py-4 space-y-4 flex-1 pb-24">
        {/* Metrics Summary Card */}
        <section className="rounded-2xl bg-[#F4ECE3] border border-[#E6DDD0] p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#1D221F]">
            <span className="w-2.5 h-5 rounded-xs bg-[#B4532A]" />
            <span>{stats.total} Livros Catalogados</span>
          </div>

          <div className="grid grid-cols-3 gap-3 text-xs">
            <div className="space-y-1.5">
              <p className="font-semibold text-[#1D221F]">
                {stats.readingCount} Lendo ({stats.readingPct}%)
              </p>
              <div className="h-1.5 rounded-full bg-[#E3D9CC] overflow-hidden">
                <div
                  className="h-full bg-[#B4532A] rounded-full"
                  style={{ width: `${stats.readingPct}%` }}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="font-medium text-[#4A423D]">
                {stats.unreadCount} Não Lidos
              </p>
              <div className="h-1.5 rounded-full bg-[#E3D9CC] overflow-hidden">
                <div
                  className="h-full bg-[#8C7F74] rounded-full"
                  style={{ width: `${stats.unreadPct}%` }}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="font-medium text-[#4A423D]">
                {stats.loanedCount} Emprestados
              </p>
              <div className="h-1.5 rounded-full bg-[#E3D9CC] overflow-hidden">
                <div
                  className="h-full bg-[#24473A] rounded-full"
                  style={{ width: `${stats.loanedPct}%` }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Search Input */}
        <div className="flex items-center gap-2.5 rounded-full bg-white border border-[#E2D9C9] px-4 py-2.5">
          <Search className="w-4 h-4 text-[#7A6F67] shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar livros nesta estante..."
            className="w-full bg-transparent text-sm text-[#1D221F] placeholder:text-[#9A8F86] focus:outline-none"
          />
        </div>

        {/* Filter Chips */}
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          {(
            [
              { id: 'all', label: `Todos (${stats.total})` },
              { id: 'unread', label: `Não Lidos (${stats.unreadCount})` },
              { id: 'reading', label: `Lendo (${stats.readingCount})` },
              { id: 'favorites', label: 'Favoritos' },
            ] as const
          ).map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setFilterChip(chip.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                filterChip === chip.id
                  ? 'bg-[#EFE2D3] text-[#1D221F] border border-[#D7C4B2]'
                  : 'bg-white text-[#4A423D] border border-[#E6DDD0] hover:bg-[#F7F1E8]'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>

        {/* Segmented View Switcher */}
        <div className="grid grid-cols-3 rounded-2xl bg-white border border-[#E2D9C9] p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setViewMode('shelf')}
            className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-xl cursor-pointer transition-colors ${
              viewMode === 'shelf'
                ? 'bg-[#EFE2D3] text-[#1D221F]'
                : 'text-[#6B615A] hover:text-[#1D221F]'
            }`}
          >
            <Library className="w-4 h-4" />
            Estante
          </button>
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-xl cursor-pointer transition-colors ${
              viewMode === 'grid'
                ? 'bg-[#EFE2D3] text-[#1D221F]'
                : 'text-[#6B615A] hover:text-[#1D221F]'
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
            Grade
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-xl cursor-pointer transition-colors ${
              viewMode === 'list'
                ? 'bg-[#EFE2D3] text-[#1D221F]'
                : 'text-[#6B615A] hover:text-[#1D221F]'
            }`}
          >
            <List className="w-4 h-4" />
            Lista
          </button>
        </div>

        {/* Content Modes */}
        {viewMode === 'shelf' && (
          <section className="space-y-4">
            <h3 className="text-sm font-bold text-[#1D221F]">Visualização em Estante</h3>
            {shelfRows.length === 0 ? (
              <div className="rounded-2xl bg-white border border-dashed border-[#D8CEBC] p-8 text-center text-xs text-[#7A6F67]">
                Nenhum livro encontrado com este filtro.
              </div>
            ) : (
              <div className="space-y-6">
                {shelfRows.map((row, idx) => (
                  <div key={idx} className="space-y-1.5">
                    <div className="grid grid-cols-3 gap-3 sm:gap-4 items-end">
                      {row.map((book) => renderBookCard(book))}
                    </div>
                    <div className="h-3 rounded-md bg-gradient-to-b from-[#E6CEB2] to-[#CFAF8B] border border-[#C3A17B] shadow-xs" />
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {viewMode === 'grid' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {filteredBooks.map((book) => renderBookCard(book))}
          </div>
        )}

        {viewMode === 'list' && (
          <div className="divide-y divide-[#EAE2D7] rounded-2xl bg-white border border-[#E2D9C9] overflow-hidden">
            {filteredBooks.map((book) => (
              <button
                key={book.id}
                type="button"
                onClick={() => onSelectBook(book)}
                className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#FAF6F1] cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#1D221F] truncate">{book.title}</p>
                  <p className="text-xs text-[#7A6F67] truncate">
                    {book.author} · {getLocationCode(book, shelves)}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-[#F4ECE3] px-2.5 py-0.5 text-[10px] font-semibold text-[#5C4632]">
                  {book.readStatus === 'lido'
                    ? 'Lido'
                    : book.readStatus === 'lendo'
                      ? 'Lendo'
                      : 'Não lido'}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Floating CTA */}
      <div className="sticky bottom-14 z-10 px-4 sm:px-6 flex justify-end pointer-events-none">
        <button
          type="button"
          onClick={() => onAddBookToShelf(currentShelfId)}
          className="pointer-events-auto inline-flex items-center gap-2 rounded-2xl bg-[#B4532A] hover:bg-[#994320] text-white text-sm font-semibold px-4 py-3 shadow-lg cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Adicionar Livro
        </button>
      </div>

      {/* Bottom Bar */}
      <nav
        aria-label="Navegação da estante"
        className="sticky bottom-0 z-20 bg-[#FAF6F1]/95 backdrop-blur-xs border-t border-[#EAE2D7] grid grid-cols-4 text-center"
      >
        <button
          type="button"
          onClick={() => onNavigateTab('estantes')}
          className="py-2.5 flex flex-col items-center gap-0.5 text-[11px] font-semibold text-[#1D221F] bg-[#EFE2D3]/60 cursor-pointer"
        >
          <Library className="w-4 h-4 text-[#B4532A]" />
          Estantes
        </button>
        <button
          type="button"
          onClick={() => onNavigateTab('catalogo')}
          className="py-2.5 flex flex-col items-center gap-0.5 text-[11px] font-medium text-[#6B615A] hover:text-[#1D221F] cursor-pointer"
        >
          <BookOpen className="w-4 h-4" />
          Catálogo
        </button>
        <button
          type="button"
          onClick={() => onNavigateTab('emprestimos')}
          className="py-2.5 flex flex-col items-center gap-0.5 text-[11px] font-medium text-[#6B615A] hover:text-[#1D221F] cursor-pointer"
        >
          <Repeat className="w-4 h-4" />
          Empréstimos
        </button>
        <button
          type="button"
          onClick={() => onNavigateTab('perfil')}
          className="py-2.5 flex flex-col items-center gap-0.5 text-[11px] font-medium text-[#6B615A] hover:text-[#1D221F] cursor-pointer"
        >
          <User className="w-4 h-4" />
          Perfil
        </button>
      </nav>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  LayoutGrid,
  Library,
  List,
  MoreVertical,
  Plus,
  Search,
  SlidersHorizontal,
  Star,
} from 'lucide-react';

export type ShelfBookStatus = 'nao_lido' | 'lendo' | 'lido';

export interface ShelfBookItem {
  id: string;
  title: string;
  author?: string;
  isbn?: string;
  coverUrl?: string;
  category?: string;
  tags?: string[];
  readStatus?: ShelfBookStatus;
  rating?: number;
  progress?: number;
  favorite?: boolean;
  shelfId: string;
  ownerName?: string;
}

export interface ShelfSummaryItem {
  id: string;
  name: string;
  description?: string;
}

interface ShelfBookshelfViewProps {
  shelf?: ShelfSummaryItem;
  books: ShelfBookItem[];
  loanedBookIds?: Set<string>;
  onBack?: () => void;
  onSelectBook?: (bookId: string) => void;
  onAddBook?: () => void;
}

type ViewMode = 'estante' | 'grade' | 'lista';
type FilterChip = 'todos' | 'nao_lido' | 'lendo' | 'favoritos';

const STATUS_LABEL: Record<ShelfBookStatus, string> = {
  nao_lido: 'Não lido',
  lendo: 'Lendo',
  lido: 'Lido',
};

export const ShelfBookshelfView: React.FC<ShelfBookshelfViewProps> = ({
  shelf,
  books,
  loanedBookIds,
  onBack,
  onSelectBook,
  onAddBook,
}) => {
  const [search, setSearch] = useState('');
  const [filterChip, setFilterChip] = useState<FilterChip>('todos');
  const [viewMode, setViewMode] = useState<ViewMode>('estante');

  const stats = useMemo(() => {
    const total = books.length;
    const reading = books.filter((b) => b.readStatus === 'lendo').length;
    const unread = books.filter((b) => !b.readStatus || b.readStatus === 'nao_lido').length;
    const favorites = books.filter((b) => b.favorite).length;
    const loaned = books.filter((b) => loanedBookIds?.has(b.id)).length;
    const readingPct = total > 0 ? Math.round((reading / total) * 100) : 0;
    return { total, reading, unread, favorites, loaned, readingPct };
  }, [books, loanedBookIds]);

  const filteredBooks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return books.filter((book) => {
      if (filterChip === 'nao_lido' && book.readStatus && book.readStatus !== 'nao_lido') {
        return false;
      }
      if (filterChip === 'lendo' && book.readStatus !== 'lendo') {
        return false;
      }
      if (filterChip === 'favoritos' && !book.favorite) {
        return false;
      }
      if (!q) return true;
      return (
        book.title.toLowerCase().includes(q) ||
        (book.author || '').toLowerCase().includes(q) ||
        (book.isbn || '').toLowerCase().includes(q)
      );
    });
  }, [books, filterChip, search]);

  // Agrupa os livros em prateleiras de 3 livros por fileira (como na visualização em estante)
  const shelfRows = useMemo(() => {
    const rows: ShelfBookItem[][] = [];
    for (let i = 0; i < filteredBooks.length; i += 3) {
      rows.push(filteredBooks.slice(i, i + 3));
    }
    return rows;
  }, [filteredBooks]);

  const renderCoverBadge = (book: ShelfBookItem) =>
    book.category || book.tags?.[0] || 'Acervo';

  const renderBookCoverCard = (book: ShelfBookItem) => {
    const status: ShelfBookStatus = book.readStatus || 'nao_lido';
    const isReading = status === 'lendo';
    const progressPct = Math.max(0, Math.min(100, book.progress ?? (isReading ? 34 : 0)));
    const rating = Math.max(0, Math.min(5, Math.round(book.rating ?? 0)));

    return (
      <div
        key={book.id}
        className="flex flex-col items-center min-w-0 group"
      >
        <button
          type="button"
          onClick={() => onSelectBook?.(book.id)}
          className="relative w-full aspect-[2/3] max-w-[126px] rounded-xl overflow-hidden shadow-[0_8px_18px_rgba(29,34,31,0.18)] border border-[#E2D9C9]/70 bg-[#2C3E35] text-left cursor-pointer transition-transform group-hover:-translate-y-0.5"
        >
          {book.coverUrl ? (
            <img
              src={book.coverUrl}
              alt={book.title}
              className="w-full h-full object-cover"
              loading="lazy"
            />
          ) : (
            <div className="w-full h-full flex flex-col justify-between p-2.5 bg-gradient-to-br from-[#24473A] to-[#1A332A] text-[#F6F2EA]">
              <BookOpen className="w-5 h-5 opacity-75" />
              <div>
                <p className="font-display text-xs font-semibold leading-tight line-clamp-3">
                  {book.title}
                </p>
                {book.author && (
                  <p className="mt-1 text-[10px] text-[#E6DDD0] line-clamp-1">
                    {book.author}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Botão de menu rápido (⋮) no canto superior direito */}
          <span
            className="absolute top-1.5 right-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-[#1D221F] shadow-sm"
            aria-hidden="true"
          >
            <MoreVertical className="h-3.5 w-3.5" />
          </span>

          {/* Etiqueta de categoria na base da capa */}
          <span className="absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#F6F2EA]/95 px-2.5 py-0.5 text-[10px] font-semibold text-[#1D221F] shadow-sm">
            {renderCoverBadge(book)}
          </span>
        </button>

        {/* Status pill abaixo da prateleira */}
        <div className="mt-3 flex flex-col items-center gap-1">
          <span
            className={
              isReading
                ? 'rounded-full bg-[#D8EEDB] px-2.5 py-0.5 text-[11px] font-semibold text-[#1E5631]'
                : 'rounded-full bg-[#EFE9DF] px-2.5 py-0.5 text-[11px] font-medium text-[#4B534E]'
            }
          >
            {isReading ? `Lendo · ${progressPct}%` : STATUS_LABEL[status]}
          </span>

          {isReading ? (
            <div className="h-1.5 w-20 rounded-full bg-[#E2D9C9] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#2E7D32]"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          ) : rating > 0 ? (
            <div className="flex items-center gap-0.5" aria-label={`Avaliação ${rating} de 5`}>
              {[1, 2, 3, 4, 5].map((starIdx) => (
                <Star
                  key={starIdx}
                  className={
                    starIdx <= rating
                      ? 'h-3 w-3 fill-[#E6A117] text-[#E6A117]'
                      : 'h-3 w-3 text-[#CFC4B0]'
                  }
                />
              ))}
            </div>
          ) : null}
        </div>
      </div>
    );
  };

  return (
    <div className="relative mx-auto w-full max-w-2xl rounded-3xl bg-[#FBF8F3] px-4 pb-24 pt-3 text-[#1D221F] shadow-xs border border-[#EAE1D3]">
      {/* Cabeçalho */}
      <header className="flex flex-wrap items-center justify-between gap-2 min-w-0 gap-2 pb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#1D221F] hover:bg-[#EFE9DF] cursor-pointer"
              aria-label="Voltar"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}
          <div className="min-w-0">
            <h1 className="font-display text-xl font-semibold leading-tight text-[#1D221F] truncate">
              Minha Estante
            </h1>
            <p className="text-xs text-[#5A625C] truncate">
              {shelf?.name || 'Estante Principal'} · {stats.total}{' '}
              {stats.total === 1 ? 'livro catalogado' : 'livros catalogados'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 text-[#4B534E]">
          <SlidersHorizontal className="h-4 w-4 mx-1" />
        </div>
      </header>

      {/* Card de resumo */}
      <section className="rounded-2xl border border-[#E6DDD0] bg-[#F5EFE6] p-3.5">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#1D221F]">
          <BookOpen className="h-4 w-4 text-[#C05A2C]" />
          <span>
            {stats.total} {stats.total === 1 ? 'Livro Catalogado' : 'Livros Catalogados'}
          </span>
        </div>
        <div className="mt-2.5 grid grid-cols-3 gap-3 text-xs text-[#4B534E]">
          <div>
            <p>
              <strong className="text-[#1D221F]">{stats.reading}</strong> Lendo ({stats.readingPct}%)
            </p>
            <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#E3D9CB] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#C05A2C]"
                style={{ width: `${stats.readingPct}%` }}
              />
            </div>
          </div>
          <div>
            <p>
              <strong className="text-[#1D221F]">{stats.unread}</strong> Não Lidos
            </p>
            <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#E3D9CB]" />
          </div>
          <div>
            <p>
              <strong className="text-[#1D221F]">{stats.loaned}</strong> Emprestados
            </p>
            <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#E3D9CB]" />
          </div>
        </div>
      </section>

      {/* Barra de busca */}
      <div className="mt-3 relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B736E]" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar livros nesta estante..."
          className="w-full rounded-full border border-[#D8CEBC] bg-white py-2.5 pl-10 pr-4 text-sm text-[#1D221F] placeholder:text-[#7A827C] focus:border-[#24473A] focus:outline-none"
        />
      </div>

      {/* Chips de filtro */}
      <div className="mt-3 flex items-center gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: 'todos', label: `Todos (${stats.total})` },
            { id: 'nao_lido', label: `Não Lidos (${stats.unread})` },
            { id: 'lendo', label: `Lendo (${stats.reading})` },
            { id: 'favoritos', label: `Favoritos (${stats.favorites})` },
          ] as { id: FilterChip; label: string }[]
        ).map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => setFilterChip(chip.id)}
            className={
              filterChip === chip.id
                ? 'shrink-0 rounded-full bg-[#E7DAC7] px-3.5 py-1.5 text-xs font-semibold text-[#1D221F] cursor-pointer'
                : 'shrink-0 rounded-full border border-[#D8CEBC] bg-white px-3.5 py-1.5 text-xs font-medium text-[#4B534E] hover:bg-[#F5EFE6] cursor-pointer'
            }
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Seletor de visualização (Estante | Grade | Lista) */}
      <div className="mt-3 grid grid-cols-3 rounded-full border border-[#D8CEBC] bg-white p-1">
        {(
          [
            { id: 'estante', label: 'Estante', icon: Library },
            { id: 'grade', label: 'Grade', icon: LayoutGrid },
            { id: 'lista', label: 'Lista', icon: List },
          ] as { id: ViewMode; label: string; icon: React.FC<{ className?: string }> }[]
        ).map((mode) => {
          const IconComp = mode.icon;
          const active = viewMode === mode.id;
          return (
            <button
              key={mode.id}
              type="button"
              onClick={() => setViewMode(mode.id)}
              className={
                active
                  ? 'inline-flex items-center justify-center gap-1.5 rounded-full bg-[#EFE3D2] py-1.5 text-xs font-semibold text-[#1D221F] cursor-pointer'
                  : 'inline-flex items-center justify-center gap-1.5 rounded-full py-1.5 text-xs font-medium text-[#4B534E] hover:bg-[#F7F2EA] cursor-pointer'
              }
            >
              <IconComp className="h-3.5 w-3.5" />
              <span>{mode.label}</span>
            </button>
          );
        })}
      </div>

      {/* Título da seção */}
      <h2 className="mt-4 mb-3 text-sm font-semibold text-[#1D221F]">
        {viewMode === 'estante'
          ? 'Visualização em Estante'
          : viewMode === 'grade'
            ? 'Visualização em Grade'
            : 'Visualização em Lista'}
      </h2>

      {filteredBooks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D8CEBC] bg-[#F5EFE6]/60 px-4 py-10 text-center">
          <BookOpen className="mx-auto h-8 w-8 text-[#8C8272]" />
          <p className="mt-2 text-sm font-semibold text-[#1D221F]">
            Nenhum livro encontrado nesta estante
          </p>
          <p className="mt-1 text-xs text-[#5A625C]">
            Tente limpar os filtros ou adicione um novo livro.
          </p>
        </div>
      ) : viewMode === 'estante' ? (
        <div className="space-y-6">
          {shelfRows.map((row, rowIdx) => (
            <div key={rowIdx} className="relative">
              <div className="grid grid-cols-3 gap-3 px-2 items-end">
                {row.map((book) => renderBookCoverCard(book))}
              </div>
              {/* Prateleira de madeira 3D posicionada logo abaixo das capas */}
              <div
                aria-hidden="true"
                className="pointer-events-none mx-0 -mt-[54px] mb-[54px] h-3.5 rounded-sm bg-gradient-to-b from-[#EAD7BC] via-[#DEC39F] to-[#C8A87E] shadow-[0_6px_12px_rgba(45,32,18,0.18)]"
              />
            </div>
          ))}
        </div>
      ) : viewMode === 'grade' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {filteredBooks.map((book) => renderBookCoverCard(book))}
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredBooks.map((book) => {
            const status: ShelfBookStatus = book.readStatus || 'nao_lido';
            return (
              <button
                key={book.id}
                type="button"
                onClick={() => onSelectBook?.(book.id)}
                className="w-full flex items-center gap-3 rounded-2xl border border-[#E6DDD0] bg-white p-2.5 text-left hover:bg-[#F7F2EA] cursor-pointer"
              >
                <div className="h-16 w-11 shrink-0 overflow-hidden rounded-lg bg-[#24473A]">
                  {book.coverUrl ? (
                    <img
                      src={book.coverUrl}
                      alt={book.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[#F6F2EA]">
                      <BookOpen className="h-4 w-4" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-sm font-semibold text-[#1D221F] truncate">
                    {book.title}
                  </p>
                  <p className="text-xs text-[#5A625C] truncate">
                    {book.author || 'Autor não informado'}
                  </p>
                  <span className="mt-1 inline-block rounded-full bg-[#EFE9DF] px-2 py-0.5 text-[10px] font-medium text-[#4B534E]">
                    {STATUS_LABEL[status]}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Botão flutuante + Adicionar Livro */}
      {onAddBook && (
        <button
          type="button"
          onClick={onAddBook}
          className="fixed bottom-20 right-5 z-30 inline-flex items-center gap-2 rounded-2xl bg-[#C05A2C] px-4 py-3 text-sm font-semibold text-white shadow-lg hover:bg-[#A64A21] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Adicionar Livro</span>
        </button>
      )}
    </div>
  );
};

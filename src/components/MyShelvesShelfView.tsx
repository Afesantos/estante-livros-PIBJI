import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  ChevronRight,
  Grid3X3,
  Library,
  List,
  MoreVertical,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Star,
  Trash2,
} from 'lucide-react';
import { Book, Bookshelf, LoanRecord } from '../types';

interface MyShelvesShelfViewProps {
  shelves: Bookshelf[];
  books: Book[];
  loans: LoanRecord[];
  mode?: 'mine' | 'shared';
  sharedShelfIds?: string[];
  currentUserId?: string;
  shelfOwners?: Record<string, string>;
  onSelectBook: (book: Book) => void;
  onAddBook: (shelfId?: string) => void;
  onBack?: () => void;
  onCreateShelf?: () => void;
  onEditShelf?: (shelf: Bookshelf) => void;
  onDeleteShelf?: (shelf: Bookshelf) => void;
}

type StatusFilter = 'todos' | 'nao_lidos' | 'lendo' | 'favoritos';
type ViewMode = 'estante' | 'grade' | 'lista';

export const MyShelvesShelfView: React.FC<MyShelvesShelfViewProps> = ({
  shelves,
  books,
  loans,
  mode = 'mine',
  sharedShelfIds = [],
  currentUserId,
  shelfOwners = {},
  onSelectBook,
  onAddBook,
  onBack,
  onCreateShelf,
  onEditShelf,
  onDeleteShelf,
}) => {
  const sharedSet = useMemo(() => new Set(sharedShelfIds), [sharedShelfIds]);

  const getIsOwnedByCurrentUser = (s: Bookshelf): boolean => {
    const ownerId = (
      shelfOwners[s.id] ||
      (s as Bookshelf & { ownerId?: string }).ownerId ||
      ''
    ).trim();
    if (!currentUserId) return !ownerId;
    if (!ownerId) return true;
    return ownerId === currentUserId;
  };

  const myShelves = useMemo(() => {
    if (mode === 'shared') {
      return shelves.filter((s) => {
        const isMine = getIsOwnedByCurrentUser(s);
        if (isMine) return false;
        const flaggedShared = Boolean((s as Bookshelf & { isShared?: boolean }).isShared);
        const ownerId = (
          shelfOwners[s.id] ||
          (s as Bookshelf & { ownerId?: string }).ownerId ||
          ''
        ).trim();
        return sharedSet.has(s.id) || flaggedShared || Boolean(ownerId);
      });
    }
    return shelves.filter((s) => getIsOwnedByCurrentUser(s));
  }, [shelves, shelfOwners, currentUserId, mode, sharedSet]);

  const [selectedShelfId, setSelectedShelfId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('todos');
  const [viewMode, setViewMode] = useState<ViewMode>('estante');
  const [showFilters, setShowFilters] = useState(false);

  const activeShelf = selectedShelfId
    ? myShelves.find((s) => s.id === selectedShelfId) || null
    : null;

  const activeLoanBookIds = useMemo(() => {
    return new Set(
      loans
        .filter((l) => !l.returnedAt)
        .map((l) => l.bookId)
    );
  }, [loans]);

  const shelfBooks = useMemo(() => {
    if (!activeShelf) return [];
    return books.filter((b) => b.shelfId === activeShelf.id);
  }, [books, activeShelf]);

  const stats = useMemo(() => {
    const total = shelfBooks.length;
    const lendo = shelfBooks.filter((b) => b.readStatus === 'lendo').length;
    const naoLidos = shelfBooks.filter((b) => b.readStatus === 'nao_lido').length;
    const emprestados = shelfBooks.filter((b) => activeLoanBookIds.has(b.id)).length;
    const lendoPct = total > 0 ? Math.round((lendo / total) * 100) : 0;
    const naoLidosPct = total > 0 ? Math.round((naoLidos / total) * 100) : 0;
    const emprestadosPct = total > 0 ? Math.round((emprestados / total) * 100) : 0;
    return { total, lendo, naoLidos, emprestados, lendoPct, naoLidosPct, emprestadosPct };
  }, [shelfBooks, activeLoanBookIds]);

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return shelfBooks.filter((book) => {
      if (q) {
        const hay = `${book.title} ${book.author} ${book.genre || ''} ${book.isbn || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (statusFilter === 'nao_lidos') return book.readStatus === 'nao_lido';
      if (statusFilter === 'lendo') return book.readStatus === 'lendo';
      if (statusFilter === 'favoritos') {
        const rating = (book as Book & { rating?: number }).rating || 0;
        return rating >= 4 || Boolean((book as Book & { favorite?: boolean }).favorite);
      }
      return true;
    });
  }, [shelfBooks, searchQuery, statusFilter]);

  const rows = useMemo(() => {
    const chunkSize = 3;
    const grouped: Book[][] = [];
    for (let i = 0; i < filteredBooks.length; i += chunkSize) {
      grouped.push(filteredBooks.slice(i, i + chunkSize));
    }
    return grouped;
  }, [filteredBooks]);

  const getStatusLabel = (book: Book) => {
    if (activeLoanBookIds.has(book.id)) return 'Emprestado';
    if (book.readStatus === 'lendo') {
      const progress = (book as Book & { progressPercent?: number }).progressPercent;
      return typeof progress === 'number' && progress > 0
        ? `Lendo · ${progress}%`
        : 'Lendo';
    }
    if (book.readStatus === 'lido') return 'Lido';
    return 'Não lido';
  };

  const bookCountByShelf = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of myShelves) counts.set(s.id, 0);
    for (const b of books) {
      if (counts.has(b.shelfId)) {
        counts.set(b.shelfId, (counts.get(b.shelfId) || 0) + 1);
      }
    }
    return counts;
  }, [myShelves, books]);

  if (myShelves.length === 0) {
    return (
      <div className="rounded-2xl border border-[#E5DDD0] bg-[#FAF6F0] p-8 text-center">
        <Library className="mx-auto mb-3 h-10 w-10 text-[#9B8F80]" />
        <h3 className="text-base font-semibold text-[#1D221F]">
          {mode === 'shared' ? 'Nenhuma estante compartilhada disponível' : 'Você ainda não possui estantes cadastradas'}
        </h3>
        <p className="mt-1 text-sm text-[#6B6257]">
          {mode === 'shared' ? 'Quando houver estantes compartilhadas com você, elas aparecerão aqui.' : 'Cadastre sua primeira estante para visualizar e organizar seus livros aqui.'}
        </p>
        {mode === 'shared' ? (
          onBack && (
            <button
              type="button"
              onClick={onBack}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#24473A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1C382E] cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              Voltar
            </button>
          )
        ) : (
          (onCreateShelf || onBack) && (
            <button
              type="button"
              onClick={onCreateShelf ?? onBack}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#24473A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1C382E] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Cadastrar Estante
            </button>
          )
        )}
      </div>
    );
  }

  // Tela 1: Lista compacta com apenas o nome da estante e a quantidade de livros
  if (!activeShelf) {
    return (
      <div className="w-full max-w-full overflow-x-clip rounded-3xl border border-[#E8DFD1] bg-[#FCF8F2] p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2.5 min-w-0">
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
          {myShelves.map((shelf) => {
            const count = bookCountByShelf.get(shelf.id) || 0;
            const canDelete = count === 0;
            return (
              <li key={shelf.id}>
                <div className="flex w-full items-center justify-between gap-2 rounded-2xl border border-[#E5DDD0] bg-white px-3 py-2.5 transition-colors hover:bg-[#FAF6F0] min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setStatusFilter('todos');
                      setViewMode('estante');
                      setSelectedShelfId(shelf.id);
                    }}
                    className="flex flex-1 items-center justify-between gap-3 py-1 pl-1 text-left cursor-pointer min-w-0"
                  >
                    <span className="truncate text-sm font-semibold text-[#1D221F]">
                      {shelf.name}
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <span className="rounded-full bg-[#EFE7DA] px-2.5 py-0.5 text-xs font-semibold text-[#24473A]">
                        {count} {count === 1 ? 'livro' : 'livros'}
                      </span>
                      <ChevronRight className="h-4 w-4 text-[#6B6257]" />
                    </span>
                  </button>

                  {mode === 'mine' && (onEditShelf || onDeleteShelf) && (
                    <div className="flex shrink-0 items-center gap-1 border-l border-[#EFE7DA] pl-2">
                      {onEditShelf && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditShelf(shelf);
                          }}
                          aria-label={`Editar estante ${shelf.name}`}
                          title="Editar estante"
                          className="rounded-lg p-2 text-[#4B534E] hover:bg-[#EFE7DA] hover:text-[#1D221F] transition-colors cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      )}
                      {onDeleteShelf && (
                        <button
                          type="button"
                          disabled={!canDelete}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!canDelete) return;
                            onDeleteShelf(shelf);
                          }}
                          aria-label={
                            canDelete
                              ? `Excluir estante ${shelf.name}`
                              : `Não é possível excluir ${shelf.name}: possui ${count} ${count === 1 ? 'livro' : 'livros'}`
                          }
                          title={
                            canDelete
                              ? 'Excluir estante'
                              : `Remova os ${count} ${count === 1 ? 'livro' : 'livros'} desta estante para excluir`
                          }
                          className={`rounded-lg p-2 transition-colors ${
                            canDelete
                              ? 'text-[#9A2E26] hover:bg-[#FDF5F4] cursor-pointer'
                              : 'text-[#B5AEA4] opacity-45 cursor-not-allowed'
                          }`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  // Tela 2: Visualização completa da estante selecionada (layout Minha Estante)
  return (
    <div className="relative mx-auto w-full max-w-full overflow-x-clip rounded-3xl border border-[#E8DFD1] bg-[#FCF8F2] p-3 pb-28 shadow-sm sm:max-w-2xl sm:p-5 sm:pb-24">
      {/* Cabeçalho */}
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setSelectedShelfId('')}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#1D221F] hover:bg-[#EFE6D8]"
              aria-label="Voltar"
            >
              <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h2 className="truncate text-xl font-semibold tracking-tight text-[#1D221F]">
              {activeShelf.name}
            </h2>
            <p className="truncate text-xs text-[#6B6257]">
              {activeShelf?.name || 'Estante Principal'} · {stats.total}{' '}
              {stats.total === 1 ? 'livro catalogado' : 'livros catalogados'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className="flex h-9 w-9 items-center justify-center rounded-full text-[#4A433B] hover:bg-[#EFE6D8]"
            aria-label="Filtrar livros"
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Seletor entre Minhas Estantes */}
      {myShelves.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-2 pb-1">
          {myShelves.map((shelf) => {
            const active = activeShelf?.id === shelf.id;
            return (
              <button
                key={shelf.id}
                type="button"
                onClick={() => setSelectedShelfId(shelf.id)}
                className={`max-w-full truncate rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#24473A] text-white'
                    : 'border border-[#D8CEBC] bg-white text-[#4A433B] hover:bg-[#F3ECE1]'
                }`}
              >
                {shelf.code ? `${shelf.code} · ` : ''}
                {shelf.name}
              </button>
            );
          })}
        </div>
      )}

      {/* Card Resumo */}
      <div className="mb-4 rounded-2xl border border-[#E5DDD0] bg-[#F5EFE6] p-4">
        <div className="mb-3 flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-[#C05A2C]" />
          <span className="text-sm font-semibold text-[#1D221F]">
            {stats.total} {stats.total === 1 ? 'Livro Catalogado' : 'Livros Catalogados'}
          </span>
        </div>
        <div className="grid grid-cols-1 gap-2.5 text-[11px] text-[#4A433B] sm:grid-cols-3 sm:gap-3">
          <div>
            <div className="mb-1.5 font-medium">
              <strong className="text-[#1D221F]">{stats.lendo}</strong> Lendo ({stats.lendoPct}%)
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E3DACB]">
              <div
                className="h-full rounded-full bg-[#C05A2C]"
                style={{ width: `${stats.lendoPct}%` }}
              />
            </div>
          </div>
          <div>
            <div className="mb-1.5 font-medium">
              <strong className="text-[#1D221F]">{stats.naoLidos}</strong> Não Lidos
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E3DACB]">
              <div
                className="h-full rounded-full bg-[#9B8F80]"
                style={{ width: `${stats.naoLidosPct}%` }}
              />
            </div>
          </div>
          <div>
            <div className="mb-1.5 font-medium">
              <strong className="text-[#1D221F]">{stats.emprestados}</strong> Emprestados
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E3DACB]">
              <div
                className="h-full rounded-full bg-[#24473A]"
                style={{ width: `${stats.emprestadosPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Busca */}
      <div className="relative mb-3">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7B7266]" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Buscar livros nesta estante..."
          className="w-full rounded-full border border-[#D8CEBC] bg-white py-2.5 pl-10 pr-4 text-sm text-[#1D221F] placeholder:text-[#8E8477] focus:border-[#24473A] focus:outline-none"
        />
      </div>

      {/* Filtros de status */}
      <div className="mb-3 flex flex-wrap gap-2 pb-1">
        {[
          { id: 'todos' as StatusFilter, label: `Todos (${stats.total})` },
          { id: 'nao_lidos' as StatusFilter, label: `Não Lidos (${stats.naoLidos})` },
          { id: 'lendo' as StatusFilter, label: `Lendo (${stats.lendo})` },
          { id: 'favoritos' as StatusFilter, label: 'Favoritos' },
        ].map((pill) => (
          <button
            key={pill.id}
            type="button"
            onClick={() => setStatusFilter(pill.id)}
            className={`max-w-full truncate rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
              statusFilter === pill.id
                ? 'bg-[#EAE0D0] text-[#1D221F]'
                : 'border border-[#D8CEBC] bg-white text-[#5A5248] hover:bg-[#F5EFE6]'
            }`}
          >
            {pill.label}
          </button>
        ))}
      </div>

      {/* Alternador de visualização: Estante | Grade | Lista */}
      <div className="mb-5 grid w-full grid-cols-3 rounded-full border border-[#D8CEBC] bg-white p-1 [&>*]:min-w-0">
        {[
          { id: 'estante' as ViewMode, label: 'Estante', icon: Library },
          { id: 'grade' as ViewMode, label: 'Grade', icon: Grid3X3 },
          { id: 'lista' as ViewMode, label: 'Lista', icon: List },
        ].map((mode) => {
          const Icon = mode.icon;
          const active = viewMode === mode.id;
          return (
            <button
              key={mode.id}
              type="button"
              onClick={() => setViewMode(mode.id)}
              className={`flex items-center justify-center gap-1.5 rounded-full py-1.5 text-xs font-semibold transition-colors ${
                active ? 'bg-[#EAE0D0] text-[#1D221F]' : 'text-[#5A5248] hover:bg-[#F8F4EE]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{mode.label}</span>
            </button>
          );
        })}
      </div>

      {/* Conteúdo */}
      {filteredBooks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D8CEBC] bg-white/70 p-8 text-center text-sm text-[#6B6257]">
          Nenhum livro encontrado nesta estante com o filtro atual.
        </div>
      ) : viewMode === 'estante' ? (
        <div>
          <h3 className="mb-4 text-sm font-semibold text-[#1D221F]">
            Visualização em Estante
          </h3>
          <div className="space-y-8">
            {rows.map((row, rowIdx) => (
              <div key={rowIdx}>
                <div className="grid grid-cols-3 gap-2 px-1 sm:gap-5 sm:px-2 [&>*]:min-w-0">
                  {row.map((book) => (
                    <button
                      key={book.id}
                      type="button"
                      onClick={() => onSelectBook(book)}
                      className="group relative flex flex-col items-center text-left focus:outline-none"
                    >
                      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-lg border border-[#D9CBB8] bg-[#EFE7DB] shadow-md transition-transform group-hover:-translate-y-1">
                        {book.coverUrl ? (
                          <img
                            src={book.coverUrl}
                            alt={book.title}
                            className="h-full w-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <div
                            className="flex h-full w-full flex-col justify-between p-2 text-white"
                            style={{ backgroundColor: book.spineColor || '#24473A' }}
                          >
                            <span className="line-clamp-3 text-[11px] font-semibold leading-tight">
                              {book.title}
                            </span>
                            <span className="line-clamp-1 text-[9px] opacity-85">
                              {book.author}
                            </span>
                          </div>
                        )}
                        <span className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-[#4A433B] shadow">
                          <MoreVertical className="h-3.5 w-3.5" />
                        </span>
                        {book.genre && (
                          <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 max-w-[90%] truncate rounded-full bg-[#FCF8F2]/90 px-2 py-0.5 text-[10px] font-semibold text-[#1D221F] shadow-sm">
                            {book.genre}
                          </span>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
                {/* Prateleira de madeira */}
                <div className="h-3 w-full rounded-sm bg-gradient-to-b from-[#EBD5B8] via-[#DCC09A] to-[#C2A076] shadow-[0_6px_12px_-2px_rgba(68,48,25,0.28)]" />
                {/* Etiquetas de status abaixo da prateleira */}
                <div className="mt-2.5 grid grid-cols-3 gap-2 px-1 sm:gap-5 sm:px-2 [&>*]:min-w-0">
                  {row.map((book) => {
                    const statusLabel = getStatusLabel(book);
                    const isReading = book.readStatus === 'lendo';
                    const isLoaned = activeLoanBookIds.has(book.id);
                    const rating = (book as Book & { rating?: number }).rating || 0;
                    const progress = (book as Book & { progressPercent?: number }).progressPercent || 0;
                    return (
                      <div key={book.id} className="flex flex-col items-center gap-1 text-center">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                            isLoaned
                              ? 'bg-[#FCE8DF] text-[#A24019]'
                              : isReading
                                ? 'bg-[#DDF0E3] text-[#1D5A36]'
                                : 'bg-[#EFE7DB] text-[#5A5248]'
                          }`}
                        >
                          {statusLabel}
                        </span>
                        {isReading && progress > 0 && (
                          <div className="h-1 w-16 overflow-hidden rounded-full bg-[#E3DACB]">
                            <div
                              className="h-full rounded-full bg-[#2E7D4F]"
                              style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                            />
                          </div>
                        )}
                        {!isReading && rating > 0 && (
                          <div className="flex items-center gap-0.5">
                            {[1, 2, 3, 4, 5].map((s) => (
                              <Star
                                key={s}
                                className={`h-2.5 w-2.5 ${
                                  s <= rating ? 'fill-[#D99B26] text-[#D99B26]' : 'text-[#CFC5B6]'
                                }`}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : viewMode === 'grade' ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {filteredBooks.map((book) => (
            <button
              key={book.id}
              type="button"
              onClick={() => onSelectBook(book)}
              className="flex flex-col overflow-hidden rounded-2xl border border-[#E5DDD0] bg-white text-left transition-shadow hover:shadow-md"
            >
              <div className="aspect-[2/3] w-full bg-[#EFE7DB]">
                {book.coverUrl ? (
                  <img
                    src={book.coverUrl}
                    alt={book.title}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <div
                    className="flex h-full w-full items-center justify-center p-3 text-center text-xs font-semibold text-white"
                    style={{ backgroundColor: book.spineColor || '#24473A' }}
                  >
                    {book.title}
                  </div>
                )}
              </div>
              <div className="p-2.5">
                <div className="truncate text-xs font-semibold text-[#1D221F]">{book.title}</div>
                <div className="truncate text-[11px] text-[#6B6257]">{book.author}</div>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="divide-y divide-[#EAE2D6] rounded-2xl border border-[#E5DDD0] bg-white">
          {filteredBooks.map((book) => (
            <button
              key={book.id}
              type="button"
              onClick={() => onSelectBook(book)}
              className="flex w-full items-center gap-3 p-3 text-left hover:bg-[#FAF6F0]"
            >
              <div className="h-14 w-10 shrink-0 overflow-hidden rounded bg-[#EFE7DB]">
                {book.coverUrl ? (
                  <img
                    src={book.coverUrl}
                    alt={book.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div
                    className="h-full w-full"
                    style={{ backgroundColor: book.spineColor || '#24473A' }}
                  />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold text-[#1D221F]">{book.title}</div>
                <div className="truncate text-xs text-[#6B6257]">{book.author}</div>
              </div>
              <span className="shrink-0 rounded-full bg-[#EFE7DB] px-2.5 py-0.5 text-[10px] font-semibold text-[#5A5248]">
                {getStatusLabel(book)}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Botão flutuante "+ Adicionar Livro" */}
      <button
        type="button"
        onClick={() => onAddBook(activeShelf?.id)}
        className="fixed bottom-20 right-3 z-20 inline-flex max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-2xl bg-[#C05A2C] px-4 py-3 text-sm font-semibold text-white shadow-lg transition-transform hover:bg-[#A64B22] active:scale-95 sm:bottom-6 sm:right-5"
      >
        <Plus className="h-4 w-4" />
        <span>Adicionar Livro</span>
      </button>
    </div>
  );
};

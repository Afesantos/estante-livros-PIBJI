import React, { useMemo, useState } from 'react';
import {
  Search,
  LayoutGrid,
  List,
  Table2,
  MapPin,
  Clock,
  AlertCircle,
  BookOpen,
  Star,
  ArrowUpDown,
  ScanBarcode,
  Plus,
  X,
  Layers,
  HandHeart,
  RotateCcw,
  User,
} from 'lucide-react';
import {
  Book,
  Bookshelf,
  CatalogLayout,
  GroupOption,
  LoanRecord,
  ReadStatus,
  SortOption,
} from '../types';
import {
  getActiveLoan,
  getLocationCode,
  getReadStatusMeta,
  isLoanOverdue,
  normalizeForSort,
  normalizeText,
} from '../utils/location';
import { BookCover } from './BookCover';

interface CatalogViewProps {
  books: Book[];
  shelves: Bookshelf[];
  loans: LoanRecord[];
  currentUserId?: string;
  currentUserName?: string;
  shelfOwners?: Record<string, string>;
  onSelectBook: (book: Book) => void;
  onLocateBook: (book: Book) => void;
  onChangeReadStatus: (bookId: string, status: ReadStatus) => void;
  onOpenLend: (book: Book) => void;
  onReturnLoan: (loanId: string) => void;
  onOpenScanner: () => void;
  onOpenAddBook: () => void;
}

type StatusFilter = 'todos' | 'lido' | 'lendo' | 'nao_lido' | 'fila' | 'emprestado' | 'atrasado';

export const CatalogView: React.FC<CatalogViewProps> = ({
  books,
  shelves,
  loans,
  currentUserId,
  currentUserName,
  shelfOwners,
  onSelectBook,
  onLocateBook,
  onChangeReadStatus,
  onOpenLend,
  onReturnLoan,
  onOpenScanner,
  onOpenAddBook,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('todos');
  const [shelfFilter, setShelfFilter] = useState<string>('todas');
  const [genreFilter, setGenreFilter] = useState<string>('todos');
  const [sortBy, setSortBy] = useState<SortOption>('titulo_asc');
  const [groupBy, setGroupBy] = useState<GroupOption>('nenhum');
  const [layout, setLayout] = useState<CatalogLayout>('grid');

  const getBookOwnerLabel = (book: Book): string => {
    const shelf = shelves.find((s) => s.id === book.shelfId);
    const ownerId =
      (book as Book & { ownerId?: string }).ownerId ||
      (shelf as (Bookshelf & { ownerId?: string }) | undefined)?.ownerId ||
      shelfOwners?.[book.shelfId];

    if (!ownerId) return currentUserName || 'Meu acervo';
    if (currentUserId && ownerId === currentUserId) {
      return currentUserName || 'Você';
    }
    return ownerId;
  };

  const genres = useMemo(() => {
    const set = new Set<string>();
    books.forEach((b) => {
      if (b.genre) set.add(b.genre);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [books]);

  const counts = useMemo(() => {
    let lido = 0;
    let lendo = 0;
    let nao_lido = 0;
    let emprestado = 0;
    let atrasado = 0;
    books.forEach((b) => {
      if (b.readStatus === 'lido') lido++;
      if (b.readStatus === 'lendo') lendo++;
      if (b.readStatus === 'nao_lido') nao_lido++;
      const loan = getActiveLoan(b.id, loans);
      if (loan) {
        emprestado++;
        if (isLoanOverdue(loan)) atrasado++;
      }
    });
    return { todos: books.length, lido, lendo, nao_lido, emprestado, atrasado };
  }, [books, loans]);

  const filteredAndSorted = useMemo(() => {
    const q = normalizeText(search.trim());
    const shelfMap = new Map(shelves.map((s) => [s.id, s]));

    const filtered = books.filter((b) => {
      const loan = getActiveLoan(b.id, loans);
      if (statusFilter === 'lido' && b.readStatus !== 'lido') return false;
      if (statusFilter === 'lendo' && b.readStatus !== 'lendo') return false;
      if (statusFilter === 'nao_lido' && b.readStatus !== 'nao_lido') return false;
      if (statusFilter === 'fila' && b.readStatus !== 'nao_lido' && b.readStatus !== 'lendo') return false;
      if (statusFilter === 'emprestado' && !loan) return false;
      if (statusFilter === 'atrasado' && (!loan || !isLoanOverdue(loan))) return false;
      if (shelfFilter !== 'todas' && b.shelfId !== shelfFilter) return false;
      if (genreFilter !== 'todos' && b.genre !== genreFilter) return false;

      if (!q) return true;
      const shelf = shelfMap.get(b.shelfId);
      const loc = getLocationCode(b, shelves);
      const haystack = normalizeText(
        [
          b.title,
          b.subtitle,
          b.author,
          b.isbn,
          b.publisher,
          b.genre,
          loc,
          shelf?.name,
          shelf?.room,
          getBookOwnerLabel(b),
          loan?.borrowerName,
        ]
          .filter(Boolean)
          .join(' ')
      );
      return haystack.includes(q);
    });

    const sorted = [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'titulo_asc':
          return normalizeForSort(a.title).localeCompare(normalizeForSort(b.title), 'pt-BR');
        case 'titulo_desc':
          return normalizeForSort(b.title).localeCompare(normalizeForSort(a.title), 'pt-BR');
        case 'autor_asc': {
          const cmp = a.author.localeCompare(b.author, 'pt-BR');
          return cmp !== 0
            ? cmp
            : normalizeForSort(a.title).localeCompare(normalizeForSort(b.title), 'pt-BR');
        }
        case 'localizacao': {
          const sa = shelfMap.get(a.shelfId)?.code || 'ZZZ';
          const sb = shelfMap.get(b.shelfId)?.code || 'ZZZ';
          if (sa !== sb) return sa.localeCompare(sb, 'pt-BR');
          if (a.shelfLevel !== b.shelfLevel) return a.shelfLevel - b.shelfLevel;
          return a.position - b.position;
        }
        case 'recentes':
          return b.createdAt.localeCompare(a.createdAt);
        case 'paginas_desc':
          return (b.pages || 0) - (a.pages || 0);
        case 'ano_desc':
          return (b.year || 0) - (a.year || 0);
        default:
          return 0;
      }
    });

    return sorted;
  }, [books, shelves, loans, search, statusFilter, shelfFilter, genreFilter, sortBy]);

  const groups = useMemo(() => {
    if (groupBy === 'nenhum') {
      return [{ key: 'all', title: '', items: filteredAndSorted }];
    }
    const map = new Map<string, Book[]>();
    filteredAndSorted.forEach((b) => {
      let key = '';
      if (groupBy === 'autor') key = b.author;
      else if (groupBy === 'estante') {
        const shelf = shelves.find((s) => s.id === b.shelfId);
        key = shelf ? `${shelf.code} — ${shelf.name} (P${b.shelfLevel})` : 'Sem estante';
      } else if (groupBy === 'status') {
        key = getReadStatusMeta(b.readStatus).label;
      } else if (groupBy === 'genero') {
        key = b.genre || 'Geral';
      }
      const list = map.get(key) || [];
      list.push(b);
      map.set(key, list);
    });
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b, 'pt-BR'))
      .map(([key, items]) => ({ key, title: key, items }));
  }, [filteredAndSorted, groupBy, shelves]);

  const filterChips: { id: StatusFilter; label: string; count: number; alert?: boolean }[] = [
    { id: 'todos', label: 'Todos', count: counts.todos },
    { id: 'lido', label: 'Lidos', count: counts.lido },
    { id: 'lendo', label: 'Lendo', count: counts.lendo },
    { id: 'nao_lido', label: 'Não lidos', count: counts.nao_lido },
    { id: 'emprestado', label: 'Emprestados', count: counts.emprestado },
    { id: 'atrasado', label: 'Atrasados', count: counts.atrasado, alert: counts.atrasado > 0 },
  ];

  const renderGrid = (items: Book[]) => (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-5">
      {items.map((book) => {
        const loan = getActiveLoan(book.id, loans);
        const overdue = loan ? isLoanOverdue(loan) : false;
        const meta = getReadStatusMeta(book.readStatus);
        const loc = getLocationCode(book, shelves);

        return (
          <article
            key={book.id}
            onClick={() => onSelectBook(book)}
            className="group bg-[#FFFDF9] border border-[#E2D9C9] hover:border-[#B85C38]/60 rounded-xl p-2.5 sm:p-3 flex flex-col gap-2 sm:gap-2.5 min-w-0 transition-all hover:-translate-y-0.5 hover:shadow-md cursor-pointer"
          >
            {/* Top metadata strip above cover (keeps cover art unobstructed) */}
            <div className="flex items-center justify-between gap-1 min-w-0 flex-wrap">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onLocateBook(book);
                }}
                title="Localizar na estante visual"
                className="px-1.5 py-0.5 rounded bg-[#F6F2EA] hover:bg-[#24473A] text-[#24473A] hover:text-[#FAF6EE] border border-[#E2D9C9] font-mono text-[10px] font-semibold transition-colors flex items-center gap-0.5 sm:gap-1 max-w-full truncate cursor-pointer"
              >
                <MapPin className="w-2.5 h-2.5 shrink-0" />
                <span className="truncate">{loc}</span>
              </button>
              {loan ? (
                <span
                  className={`px-1.5 py-0.5 rounded text-[9px] font-semibold flex items-center gap-0.5 shrink-0 ${
                    overdue
                      ? 'bg-[#FBE9E7] text-[#9A2E26]'
                      : 'bg-[#F7EFE0] text-[#875813]'
                  }`}
                  title={`Emprestado para ${loan.borrowerName}`}
                >
                  {overdue ? (
                    <AlertCircle className="w-2.5 h-2.5 shrink-0" />
                  ) : (
                    <Clock className="w-2.5 h-2.5 shrink-0" />
                  )}
                  <span>{overdue ? 'Atrasado' : 'Emprest.'}</span>
                </span>
              ) : (
                book.rating ? (
                  <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[#875813] shrink-0">
                    <Star className="w-3 h-3 fill-[#C48A3A] text-[#C48A3A]" />
                    {book.rating}
                  </span>
                ) : null
              )}
            </div>

            <div className="relative">
              <BookCover book={book} />
            </div>

            <div className="flex-1 flex flex-col min-w-0">
              <h3 className="font-display font-semibold text-sm leading-snug text-[#1D221F] group-hover:text-[#97482A] transition-colors line-clamp-2">
                {book.title}
              </h3>
              <p className="text-xs text-[#767E78] truncate mt-0.5">{book.author}</p>
              <p className="inline-flex items-center gap-1 text-[10px] text-[#5B635E] truncate mt-1" title={`Proprietário: ${getBookOwnerLabel(book)}`}>
                <User className="w-3 h-3 shrink-0 text-[#8B7D6B]" />
                <span className="truncate">{getBookOwnerLabel(book)}</span>
              </p>

              <div className="mt-auto pt-2 flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${meta.bg} ${meta.text}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                  {meta.label}
                </span>
                {loan && (
                  <span className="text-[10px] text-[#767E78] truncate max-w-[90px]" title={loan.borrowerName}>
                    {loan.borrowerName.split(' ')[0]}
                  </span>
                )}
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );

  const renderList = (items: Book[]) => (
    <div className="space-y-2.5">
      {items.map((book) => {
        const loan = getActiveLoan(book.id, loans);
        const overdue = loan ? isLoanOverdue(loan) : false;
        const meta = getReadStatusMeta(book.readStatus);
        const loc = getLocationCode(book, shelves);

        return (
          <article
            key={book.id}
            onClick={() => onSelectBook(book)}
            className="bg-[#FFFDF9] border border-[#E2D9C9] hover:border-[#B85C38]/50 rounded-xl p-3 sm:p-3.5 flex items-start sm:items-center gap-3 sm:gap-4 transition-all hover:shadow-sm cursor-pointer"
          >
            <BookCover book={book} size="sm" className="shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <h3 className="font-display font-semibold text-sm sm:text-base text-[#1D221F] max-w-full truncate">
                  {book.title}
                </h3>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${meta.bg} ${meta.text}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                  {meta.label}
                </span>
                {loan && (
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      overdue ? 'bg-[#FBE9E7] text-[#9A2E26]' : 'bg-[#F7EFE0] text-[#875813]'
                    }`}
                  >
                    {overdue ? <AlertCircle className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                    {overdue ? `Atrasado · ${loan.borrowerName}` : `Com ${loan.borrowerName}`}
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-[#4B534E] truncate">{book.author}</p>
              <div className="flex flex-wrap items-center gap-x-2 sm:gap-x-3 gap-y-0.5 mt-1 text-[11px] text-[#767E78]">
                <span className="inline-flex items-center gap-1 font-medium text-[#4B534E]">
                  <User className="w-3 h-3 text-[#8B7D6B] shrink-0" />
                  {getBookOwnerLabel(book)}
                </span>
                <span>• {book.genre}</span>
                {book.year && <span>• {book.year}</span>}
                {book.pages && <span>• {book.pages} págs.</span>}
                <span className="font-mono break-all">• {book.isbn}</span>
              </div>
              {/* Mobile location + quick action row */}
              <div className="flex sm:hidden items-center flex-wrap gap-2 mt-2.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onLocateBook(book);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#F6F2EA] border border-[#E2D9C9] text-[#24473A] font-mono text-[11px] font-medium cursor-pointer"
                >
                  <MapPin className="w-3 h-3 text-[#B85C38]" />
                  {loc}
                </button>
                {loan ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onReturnLoan(loan.id);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#24473A] text-white text-[11px] font-medium cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Devolver
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenLend(book);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#D8CEBC] bg-white text-[#4B534E] text-[11px] font-medium cursor-pointer"
                  >
                    <HandHeart className="w-3 h-3" />
                    Emprestar
                  </button>
                )}
              </div>
            </div>

            <div className="hidden sm:flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onLocateBook(book);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F6F2EA] hover:bg-[#E3ECE7] border border-[#E2D9C9] text-[#24473A] font-mono text-xs font-medium transition-colors cursor-pointer"
                title="Localizar na estante"
              >
                <MapPin className="w-3.5 h-3.5 text-[#B85C38]" />
                {loc}
              </button>
              {loan ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onReturnLoan(loan.id);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#24473A] hover:bg-[#1B362C] text-white text-xs font-medium cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Devolver
                </button>
              ) : (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenLend(book);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D8CEBC] hover:bg-[#F6F2EA] text-[#4B534E] text-xs font-medium cursor-pointer"
                >
                  <HandHeart className="w-3 h-3" />
                  Emprestar
                </button>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );

  const renderTable = (items: Book[]) => (
    <div className="bg-[#FFFDF9] border border-[#E2D9C9] rounded-xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-[13px]">
          <thead>
            <tr className="bg-[#FBF7F0] border-b border-[#E2D9C9] text-[10px] uppercase tracking-wider text-[#767E78]">
              <th className="py-2.5 px-3 font-semibold">Título</th>
              <th className="py-2.5 px-3 font-semibold">Autor</th>
              <th className="py-2.5 px-3 font-semibold">Proprietário</th>
              <th className="py-2.5 px-3 font-semibold">Local</th>
              <th className="py-2.5 px-3 font-semibold">Leitura</th>
              <th className="py-2.5 px-3 font-semibold">Situação</th>
              <th className="py-2.5 px-3 font-semibold">ISBN</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE9DE]">
            {items.map((book) => {
              const loan = getActiveLoan(book.id, loans);
              const overdue = loan ? isLoanOverdue(loan) : false;
              const loc = getLocationCode(book, shelves);
              return (
                <tr
                  key={book.id}
                  onClick={() => onSelectBook(book)}
                  className="hover:bg-[#FBF7F0] transition-colors cursor-pointer"
                >
                  <td className="py-2.5 px-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2 h-5 rounded-sm shrink-0"
                        style={{ backgroundColor: book.spineColor }}
                      />
                      <span className="font-display font-semibold text-[#1D221F] truncate max-w-[180px] lg:max-w-[230px]">
                        {book.title}
                      </span>
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-[#4B534E] truncate max-w-[140px] lg:max-w-[170px]">
                    {book.author}
                  </td>
                  <td className="py-2.5 px-3 text-[#4B534E] truncate max-w-[140px]" title={getBookOwnerLabel(book)}>
                    {getBookOwnerLabel(book)}
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onLocateBook(book);
                      }}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#EFE9DE] hover:bg-[#E3ECE7] font-mono text-[11px] text-[#24473A] font-medium cursor-pointer"
                    >
                      <MapPin className="w-3 h-3 text-[#B85C38] shrink-0" />
                      {loc}
                    </button>
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                    <select
                      value={book.readStatus}
                      onChange={(e) => onChangeReadStatus(book.id, e.target.value as ReadStatus)}
                      className="text-[11px] px-1.5 py-1 rounded-md border border-[#E2D9C9] bg-white text-[#1D221F] cursor-pointer"
                    >
                      <option value="lido">Lido</option>
                      <option value="lendo">Lendo</option>
                      <option value="nao_lido">Não lido</option>
                    </select>
                  </td>
                  <td className="py-2.5 px-3 text-xs truncate max-w-[145px]">
                    {loan ? (
                      <span
                        className={`inline-flex items-center gap-1 font-medium truncate ${
                          overdue ? 'text-[#9A2E26]' : 'text-[#875813]'
                        }`}
                        title={`${overdue ? 'Atrasado' : 'Emprestado'} (${loan.borrowerName})`}
                      >
                        {overdue ? 'Atrasado' : 'Emprestado'} · {loan.borrowerName.split(' ')[0]}
                      </span>
                    ) : (
                      <span className="text-[#24473A]">Na estante</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-[#767E78] whitespace-nowrap">
                    {book.isbn}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Compact Stats Strip (clickable filters) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={() => setStatusFilter('todos')}
          aria-pressed={statusFilter === 'todos'}
          className={`text-left bg-[#FFFDF9] border rounded-xl px-3 py-2.5 sm:px-4 sm:py-3 flex items-center justify-between gap-2 min-w-0 transition-all cursor-pointer hover:border-[#24473A]/40 ${
            statusFilter === 'todos'
              ? 'border-[#24473A] ring-2 ring-[#24473A]/15 shadow-xs'
              : 'border-[#E2D9C9]'
          }`}
        >
          <div className="min-w-0">
            <p className="text-[10px] sm:text-[11px] uppercase tracking-wider text-[#767E78] font-medium truncate">Total no acervo</p>
            <p className="font-display text-xl sm:text-2xl font-semibold text-[#1D221F] mt-0.5">{counts.todos}</p>
          </div>
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-[#EFE9DE] text-[#24473A] flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('lido')}
          aria-pressed={statusFilter === 'lido'}
          className={`text-left bg-[#FFFDF9] border rounded-xl px-3 py-2.5 sm:px-4 sm:py-3 flex items-center justify-between gap-2 min-w-0 transition-all cursor-pointer hover:border-[#24473A]/40 ${
            statusFilter === 'lido'
              ? 'border-[#24473A] ring-2 ring-[#24473A]/15 shadow-xs'
              : 'border-[#E2D9C9]'
          }`}
        >
          <div className="min-w-0">
            <p className="text-[10px] sm:text-[11px] uppercase tracking-wider text-[#767E78] font-medium truncate">Livros lidos</p>
            <p className="font-display text-xl sm:text-2xl font-semibold text-[#24473A] mt-0.5 flex flex-wrap items-baseline gap-x-1">
              <span>{counts.lido}</span>
              <span className="text-[11px] sm:text-xs font-sans font-normal text-[#767E78]">
                ({counts.todos ? Math.round((counts.lido / counts.todos) * 100) : 0}%)
              </span>
            </p>
          </div>
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-[#E3ECE7] text-[#24473A] flex items-center justify-center shrink-0">
            <Star className="w-4 h-4" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('fila')}
          aria-pressed={statusFilter === 'fila' || statusFilter === 'nao_lido'}
          className={`text-left bg-[#FFFDF9] border rounded-xl px-3 py-2.5 sm:px-4 sm:py-3 flex items-center justify-between gap-2 min-w-0 transition-all cursor-pointer hover:border-[#875813]/40 ${
            statusFilter === 'fila' || statusFilter === 'nao_lido'
              ? 'border-[#875813] ring-2 ring-[#875813]/15 shadow-xs'
              : 'border-[#E2D9C9]'
          }`}
        >
          <div className="min-w-0">
            <p className="text-[10px] sm:text-[11px] uppercase tracking-wider text-[#767E78] font-medium truncate">Não lidos / Fila</p>
            <p className="font-display text-xl sm:text-2xl font-semibold text-[#4B534E] mt-0.5">
              {counts.nao_lido + counts.lendo}
            </p>
          </div>
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-[#F7EFE0] text-[#875813] flex items-center justify-center shrink-0">
            <Layers className="w-4 h-4" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('emprestado')}
          aria-pressed={statusFilter === 'emprestado' || statusFilter === 'atrasado'}
          className={`text-left bg-[#FFFDF9] border rounded-xl px-3 py-2.5 sm:px-4 sm:py-3 flex items-center justify-between gap-2 min-w-0 transition-all cursor-pointer hover:border-[#B85C38]/40 ${
            statusFilter === 'emprestado' || statusFilter === 'atrasado'
              ? 'border-[#B85C38] ring-2 ring-[#B85C38]/15 shadow-xs'
              : 'border-[#E2D9C9]'
          }`}
        >
          <div className="min-w-0">
            <p className="text-[10px] sm:text-[11px] uppercase tracking-wider text-[#767E78] font-medium truncate">Emprestados</p>
            <p className="font-display text-xl sm:text-2xl font-semibold text-[#B85C38] mt-0.5 flex flex-wrap items-baseline gap-x-1">
              <span>{counts.emprestado}</span>
              {counts.atrasado > 0 && (
                <span className="text-[10px] sm:text-[11px] font-sans font-semibold text-[#9A2E26]">
                  ({counts.atrasado} atras.)
                </span>
              )}
            </p>
          </div>
          <div
            className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center shrink-0 ${
              counts.atrasado > 0 ? 'bg-[#FBE9E7] text-[#9A2E26]' : 'bg-[#B85C38]/12 text-[#B85C38]'
            }`}
          >
            <Clock className="w-4 h-4" />
          </div>
        </button>
      </div>

      {/* Search & Controls Panel */}
      <div className="bg-[#FFFDF9] border border-[#E2D9C9] rounded-2xl p-3 sm:p-4 space-y-3 sm:space-y-3.5 shadow-xs">
        <div className="flex flex-col lg:flex-row gap-2.5 sm:gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[#767E78] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar título, autor, ISBN ou local..."
              className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-[#D8CEBC] bg-[#FBF7F0] focus:bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/25 focus:border-[#24473A] transition-colors"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="p-1 rounded-md hover:bg-[#EFE9DE] text-[#767E78] absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer"
                aria-label="Limpar busca"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 min-w-0">
            {/* Shelf filter */}
            <select
              value={shelfFilter}
              onChange={(e) => setShelfFilter(e.target.value)}
              className="w-full sm:w-auto min-w-0 px-2.5 sm:px-3 py-2.5 rounded-xl border border-[#D8CEBC] bg-white text-xs font-medium text-[#1D221F] focus:outline-none cursor-pointer"
              aria-label="Filtrar por estante"
            >
              <option value="todas">Todas as estantes</option>
              {shelves.map((s) => (
                <option key={s.id} value={s.id}>
                  Estante {s.code} — {s.name}
                </option>
              ))}
            </select>

            {/* Genre filter */}
            <select
              value={genreFilter}
              onChange={(e) => setGenreFilter(e.target.value)}
              className="w-full sm:w-auto min-w-0 px-2.5 sm:px-3 py-2.5 rounded-xl border border-[#D8CEBC] bg-white text-xs font-medium text-[#1D221F] focus:outline-none cursor-pointer"
              aria-label="Filtrar por gênero"
            >
              <option value="todos">Todos os gêneros</option>
              {genres.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>

            {/* Sort select */}
            <div className="w-full sm:w-auto min-w-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[#D8CEBC] bg-white">
              <ArrowUpDown className="w-3.5 h-3.5 text-[#767E78] shrink-0" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="flex-1 min-w-0 text-xs font-medium text-[#1D221F] bg-transparent focus:outline-none py-1 cursor-pointer"
                aria-label="Ordenar por"
              >
                <option value="titulo_asc">Ordem alfabética (A–Z)</option>
                <option value="titulo_desc">Ordem alfabética (Z–A)</option>
                <option value="autor_asc">Por autor (A–Z)</option>
                <option value="localizacao">Localização na estante</option>
                <option value="recentes">Mais recentes</option>
                <option value="paginas_desc">Mais páginas</option>
                <option value="ano_desc">Ano (mais novo)</option>
              </select>
            </div>

            {/* Group select */}
            <select
              value={groupBy}
              onChange={(e) => setGroupBy(e.target.value as GroupOption)}
              className="w-full sm:w-auto min-w-0 px-2.5 sm:px-3 py-2.5 rounded-xl border border-[#D8CEBC] bg-white text-xs font-medium text-[#1D221F] focus:outline-none cursor-pointer"
              aria-label="Agrupar por"
            >
              <option value="nenhum">Sem agrupamento</option>
              <option value="autor">Agrupar por Autor</option>
              <option value="estante">Agrupar por Estante</option>
              <option value="status">Agrupar por Leitura</option>
              <option value="genero">Agrupar por Gênero</option>
            </select>
          </div>
        </div>

        {/* Bottom row: Status chips + layout switch */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-[#EFE9DE]">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 sm:flex-wrap sm:overflow-visible -mx-0.5 px-0.5">
            {filterChips.map((chip) => {
              const active = statusFilter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setStatusFilter(chip.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? chip.alert
                        ? 'bg-[#B4372F] text-white'
                        : 'bg-[#24473A] text-white'
                      : chip.alert
                        ? 'bg-[#FBE9E7] text-[#9A2E26] hover:bg-[#F5D6D2]'
                        : 'bg-[#F6F2EA] text-[#4B534E] hover:bg-[#EAE2D3]'
                  }`}
                >
                  <span>{chip.label}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                      active ? 'bg-white/20 text-white' : 'bg-white text-[#4B534E]'
                    }`}
                  >
                    {chip.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F6F2EA] border border-[#E2D9C9] self-end sm:self-auto shrink-0">
            {(
              [
                { id: 'grid', icon: LayoutGrid, label: 'Capas' },
                { id: 'list', icon: List, label: 'Lista' },
                { id: 'table', icon: Table2, label: 'Tabela' },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLayout(opt.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    layout === opt.id
                      ? 'bg-white text-[#1D221F] shadow-xs'
                      : 'text-[#767E78] hover:text-[#1D221F]'
                  }`}
                  title={`Visualização em ${opt.label}`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Results count */}
      <div className="flex items-center justify-between text-xs text-[#767E78] px-1">
        <span>
          Exibindo <strong className="text-[#1D221F]">{filteredAndSorted.length}</strong> de{' '}
          {books.length} livro{books.length !== 1 ? 's' : ''}
        </span>
        {(search || statusFilter !== 'todos' || shelfFilter !== 'todas' || genreFilter !== 'todos') && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setStatusFilter('todos');
              setShelfFilter('todas');
              setGenreFilter('todos');
            }}
            className="text-[#B85C38] hover:underline font-medium cursor-pointer"
          >
            Limpar filtros
          </button>
        )}
      </div>

      {/* Book listing */}
      {filteredAndSorted.length === 0 ? (
        <div className="bg-[#FFFDF9] border border-dashed border-[#D8CEBC] rounded-2xl p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#EFE9DE] text-[#767E78] flex items-center justify-center mx-auto">
            <BookOpen className="w-6 h-6" />
          </div>
          <h3 className="font-display text-lg font-semibold text-[#1D221F]">
            Nenhum livro encontrado
          </h3>
          <p className="text-sm text-[#767E78] max-w-sm mx-auto">
            Tente ajustar a pesquisa ou os filtros, ou adicione um novo livro usando o scanner de código de barras.
          </p>
          <div className="flex items-center justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={onOpenScanner}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#D8CEBC] bg-white hover:bg-[#F6F2EA] text-sm font-medium text-[#1D221F] cursor-pointer"
            >
              <ScanBarcode className="w-4 h-4 text-[#B85C38]" />
              Escanear ISBN
            </button>
            <button
              type="button"
              onClick={onOpenAddBook}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#B85C38] hover:bg-[#97482A] text-white text-sm font-medium cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Novo livro
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {groups.map((group) => (
            <section key={group.key} className="space-y-3">
              {group.title && (
                <div className="flex items-center gap-3">
                  <h2 className="font-display text-lg font-semibold text-[#1D221F]">
                    {group.title}
                  </h2>
                  <span className="px-2 py-0.5 rounded-full bg-[#EFE9DE] text-[11px] font-mono text-[#4B534E]">
                    {group.items.length}
                  </span>
                  <div className="flex-1 h-px bg-[#E2D9C9]" />
                </div>
              )}
              {layout === 'grid' && renderGrid(group.items)}
              {layout === 'list' && renderList(group.items)}
              {layout === 'table' && renderTable(group.items)}
            </section>
          ))}
        </div>
      )}
    </div>
  );
};

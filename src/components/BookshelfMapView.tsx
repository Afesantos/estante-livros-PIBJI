import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  MapPin,
  Plus,
  Search,
  Sparkles,
  Tag,
  X,
  Pencil,
  Trash2,
  ArrowDownAZ,
  User,
  Navigation,
  Check,
} from 'lucide-react';
import { Book, Bookshelf, LoanRecord } from '../types';
import {
  getActiveLoan,
  getLocationCode,
  getReadStatusMeta,
  isLoanOverdue,
  normalizeText,
} from '../utils/location';

interface BookshelfMapViewProps {
  shelves: Bookshelf[];
  books: Book[];
  loans: LoanRecord[];
  highlightedBookId: string | null;
  onClearHighlight: () => void;
  onSelectBook: (book: Book) => void;
  onSaveShelf: (shelf: Omit<Bookshelf, 'id'>, existingId?: string) => void;
  onDeleteShelf: (shelfId: string) => void;
  onReorganizeShelf: (shelfId: string, mode: 'titulo' | 'autor') => void;
  onPrintShelfLabels: (shelfId: string) => void;
}

const SHELF_ACCENTS = ['#24473A', '#B85C38', '#2C4259', '#6E5849', '#4A3856', '#8C6239'];

export const BookshelfMapView: React.FC<BookshelfMapViewProps> = ({
  shelves,
  books,
  loans,
  highlightedBookId,
  onClearHighlight,
  onSelectBook,
  onSaveShelf,
  onDeleteShelf,
  onReorganizeShelf,
  onPrintShelfLabels,
}) => {
  const [finderQuery, setFinderQuery] = useState('');
  const [shelfModalOpen, setShelfModalOpen] = useState(false);
  const [editingShelf, setEditingShelf] = useState<Bookshelf | null>(null);
  const [reorganizedMsg, setReorganizedMsg] = useState<string | null>(null);

  // Shelf form state
  const [sCode, setSCode] = useState('');
  const [sName, setSName] = useState('');
  const [sRoom, setSRoom] = useState('');
  const [sLevels, setSLevels] = useState(3);
  const [sColor, setSColor] = useState(SHELF_ACCENTS[0]);
  const [sDesc, setSDesc] = useState('');
  const [sLabels, setSLabels] = useState<Record<number, string>>({});

  const spineRefs = useRef<Map<string, HTMLButtonElement | null>>(new Map());

  const highlightedBook = useMemo(
    () => books.find((b) => b.id === highlightedBookId) || null,
    [books, highlightedBookId]
  );

  useEffect(() => {
    if (highlightedBookId) {
      const el = spineRefs.current.get(highlightedBookId);
      if (el) {
        setTimeout(() => {
          el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
        }, 120);
      }
    }
  }, [highlightedBookId]);

  const matchingBookIds = useMemo(() => {
    const q = normalizeText(finderQuery.trim());
    if (!q) return new Set<string>();
    const ids = new Set<string>();
    books.forEach((b) => {
      const hay = normalizeText(`${b.title} ${b.author} ${b.isbn} ${b.genre}`);
      if (hay.includes(q)) ids.add(b.id);
    });
    return ids;
  }, [books, finderQuery]);

  const openNewShelf = () => {
    setEditingShelf(null);
    const nextLetter = String.fromCharCode(65 + (shelves.length % 26));
    setSCode(nextLetter);
    setSName('');
    setSRoom('');
    setSLevels(3);
    setSColor(SHELF_ACCENTS[shelves.length % SHELF_ACCENTS.length]);
    setSDesc('');
    setSLabels({});
    setShelfModalOpen(true);
  };

  const openEditShelf = (shelf: Bookshelf) => {
    setEditingShelf(shelf);
    setSCode(shelf.code);
    setSName(shelf.name);
    setSRoom(shelf.room);
    setSLevels(shelf.levels);
    setSColor(shelf.accentColor);
    setSDesc(shelf.description || '');
    setSLabels({ ...(shelf.shelfLabels || {}) });
    setShelfModalOpen(true);
  };

  const handleSaveShelfForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sName.trim() || !sCode.trim()) return;
    onSaveShelf(
      {
        code: sCode.trim().toUpperCase(),
        name: sName.trim(),
        room: sRoom.trim() || 'Ambiente principal',
        levels: Math.max(1, Math.min(8, sLevels)),
        accentColor: sColor,
        description: sDesc.trim() || undefined,
        shelfLabels: sLabels,
      },
      editingShelf?.id
    );
    setShelfModalOpen(false);
  };

  const handleOrganize = (shelfId: string, mode: 'titulo' | 'autor', shelfName: string) => {
    onReorganizeShelf(shelfId, mode);
    setReorganizedMsg(
      `${shelfName} reordenada por ${mode === 'titulo' ? 'ordem alfabética (título)' : 'autor'}!`
    );
    setTimeout(() => setReorganizedMsg(null), 3200);
  };

  return (
    <div className="space-y-6">
      {/* Locator Top Bar */}
      <div className="bg-[#FFFDF9] border border-[#E2D9C9] rounded-2xl p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 shadow-xs">
        <div className="relative flex-1 max-w-xl">
          <Search className="w-4 h-4 text-[#767E78] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={finderQuery}
            onChange={(e) => setFinderQuery(e.target.value)}
            placeholder="Encontrar livro na estante (digite título, autor ou ISBN)..."
            className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-[#D8CEBC] bg-[#FBF7F0] focus:bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#B85C38]/30 focus:border-[#B85C38]"
          />
          {finderQuery && (
            <button
              type="button"
              onClick={() => setFinderQuery('')}
              className="p-1 rounded-md hover:bg-[#EFE9DE] text-[#767E78] absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {finderQuery && (
          <div className="flex items-center justify-end">
            <span className="text-xs font-medium text-[#24473A] bg-[#E3ECE7] px-3 py-1.5 rounded-full">
              {matchingBookIds.size} encontrado{matchingBookIds.size !== 1 ? 's' : ''}
            </span>
          </div>
        )}
      </div>

      {/* Feedback Toast */}
      {reorganizedMsg && (
        <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#E3ECE7] border border-[#BFD2C8] text-[#1E4636] text-xs font-medium">
          <Check className="w-4 h-4" />
          {reorganizedMsg}
        </div>
      )}

      {/* Highlighted Book Beacon */}
      {highlightedBook && (
        <div className="rounded-2xl border-2 border-[#B85C38] bg-[#FFF8F2] p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-md">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#B85C38] text-white flex items-center justify-center shrink-0">
              <Navigation className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#97482A]">
                Localização destacada
              </div>
              <h3 className="font-display text-lg font-semibold text-[#1D221F] leading-tight">
                {highlightedBook.title}
              </h3>
              <p className="text-sm text-[#4B534E]">
                Estante{' '}
                <strong className="font-mono text-[#24473A]">
                  {getLocationCode(highlightedBook, shelves)}
                </strong>{' '}
                — {shelves.find((s) => s.id === highlightedBook.shelfId)?.name} (Prateleira{' '}
                {highlightedBook.shelfLevel}, posição {highlightedBook.position})
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 self-end sm:self-center">
            <button
              type="button"
              onClick={() => onSelectBook(highlightedBook)}
              className="px-3 py-1.5 rounded-lg bg-[#1D221F] text-white text-xs font-medium cursor-pointer"
            >
              Ver detalhes
            </button>
            <button
              type="button"
              onClick={onClearHighlight}
              className="p-1.5 rounded-lg hover:bg-[#EFE9DE] text-[#4B534E] cursor-pointer"
              aria-label="Fechar destaque"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#4B534E] px-1">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#245A45]" />
          Lido
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#C48A3A]" />
          Lendo
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#8E958F]" />
          Não lido
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="px-1.5 py-0.5 rounded border border-dashed border-[#B85C38] text-[#B85C38] font-medium">
            E
          </span>
          Emprestado (vaga reservada na estante)
        </span>
        <span className="text-[#767E78] ml-auto hidden sm:inline">
          Clique em qualquer lombada para abrir detalhes, emprestar ou editar
        </span>
      </div>

      {/* Physical Bookshelves */}
      <div className="space-y-8">
        {shelves.length === 0 && (
          <div className="bg-[#FFFDF9] border border-dashed border-[#D8CEBC] rounded-2xl p-8 text-center space-y-3">
            <p className="text-sm text-[#4B534E]">Nenhuma estante cadastrada ainda.</p>
            <button
              type="button"
              onClick={openNewShelf}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#24473A] hover:bg-[#1B362C] text-white text-xs font-medium cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Nova estante
            </button>
          </div>
        )}
        {shelves.map((shelf) => {
          const shelfBooks = books.filter((b) => b.shelfId === shelf.id);
          const levels = Array.from({ length: shelf.levels }, (_, i) => i + 1);

          return (
            <section
              key={shelf.id}
              className="bg-[#FFFDF9] border border-[#DFD4C2] rounded-2xl overflow-hidden shadow-sm"
            >
              {/* Shelf Header */}
              <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-[#E2D9C9] bg-[#FBF7F0] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl text-[#FAF6EE] font-mono font-bold text-base sm:text-lg flex items-center justify-center shrink-0 shadow-xs"
                    style={{ backgroundColor: shelf.accentColor }}
                  >
                    {shelf.code}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <h2 className="font-display text-lg sm:text-xl font-semibold text-[#1D221F] break-words">
                        {shelf.name}
                      </h2>
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#EFE9DE] text-[#4B534E]">
                        {shelf.room}
                      </span>
                      <span className="text-[11px] font-mono text-[#767E78]">
                        {shelfBooks.length} livro{shelfBooks.length !== 1 ? 's' : ''} · {shelf.levels}{' '}
                        prateleira{shelf.levels !== 1 ? 's' : ''}
                      </span>
                    </div>
                    {shelf.description && (
                      <p className="text-xs text-[#767E78] mt-0.5">{shelf.description}</p>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleOrganize(shelf.id, 'titulo', shelf.name)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#D8CEBC] hover:bg-[#F6F2EA] text-[11px] font-medium text-[#4B534E] cursor-pointer"
                    title="Reordenar posições A-Z em cada prateleira"
                  >
                    <ArrowDownAZ className="w-3.5 h-3.5" />
                    A–Z
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOrganize(shelf.id, 'autor', shelf.name)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#D8CEBC] hover:bg-[#F6F2EA] text-[11px] font-medium text-[#4B534E] cursor-pointer"
                    title="Reordenar posições por autor em cada prateleira"
                  >
                    <User className="w-3.5 h-3.5" />
                    Autor
                  </button>
                  <button
                    type="button"
                    onClick={() => onPrintShelfLabels(shelf.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#D8CEBC] hover:bg-[#F6F2EA] text-[11px] font-medium text-[#B85C38] cursor-pointer"
                  >
                    <Tag className="w-3.5 h-3.5" />
                    Etiquetas
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditShelf(shelf)}
                    className="p-1.5 rounded-lg hover:bg-[#EFE9DE] text-[#4B534E] cursor-pointer"
                    title="Editar estante"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={openNewShelf}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#24473A] hover:bg-[#1B362C] text-white text-[11px] font-medium cursor-pointer shrink-0"
                    title="Criar nova estante"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Nova estante
                  </button>
                  {shelves.length > 1 && shelfBooks.length === 0 && (
                    <button
                      type="button"
                      onClick={() => onDeleteShelf(shelf.id)}
                      className="p-1.5 rounded-lg hover:bg-[#FBE9E7] text-[#9A2E26] cursor-pointer"
                      title="Excluir estante vazia"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Wooden Cabinet Levels */}
              <div className="p-4 sm:p-5 space-y-5 bg-[#F2EBE0]">
                {levels.map((level) => {
                  const levelBooks = shelfBooks
                    .filter((b) => b.shelfLevel === level)
                    .sort((a, b) => a.position - b.position);
                  const levelLabel = shelf.shelfLabels?.[level];

                  return (
                    <div key={level} className="rounded-xl overflow-hidden border border-[#C8B9A3]">
                      {/* Level header plaque */}
                      <div className="bg-[#E6DCCB] px-3 sm:px-3.5 py-1.5 flex flex-wrap items-center justify-between gap-1.5 text-[11px] border-b border-[#C8B9A3]/70">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono font-semibold px-1.5 py-0.5 rounded bg-[#FFFDF9] text-[#1D221F] border border-[#C8B9A3] shrink-0">
                            {shelf.code} · P{level}
                          </span>
                          <span className="font-medium text-[#4B534E] truncate">
                            {levelLabel || `Prateleira ${level}`}
                          </span>
                        </div>
                        <span className="font-mono text-[#767E78] shrink-0">
                          {levelBooks.length} volume{levelBooks.length !== 1 ? 's' : ''}
                        </span>
                      </div>

                      {/* Spines row */}
                      <div className="shelf-back px-4 pt-6 pb-0 min-h-[168px] flex items-end gap-1.5 overflow-x-auto">
                        {levelBooks.length === 0 ? (
                          <div className="w-full py-10 text-center text-xs text-[#767E78] italic">
                            Prateleira livre — adicione livros em {shelf.code} · P{level}
                          </div>
                        ) : (
                          levelBooks.map((book) => {
                            const loan = getActiveLoan(book.id, loans);
                            const overdue = loan ? isLoanOverdue(loan) : false;
                            const isTarget = highlightedBookId === book.id;
                            const isMatch = matchingBookIds.has(book.id);
                            const hasSearch = finderQuery.trim().length > 0;
                            const dimmed = (hasSearch && !isMatch) || (highlightedBookId && !isTarget && !hasSearch);
                            const statusMeta = getReadStatusMeta(book.readStatus);

                            // Realistic width based on page count and height variation
                            const widthPx = Math.max(
                              30,
                              Math.min(54, Math.round(28 + (book.pages || 240) / 28))
                            );
                            const heightPx = 128 + ((book.title.length * 7) % 24);

                            return (
                              <button
                                key={book.id}
                                type="button"
                                ref={(el) => {
                                  spineRefs.current.set(book.id, el);
                                }}
                                onClick={() => onSelectBook(book)}
                                title={`${book.title} — ${book.author}\nPosição: ${getLocationCode(book, shelves)}${
                                  loan ? `\nEmprestado para ${loan.borrowerName}` : ''
                                }`}
                                className={`group relative shrink-0 rounded-t-[3px] flex flex-col items-center justify-between py-2.5 px-1 transition-all cursor-pointer select-none ${
                                  isTarget
                                    ? 'book-spine-highlight'
                                    : isMatch
                                      ? '-translate-y-2 ring-2 ring-[#B85C38] shadow-lg'
                                      : 'hover:-translate-y-2'
                                } ${loan ? 'border-2 border-dashed' : 'book-spine-shadow'} ${
                                  dimmed ? 'opacity-35 grayscale-[40%]' : 'opacity-100'
                                }`}
                                style={{
                                  width: `${widthPx}px`,
                                  height: `${heightPx}px`,
                                  backgroundColor: loan ? `${book.spineColor}30` : book.spineColor,
                                  borderColor: loan ? (overdue ? '#B4372F' : '#B85C38') : undefined,
                                  color: loan ? '#1D221F' : '#FAF6EE',
                                }}
                              >
                                {/* Position number plaque */}
                                <span
                                  className={`font-mono text-[9px] font-bold leading-none px-1 py-0.5 rounded-xs ${
                                    loan
                                      ? overdue
                                        ? 'bg-[#B4372F] text-white'
                                        : 'bg-[#B85C38] text-white'
                                      : 'bg-black/25 text-[#FAF6EE]/95'
                                  }`}
                                >
                                  {String(book.position).padStart(2, '0')}
                                </span>

                                {/* Vertical Spine Title */}
                                <span
                                  className="text-[10px] font-display font-medium leading-none tracking-tight overflow-hidden whitespace-nowrap text-ellipsis max-h-[82px]"
                                  style={{
                                    writingMode: 'vertical-rl',
                                    transform: 'rotate(180deg)',
                                  }}
                                >
                                  {book.title}
                                </span>

                                {/* Read status indicator dot + loaned marker */}
                                <div className="flex flex-col items-center gap-0.5">
                                  {loan && (
                                    <span className="text-[8px] font-bold uppercase tracking-tighter">
                                      E
                                    </span>
                                  )}
                                  <span
                                    className={`w-2 h-2 rounded-full ring-1 ring-white/50 ${statusMeta.dot}`}
                                    title={statusMeta.label}
                                  />
                                </div>
                              </button>
                            );
                          })
                        )}
                      </div>

                      {/* Wooden plank */}
                      <div className="shelf-plank h-4 w-full" />
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* Add/Edit Shelf Modal */}
      {shelfModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1D221F]/55 backdrop-blur-[2px] p-2.5 sm:p-4 no-print">
          <form
            onSubmit={handleSaveShelfForm}
            className="bg-[#FFFDF9] border border-[#E2D9C9] rounded-2xl shadow-2xl w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 border-b border-[#E2D9C9] bg-[#FBF7F0] shrink-0">
              <h3 className="font-display text-lg font-semibold text-[#1D221F]">
                {editingShelf ? 'Editar estante' : 'Criar nova estante'}
              </h3>
              <button
                type="button"
                onClick={() => setShelfModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[#EFE9DE] text-[#4B534E] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#4B534E] mb-1">Código</label>
                  <input
                    required
                    maxLength={4}
                    value={sCode}
                    onChange={(e) => setSCode(e.target.value.toUpperCase())}
                    placeholder="D"
                    className="w-full px-3 py-2 rounded-lg border border-[#D8CEBC] bg-white font-mono text-sm uppercase"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-[#4B534E] mb-1">
                    Nome da estante
                  </label>
                  <input
                    required
                    value={sName}
                    onChange={(e) => setSName(e.target.value)}
                    placeholder="Ex: Estante do Corredor"
                    className="w-full px-3 py-2 rounded-lg border border-[#D8CEBC] bg-white text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#4B534E] mb-1">Cômodo / Local</label>
                  <input
                    value={sRoom}
                    onChange={(e) => setSRoom(e.target.value)}
                    placeholder="Ex: Sala, Escritório..."
                    className="w-full px-3 py-2 rounded-lg border border-[#D8CEBC] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4B534E] mb-1">
                    Nº de prateleiras
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={8}
                    value={sLevels}
                    onChange={(e) => setSLevels(Math.max(1, Math.min(8, Number(e.target.value))))}
                    className="w-full px-3 py-2 rounded-lg border border-[#D8CEBC] bg-white font-mono text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4B534E] mb-1">
                  Descrição / Categorias
                </label>
                <input
                  value={sDesc}
                  onChange={(e) => setSDesc(e.target.value)}
                  placeholder="O que você guarda nesta estante?"
                  className="w-full px-3 py-2 rounded-lg border border-[#D8CEBC] bg-white text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4B534E] mb-1.5">
                  Cor identificadora (usada nas etiquetas)
                </label>
                <div className="flex gap-2">
                  {SHELF_ACCENTS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setSColor(hex)}
                      className={`w-7 h-7 rounded-md cursor-pointer ${
                        sColor === hex ? 'ring-2 ring-offset-2 ring-[#1D221F]' : ''
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-2 border-t border-[#E2D9C9] pt-3">
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#767E78]">
                  Rótulo de cada prateleira (opcional)
                </label>
                {Array.from({ length: sLevels }, (_, i) => i + 1).map((lvl) => (
                  <div key={lvl} className="flex items-center gap-2">
                    <span className="font-mono text-xs text-[#4B534E] w-8">P{lvl}</span>
                    <input
                      value={sLabels[lvl] || ''}
                      onChange={(e) => setSLabels((prev) => ({ ...prev, [lvl]: e.target.value }))}
                      placeholder={`Categoria da prateleira ${lvl}`}
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#D8CEBC] bg-white text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>
            <div className="px-4 sm:px-6 py-3 sm:py-4 border-t border-[#E2D9C9] bg-[#FBF7F0] flex flex-col-reverse sm:flex-row sm:justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShelfModalOpen(false)}
                className="px-4 py-2 rounded-xl text-sm font-medium text-[#4B534E] hover:bg-[#EFE9DE] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#24473A] hover:bg-[#1B362C] text-white text-sm font-medium cursor-pointer"
              >
                {editingShelf ? 'Salvar estante' : 'Criar estante'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import {
  Printer,
  Tag,
  QrCode,
  ScanBarcode,
  CheckSquare,
  Square,
  LayoutTemplate,
  Sparkles,
} from 'lucide-react';
import { Book, Bookshelf, LabelTemplate } from '../types';
import {
  getAuthorCutter,
  getCompactLocationCode,
  getLocationCode,
} from '../utils/location';
import { BarcodeDisplay } from './BarcodeDisplay';
import { QrCodeDisplay } from './QrCodeDisplay';

interface LabelsViewProps {
  books: Book[];
  shelves: Bookshelf[];
  preselectedBookIds?: string[];
  preselectedShelfId?: string | null;
}

export const LabelsView: React.FC<LabelsViewProps> = ({
  books,
  shelves,
  preselectedBookIds = [],
  preselectedShelfId = null,
}) => {
  const [template, setTemplate] = useState<LabelTemplate>('completa');
  const [selectedBookIds, setSelectedBookIds] = useState<Set<string>>(() => {
    if (preselectedBookIds.length > 0) return new Set(preselectedBookIds);
    return new Set(books.slice(0, 6).map((b) => b.id));
  });
  const [filterShelfId, setFilterShelfId] = useState<string>(preselectedShelfId || 'todas');
  const [showBarcode, setShowBarcode] = useState(true);
  const [showQr, setShowQr] = useState(true);
  const [showCutGuides, setShowCutGuides] = useState(true);
  const [showColorStripe, setShowColorStripe] = useState(true);
  const [startOffset, setStartOffset] = useState(0); // skip already-used sticker slots

  useEffect(() => {
    if (preselectedBookIds.length > 0) {
      setSelectedBookIds(new Set(preselectedBookIds));
      setTemplate('completa');
    }
  }, [preselectedBookIds]);

  useEffect(() => {
    if (preselectedShelfId) {
      setFilterShelfId(preselectedShelfId);
      const ids = books.filter((b) => b.shelfId === preselectedShelfId).map((b) => b.id);
      setSelectedBookIds(new Set(ids));
    }
  }, [preselectedShelfId, books]);

  const filteredBooks = useMemo(() => {
    const list =
      filterShelfId === 'todas' ? books : books.filter((b) => b.shelfId === filterShelfId);
    return [...list].sort((a, b) => {
      const sa = shelves.find((s) => s.id === a.shelfId)?.code || 'Z';
      const sb = shelves.find((s) => s.id === b.shelfId)?.code || 'Z';
      if (sa !== sb) return sa.localeCompare(sb);
      if (a.shelfLevel !== b.shelfLevel) return a.shelfLevel - b.shelfLevel;
      return a.position - b.position;
    });
  }, [books, shelves, filterShelfId]);

  const selectedBooks = useMemo(
    () => filteredBooks.filter((b) => selectedBookIds.has(b.id)),
    [filteredBooks, selectedBookIds]
  );

  const toggleBook = (id: string) => {
    setSelectedBookIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllFiltered = () => {
    setSelectedBookIds(new Set(filteredBooks.map((b) => b.id)));
  };

  const clearSelection = () => {
    setSelectedBookIds(new Set());
  };

  const shelfPlaques = useMemo(() => {
    const targetShelves =
      filterShelfId === 'todas' ? shelves : shelves.filter((s) => s.id === filterShelfId);
    const items: {
      key: string;
      shelf: Bookshelf;
      level: number;
      label: string;
      count: number;
    }[] = [];
    targetShelves.forEach((shelf) => {
      for (let level = 1; level <= shelf.levels; level++) {
        const count = books.filter((b) => b.shelfId === shelf.id && b.shelfLevel === level).length;
        items.push({
          key: `${shelf.id}-${level}`,
          shelf,
          level,
          label: shelf.shelfLabels?.[level] || `Prateleira ${level}`,
          count,
        });
      }
    });
    return items;
  }, [shelves, books, filterShelfId]);

  const blankSlots = Array.from({ length: Math.max(0, startOffset) }, (_, i) => i);

  return (
    <div className="grid grid-cols-1 min-[960px]:grid-cols-12 gap-6 items-start">
      {/* Configuration sidebar (hidden on print) */}
      <aside className="min-[960px]:col-span-4 space-y-4 no-print">
        <div className="bg-[#FFFDF9] border border-[#E2D9C9] rounded-2xl p-4 sm:p-5 space-y-5 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#B85C38]/15 text-[#B85C38] flex items-center justify-center">
              <Tag className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold leading-tight text-[#1D221F]">
                Gerador de Etiquetas
              </h2>
              <p className="text-xs text-[#767E78]">Pronto para impressão em folha A4</p>
            </div>
          </div>

          {/* Template selector */}
          <div className="space-y-2">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-[#767E78] flex items-center gap-1.5">
              <LayoutTemplate className="w-3.5 h-3.5" />
              Modelo da etiqueta
            </label>
            <div className="space-y-1.5">
              {(
                [
                  {
                    id: 'completa',
                    title: 'Capa / Interna Completa',
                    desc: 'Localização, título, autor, código de barras e QR',
                  },
                  {
                    id: 'lombada',
                    title: 'Lombada Compacta',
                    desc: 'Ideal para colar na base da lombada (A · P1 · 01)',
                  },
                  {
                    id: 'prateleira',
                    title: 'Placas de Prateleira / Setor',
                    desc: 'Identificação grande para fixar na borda da prateleira',
                  },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTemplate(opt.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                    template === opt.id
                      ? 'bg-[#24473A] text-white border-[#24473A]'
                      : 'bg-[#FBF7F0] text-[#1D221F] border-[#E2D9C9] hover:border-[#B85C38]/50'
                  }`}
                >
                  <div className="text-xs font-semibold">{opt.title}</div>
                  <div
                    className={`text-[11px] mt-0.5 ${
                      template === opt.id ? 'text-white/80' : 'text-[#767E78]'
                    }`}
                  >
                    {opt.desc}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Filter by shelf */}
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#767E78] mb-1.5">
              Filtrar por estante
            </label>
            <select
              value={filterShelfId}
              onChange={(e) => setFilterShelfId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#D8CEBC] bg-white text-sm cursor-pointer"
            >
              <option value="todas">Todas as estantes</option>
              {shelves.map((s) => (
                <option key={s.id} value={s.id}>
                  Estante {s.code} — {s.name}
                </option>
              ))}
            </select>
          </div>

          {/* Display options */}
          <div className="space-y-2 border-t border-[#EFE9DE] pt-4">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-[#767E78]">
              Opções de impressão
            </label>
            <div className="flex flex-wrap gap-2 text-xs">
              {template === 'completa' && (
                <button
                  type="button"
                  onClick={() => setShowBarcode((v) => !v)}
                  className={`flex-1 min-w-[115px] flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border cursor-pointer ${
                    showBarcode
                      ? 'bg-[#E3ECE7] border-[#B7CCC1] text-[#1E4636]'
                      : 'bg-white border-[#E2D9C9] text-[#767E78]'
                  }`}
                >
                  <ScanBarcode className="w-3.5 h-3.5 shrink-0" />
                  Cód. barras
                </button>
              )}
              {(template === 'completa' || template === 'prateleira') && (
                <button
                  type="button"
                  onClick={() => setShowQr((v) => !v)}
                  className={`flex-1 min-w-[115px] flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border cursor-pointer ${
                    showQr
                      ? 'bg-[#E3ECE7] border-[#B7CCC1] text-[#1E4636]'
                      : 'bg-white border-[#E2D9C9] text-[#767E78]'
                  }`}
                >
                  <QrCode className="w-3.5 h-3.5 shrink-0" />
                  QR Code
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowColorStripe((v) => !v)}
                className={`flex-1 min-w-[115px] flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border cursor-pointer ${
                  showColorStripe
                    ? 'bg-[#E3ECE7] border-[#B7CCC1] text-[#1E4636]'
                    : 'bg-white border-[#E2D9C9] text-[#767E78]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                Cor da estante
              </button>
              <button
                type="button"
                onClick={() => setShowCutGuides((v) => !v)}
                className={`flex-1 min-w-[115px] flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border cursor-pointer ${
                  showCutGuides
                    ? 'bg-[#E3ECE7] border-[#B7CCC1] text-[#1E4636]'
                    : 'bg-white border-[#E2D9C9] text-[#767E78]'
                }`}
              >
                <Tag className="w-3.5 h-3.5 shrink-0" />
                Guias de corte
              </button>
            </div>

            <div className="pt-2">
              <div className="flex items-center justify-between text-[11px] text-[#4B534E] mb-1">
                <span>Pular espaços já usados na folha adesiva:</span>
                <span className="font-mono font-semibold">{startOffset}</span>
              </div>
              <input
                type="range"
                min={0}
                max={12}
                value={startOffset}
                onChange={(e) => setStartOffset(Number(e.target.value))}
                className="w-full accent-[#B85C38]"
              />
            </div>
          </div>

          {/* Book checklist */}
          {template !== 'prateleira' && (
            <div className="space-y-2 border-t border-[#EFE9DE] pt-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#767E78]">
                  Livros ({selectedBooks.length}/{filteredBooks.length})
                </span>
                <div className="flex items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={selectAllFiltered}
                    className="text-[#24473A] font-medium hover:underline cursor-pointer"
                  >
                    Todos
                  </button>
                  <span className="text-[#D2C7B5]">·</span>
                  <button
                    type="button"
                    onClick={clearSelection}
                    className="text-[#767E78] hover:underline cursor-pointer"
                  >
                    Nenhum
                  </button>
                </div>
              </div>
              <div className="max-h-56 overflow-y-auto space-y-1 pr-1">
                {filteredBooks.map((book) => {
                  const checked = selectedBookIds.has(book.id);
                  return (
                    <button
                      key={book.id}
                      type="button"
                      onClick={() => toggleBook(book.id)}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                        checked ? 'bg-[#F6F2EA] text-[#1D221F]' : 'hover:bg-[#FBF7F0] text-[#767E78]'
                      }`}
                    >
                      {checked ? (
                        <CheckSquare className="w-4 h-4 text-[#24473A] shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-[#C6BBA8] shrink-0" />
                      )}
                      <span className="truncate flex-1 font-medium">{book.title}</span>
                      <span className="font-mono text-[10px] text-[#767E78] shrink-0">
                        {getCompactLocationCode(book, shelves)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Print CTA */}
          <button
            type="button"
            onClick={() => window.print()}
            disabled={template !== 'prateleira' && selectedBooks.length === 0}
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#B85C38] hover:bg-[#97482A] disabled:opacity-50 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Imprimir etiquetas / Salvar PDF
          </button>
        </div>
      </aside>

      {/* A4 Live Print Sheet Preview */}
      <div className="min-[960px]:col-span-8 print-only-container">
        <div className="mb-3 flex items-center justify-between text-xs text-[#767E78] no-print px-1">
          <span>
            Pré-visualização da folha A4 ({' '}
            {template === 'prateleira'
              ? `${shelfPlaques.length} placas`
              : `${selectedBooks.length} etiqueta${selectedBooks.length !== 1 ? 's' : ''}`}{' '}
            )
          </span>
          <span className="hidden sm:inline">
            Dica: na impressão, ative “Gráficos em segundo plano” para preservar as cores.
          </span>
        </div>

        <div className="print-sheet bg-white border border-[#D8CEBC] rounded-2xl shadow-lg p-3 sm:p-8 min-h-[380px] sm:min-h-[760px]">
          {template === 'prateleira' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {blankSlots.map((n) => (
                <div
                  key={`blank-${n}`}
                  className="h-28 rounded-lg border border-dashed border-[#E2D9C9] no-print"
                />
              ))}
              {shelfPlaques.map(({ key, shelf, level, label, count }) => (
                <div
                  key={key}
                  className={`label-card-print rounded-lg overflow-hidden flex items-stretch justify-between bg-white ${
                    showCutGuides ? 'border border-dashed border-[#9E9587]' : 'border border-[#E2D9C9]'
                  }`}
                >
                  {showColorStripe && (
                    <div className="w-3 shrink-0" style={{ backgroundColor: shelf.accentColor }} />
                  )}
                  <div className="flex-1 p-4 flex flex-col justify-between min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="font-mono text-sm font-bold px-2 py-0.5 rounded text-white"
                        style={{ backgroundColor: shelf.accentColor }}
                      >
                        {shelf.code} · P{level}
                      </span>
                      <span className="text-[10px] uppercase tracking-wider text-[#767E78] truncate">
                        {shelf.room}
                      </span>
                    </div>
                    <div className="my-2">
                      <h3 className="font-display text-xl font-bold text-[#1D221F] leading-tight truncate">
                        {label}
                      </h3>
                      <p className="text-xs text-[#4B534E] truncate">{shelf.name}</p>
                    </div>
                    <span className="text-[10px] font-mono text-[#767E78]">
                      EX LIBRIS · {count} volume{count !== 1 ? 's' : ''}
                    </span>
                  </div>
                  {showQr && (
                    <div className="p-2 sm:p-3 flex items-center justify-center border-l border-[#EFE9DE] shrink-0">
                      <QrCodeDisplay
                        value={JSON.stringify({ shelf: shelf.code, level, label })}
                        size={60}
                        darkColor={shelf.accentColor}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : selectedBooks.length === 0 ? (
            <div className="h-[500px] flex flex-col items-center justify-center text-center text-[#767E78] no-print">
              <Tag className="w-10 h-10 mb-2 opacity-40" />
              <p className="font-display text-lg text-[#4B534E]">
                Selecione ao menos um livro na barra ao lado
              </p>
              <p className="text-xs mt-1">As etiquetas aparecerão organizadas aqui para impressão.</p>
            </div>
          ) : template === 'lombada' ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2.5 sm:gap-3">
              {blankSlots.map((n) => (
                <div
                  key={`blank-${n}`}
                  className="h-24 rounded-md border border-dashed border-[#E2D9C9] no-print"
                />
              ))}
              {selectedBooks.map((book) => {
                const shelf = shelves.find((s) => s.id === book.shelfId);
                const accent = shelf?.accentColor || book.spineColor;
                return (
                  <div
                    key={book.id}
                    className={`label-card-print rounded-md overflow-hidden bg-white flex flex-col items-center justify-between text-center ${
                      showCutGuides
                        ? 'border border-dashed border-[#8E8577]'
                        : 'border border-[#D8CEBC]'
                    }`}
                  >
                    {showColorStripe && (
                      <div className="w-full h-2.5" style={{ backgroundColor: accent }} />
                    )}
                    <div className="px-2 py-2.5 w-full space-y-0.5">
                      <div className="font-mono text-[10px] text-[#767E78] uppercase">
                        EST. {shelf?.code || '?'}
                      </div>
                      <div className="font-mono text-base font-bold text-[#1D221F] leading-none">
                        P{book.shelfLevel} · {String(book.position).padStart(2, '0')}
                      </div>
                      <div className="font-mono text-xs font-semibold tracking-wider text-[#24473A] pt-1">
                        {getAuthorCutter(book.author)}
                      </div>
                      <div className="text-[9px] text-[#4B534E] truncate pt-0.5 border-t border-[#EFE9DE] mt-1">
                        {book.title}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {blankSlots.map((n) => (
                <div
                  key={`blank-${n}`}
                  className="h-36 rounded-lg border border-dashed border-[#E2D9C9] no-print"
                />
              ))}
              {selectedBooks.map((book) => {
                const shelf = shelves.find((s) => s.id === book.shelfId);
                const accent = shelf?.accentColor || book.spineColor;
                const loc = getLocationCode(book, shelves);
                const qrData = JSON.stringify({
                  app: 'ExLibris',
                  loc,
                  isbn: book.isbn,
                  t: book.title.slice(0, 40),
                });

                return (
                  <div
                    key={book.id}
                    className={`label-card-print rounded-lg overflow-hidden bg-white flex flex-col justify-between ${
                      showCutGuides
                        ? 'border border-dashed border-[#8E8577]'
                        : 'border border-[#D8CEBC]'
                    }`}
                  >
                    <div className="flex items-stretch">
                      {showColorStripe && (
                        <div className="w-2 shrink-0" style={{ backgroundColor: accent }} />
                      )}
                      <div className="flex-1 p-3 min-w-0 flex flex-col gap-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="text-[9px] uppercase tracking-[0.14em] text-[#767E78] font-semibold block">
                              Ex Libris · {shelf?.name || 'Acervo'}
                            </span>
                            <h4 className="font-display font-bold text-sm text-[#1D221F] leading-tight truncate mt-0.5">
                              {book.title}
                            </h4>
                            <p className="text-[11px] text-[#4B534E] truncate">{book.author}</p>
                          </div>
                          <div
                            className="px-2 py-1 rounded text-white font-mono text-xs font-bold shrink-0"
                            style={{ backgroundColor: accent }}
                          >
                            {loc}
                          </div>
                        </div>

                        <div className="flex flex-wrap sm:flex-nowrap items-end justify-between gap-2 pt-1.5 border-t border-[#EFE9DE]">
                          <div className="overflow-x-auto max-w-full flex-1 min-w-0">
                            {showBarcode ? (
                              <BarcodeDisplay
                                value={book.isbn}
                                height={28}
                                width={1.15}
                                fontSize={8}
                              />
                            ) : (
                              <div className="space-y-0.5">
                                <span className="font-mono text-[10px] font-semibold text-[#1D221F] block">
                                  {getAuthorCutter(book.author)} · {book.isbn}
                                </span>
                                <span className="text-[10px] text-[#767E78]">{book.genre}</span>
                              </div>
                            )}
                          </div>
                          {showQr && (
                            <div className="shrink-0 border border-[#EFE9DE] p-0.5 rounded">
                              <QrCodeDisplay value={qrData} size={46} />
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

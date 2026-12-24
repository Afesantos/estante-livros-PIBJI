import React, { useMemo, useState } from 'react';
import { MapPin, Search, BookOpen, CheckCircle2, Clock } from 'lucide-react';
import { Book } from '../types';

interface ShelfLocatorViewProps {
  books: Book[];
  onSelectBook: (book: Book) => void;
}

export const ShelfLocatorView: React.FC<ShelfLocatorViewProps> = ({
  books,
  onSelectBook,
}) => {
  const [query, setQuery] = useState('');
  const [selectedBookcase, setSelectedBookcase] = useState<string>('ALL');

  const bookcases = useMemo(() => {
    const set = new Set(books.map((b) => b.location.bookcase));
    return Array.from(set).sort();
  }, [books]);

  const matchingBookIds = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return new Set<string>();
    return new Set(
      books
        .filter(
          (b) =>
            b.title.toLowerCase().includes(q) ||
            b.authors.some((a) => a.toLowerCase().includes(q)) ||
            (b.isbn && b.isbn.toLowerCase().includes(q))
        )
        .map((b) => b.id)
    );
  }, [books, query]);

  const visibleBookcases =
    selectedBookcase === 'ALL'
      ? bookcases
      : bookcases.filter((bc) => bc === selectedBookcase);

  return (
    <div className="space-y-5">
      {/* Search & Filter */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Digite o título, autor ou ISBN para localizar na estante..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </div>
          <select
            value={selectedBookcase}
            onChange={(e) => setSelectedBookcase(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            <option value="ALL">Todas as Estantes ({bookcases.length})</option>
            {bookcases.map((bc) => (
              <option key={bc} value={bc}>
                {bc}
              </option>
            ))}
          </select>
        </div>

        {query.trim() && (
          <p className="mt-2.5 text-xs font-medium text-indigo-600">
            {matchingBookIds.size > 0
              ? `${matchingBookIds.size} livro(s) encontrado(s) e destacado(s) abaixo.`
              : 'Nenhum livro encontrado com esse termo.'}
          </p>
        )}
      </div>

      {/* Visual Bookcases */}
      {visibleBookcases.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <MapPin className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-2 text-sm font-medium text-slate-600">
            Nenhuma estante cadastrada ainda.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {visibleBookcases.map((bc) => {
            const bcBooks = books.filter((b) => b.location.bookcase === bc);
            const maxShelf = Math.max(3, ...bcBooks.map((b) => b.location.shelf));
            const shelves = Array.from({ length: maxShelf }, (_, i) => i + 1);

            return (
              <div
                key={bc}
                className="overflow-hidden rounded-2xl border border-amber-200/80 bg-amber-50/40 shadow-xs"
              >
                <div className="flex items-center justify-between border-b border-amber-200/70 bg-amber-100/60 px-4 py-3">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-amber-700" />
                    <h3 className="font-bold text-amber-950">{bc}</h3>
                  </div>
                  <span className="rounded-full bg-amber-200/70 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                    {bcBooks.length} {bcBooks.length === 1 ? 'livro' : 'livros'}
                  </span>
                </div>

                <div className="divide-y divide-amber-200/60 p-3">
                  {shelves.map((shelfNum) => {
                    const shelfBooks = bcBooks.filter((b) => b.location.shelf === shelfNum);
                    return (
                      <div key={shelfNum} className="py-3 first:pt-1 last:pb-1">
                        <div className="mb-2 flex items-center justify-between">
                          <span className="text-xs font-bold tracking-wide text-amber-800 uppercase">
                            Prateleira {shelfNum}
                          </span>
                          <span className="text-[11px] text-amber-700/80">
                            {shelfBooks.length} {shelfBooks.length === 1 ? 'item' : 'itens'}
                          </span>
                        </div>

                        {shelfBooks.length === 0 ? (
                          <div className="rounded-xl border border-dashed border-amber-200 bg-white/50 py-3 text-center text-xs text-amber-700/60">
                            Prateleira vazia
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {shelfBooks.map((book) => {
                              const isHighlighted = matchingBookIds.has(book.id);
                              return (
                                <button
                                  key={book.id}
                                  type="button"
                                  onClick={() => onSelectBook(book)}
                                  className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition ${
                                    isHighlighted
                                      ? 'border-indigo-500 bg-indigo-50 ring-2 ring-indigo-400/50'
                                      : 'border-slate-200 bg-white hover:border-indigo-300 hover:shadow-xs'
                                  }`}
                                >
                                  <div className="flex h-12 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md bg-slate-100">
                                    {book.coverUrl ? (
                                      <img
                                        src={book.coverUrl}
                                        alt={book.title}
                                        className="h-full w-full object-cover"
                                      />
                                    ) : (
                                      <BookOpen className="h-4 w-4 text-slate-400" />
                                    )}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <p className="truncate text-xs font-bold text-slate-900">
                                      {book.title}
                                    </p>
                                    <p className="truncate text-[11px] text-slate-500">
                                      Posição: <span className="font-semibold text-slate-700">{book.location.position}</span>
                                    </p>
                                    <div className="mt-1 flex items-center gap-1">
                                      {book.status === 'available' ? (
                                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                                          <CheckCircle2 className="h-3 w-3" />
                                          Na estante
                                        </span>
                                      ) : (
                                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700">
                                          <Clock className="h-3 w-3" />
                                          Emprestado
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

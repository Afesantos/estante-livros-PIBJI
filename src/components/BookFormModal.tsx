import React, { useState } from 'react';
import {
  X,
  Barcode,
  QrCode,
  Camera,
  Search,
  Loader2,
  BookOpen,
  MapPin,
  Save,
} from 'lucide-react';
import { Book } from '../types';
import { lookupBookByIsbn, parseQrPayload, cleanIsbn } from '../services/bookLookup';
import { BarcodeQrScanner } from './BarcodeQrScanner';
import { CoverCaptureModal } from './CoverCaptureModal';

interface BookFormModalProps {
  initialBook?: Book | null;
  existingBookcases: string[];
  onSave: (bookData: Omit<Book, 'id' | 'createdAt' | 'updatedAt' | 'status' | 'currentLoanId'>) => void;
  onClose: () => void;
}

export const BookFormModal: React.FC<BookFormModalProps> = ({
  initialBook,
  existingBookcases,
  onSave,
  onClose,
}) => {
  const [title, setTitle] = useState(initialBook?.title || '');
  const [authorsText, setAuthorsText] = useState(initialBook?.authors.join(', ') || '');
  const [isbn, setIsbn] = useState(initialBook?.isbn || '');
  const [barcode, setBarcode] = useState(initialBook?.barcode || '');
  const [qrData, setQrData] = useState(initialBook?.qrData || '');
  const [publisher, setPublisher] = useState(initialBook?.publisher || '');
  const [publishedYear, setPublishedYear] = useState(initialBook?.publishedYear || '');
  const [pageCount, setPageCount] = useState(initialBook?.pageCount ? String(initialBook.pageCount) : '');
  const [category, setCategory] = useState(initialBook?.category || '');
  const [summary, setSummary] = useState(initialBook?.summary || '');
  const [coverUrl, setCoverUrl] = useState(initialBook?.coverUrl || '');
  const [quantity, setQuantity] = useState(String(initialBook?.quantity || 1));

  const [bookcase, setBookcase] = useState(
    initialBook?.location.bookcase || existingBookcases[0] || 'Estante A (Sala)'
  );
  const [shelf, setShelf] = useState(String(initialBook?.location.shelf || 1));
  const [position, setPosition] = useState(initialBook?.location.position || 'Centro');
  const [locationNotes, setLocationNotes] = useState(initialBook?.location.notes || '');

  const [scannerMode, setScannerMode] = useState<'barcode' | 'qrcode' | null>(null);
  const [showCoverCapture, setShowCoverCapture] = useState(false);
  const [isSearchingIsbn, setIsSearchingIsbn] = useState(false);
  const [lookupMessage, setLookupMessage] = useState<string | null>(null);

  const handleIsbnLookup = async (targetIsbn?: string) => {
    const code = cleanIsbn(targetIsbn ?? isbn);
    if (!code || code.length < 10) {
      setLookupMessage('Informe um ISBN válido (10 ou 13 dígitos).');
      return;
    }
    setIsSearchingIsbn(true);
    setLookupMessage(null);
    const meta = await lookupBookByIsbn(code);
    setIsSearchingIsbn(false);

    if (!meta) {
      setLookupMessage('Livro não encontrado nas bases online. Preencha manualmente.');
      return;
    }

    if (meta.title) setTitle(meta.title);
    if (meta.authors?.length) setAuthorsText(meta.authors.join(', '));
    if (meta.isbn) setIsbn(meta.isbn);
    if (meta.publisher) setPublisher(meta.publisher);
    if (meta.publishedYear) setPublishedYear(meta.publishedYear);
    if (meta.pageCount) setPageCount(String(meta.pageCount));
    if (meta.category) setCategory(meta.category);
    if (meta.summary) setSummary(meta.summary);
    if (meta.coverUrl) setCoverUrl(meta.coverUrl);
    setLookupMessage('Dados preenchidos automaticamente!');
  };

  const handleScanDetected = async (decodedText: string) => {
    const currentMode = scannerMode;
    setScannerMode(null);

    if (currentMode === 'barcode') {
      setBarcode(decodedText);
      const cleaned = cleanIsbn(decodedText);
      if (cleaned.length === 10 || cleaned.length === 13) {
        setIsbn(cleaned);
        await handleIsbnLookup(cleaned);
      } else {
        setLookupMessage(`Código de barras lido: ${decodedText}`);
      }
    } else if (currentMode === 'qrcode') {
      setQrData(decodedText);
      const parsed = parseQrPayload(decodedText);
      if (parsed.metadata) {
        if (parsed.metadata.title) setTitle(parsed.metadata.title);
        if (parsed.metadata.authors?.length) setAuthorsText(parsed.metadata.authors.join(', '));
        if (parsed.metadata.publisher) setPublisher(parsed.metadata.publisher);
        if (parsed.metadata.summary) setSummary(parsed.metadata.summary);
      }
      if (parsed.isbn) {
        setIsbn(parsed.isbn);
        await handleIsbnLookup(parsed.isbn);
      } else if (!parsed.metadata) {
        setLookupMessage(`QR Code lido: ${decodedText}`);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    onSave({
      title: title.trim(),
      authors: authorsText
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean),
      isbn: isbn.trim() || undefined,
      barcode: barcode.trim() || undefined,
      qrData: qrData.trim() || undefined,
      publisher: publisher.trim() || undefined,
      publishedYear: publishedYear.trim() || undefined,
      pageCount: pageCount ? Number(pageCount) : undefined,
      category: category.trim() || undefined,
      summary: summary.trim(),
      coverUrl: coverUrl.trim() || undefined,
      quantity: Math.max(1, Number(quantity) || 1),
      location: {
        bookcase: bookcase.trim() || 'Estante Principal',
        shelf: Math.max(1, Number(shelf) || 1),
        position: position.trim() || 'Centro',
        notes: locationNotes.trim() || undefined,
      },
    });
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/60 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {initialBook ? 'Editar Livro' : 'Cadastrar Novo Livro'}
              </h2>
              <p className="text-xs text-slate-500">
                Use a câmera, ISBN ou preencha manualmente
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Quick Scan Actions */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setScannerMode('barcode')}
              className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-indigo-100 bg-indigo-50/70 p-3 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100"
            >
              <Barcode className="h-5 w-5" />
              <span>Cód. Barras</span>
            </button>
            <button
              type="button"
              onClick={() => setScannerMode('qrcode')}
              className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-indigo-100 bg-indigo-50/70 p-3 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100"
            >
              <QrCode className="h-5 w-5" />
              <span>QR Code</span>
            </button>
            <button
              type="button"
              onClick={() => setShowCoverCapture(true)}
              className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-indigo-100 bg-indigo-50/70 p-3 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100"
            >
              <Camera className="h-5 w-5" />
              <span>Foto da Capa</span>
            </button>
          </div>

          {/* ISBN Lookup */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Buscar por ISBN (10 ou 13 dígitos)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={isbn}
                onChange={(e) => setIsbn(e.target.value)}
                placeholder="Ex: 9788535914849"
                className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handleIsbnLookup()}
                disabled={isSearchingIsbn}
                className="flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {isSearchingIsbn ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                Buscar
              </button>
            </div>
            {lookupMessage && (
              <p className="mt-1.5 text-xs font-medium text-indigo-600">{lookupMessage}</p>
            )}
          </div>

          {/* Cover preview + Basic Info */}
          <div className="flex flex-col gap-4 sm:flex-row">
            <div className="flex shrink-0 flex-col items-center gap-2">
              <div className="flex h-40 w-28 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                {coverUrl ? (
                  <img
                    src={coverUrl}
                    alt="Capa"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <BookOpen className="h-8 w-8 text-slate-300" />
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowCoverCapture(true)}
                className="text-xs font-medium text-indigo-600 hover:underline"
              >
                {coverUrl ? 'Trocar capa' : 'Capturar capa'}
              </button>
            </div>

            <div className="flex-1 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Título do Livro *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex: Dom Casmurro"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Autor(es) (separados por vírgula)
                </label>
                <input
                  type="text"
                  value={authorsText}
                  onChange={(e) => setAuthorsText(e.target.value)}
                  placeholder="Ex: Machado de Assis"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Categoria
                  </label>
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="Ex: Romance"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Ano
                  </label>
                  <input
                    type="text"
                    value={publishedYear}
                    onChange={(e) => setPublishedYear(e.target.value)}
                    placeholder="Ex: 2020"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Quantidade de Exemplares *
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQuantity(String(Math.max(1, (Number(quantity) || 1) - 1)))}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 font-bold text-slate-700 hover:bg-slate-100"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min={1}
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-20 rounded-xl border border-slate-200 text-center py-2 text-sm font-bold focus:border-indigo-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setQuantity(String((Number(quantity) || 1) + 1))}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 font-bold text-slate-700 hover:bg-slate-100"
                  >
                    +
                  </button>
                  <span className="text-xs text-slate-500">
                    {Number(quantity) > 1 ? 'exemplares iguais na estante' : 'exemplar'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Summary */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Breve Resumo / Sinopse
            </label>
            <textarea
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Escreva um breve resumo sobre o livro..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {/* Shelf Location */}
          <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
            <div className="mb-3 flex items-center gap-2 text-emerald-800">
              <MapPin className="h-4 w-4" />
              <h3 className="text-sm font-semibold">Localização na Estante</h3>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Estante / Setor
                </label>
                <input
                  type="text"
                  list="bookcases-list"
                  value={bookcase}
                  onChange={(e) => setBookcase(e.target.value)}
                  placeholder="Ex: Estante A (Sala)"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
                <datalist id="bookcases-list">
                  {existingBookcases.map((b) => (
                    <option key={b} value={b} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Prateleira (Nº)
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={shelf}
                  onChange={(e) => setShelf(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Posição
                </label>
                <select
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                >
                  <option value="Esquerda">Esquerda</option>
                  <option value="Centro">Centro</option>
                  <option value="Direita">Direita</option>
                </select>
              </div>
            </div>
            <div className="mt-2.5">
              <input
                type="text"
                value={locationNotes}
                onChange={(e) => setLocationNotes(e.target.value)}
                placeholder="Observação para encontrar mais rápido (opcional)"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Submit */}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
            >
              <Save className="h-4 w-4" />
              {initialBook ? 'Salvar Alterações' : 'Cadastrar Livro'}
            </button>
          </div>
        </form>
      </div>

      {scannerMode && (
        <BarcodeQrScanner
          mode={scannerMode}
          onDetected={handleScanDetected}
          onClose={() => setScannerMode(null)}
        />
      )}

      {showCoverCapture && (
        <CoverCaptureModal
          onCapture={(dataUrl) => {
            setCoverUrl(dataUrl);
            setShowCoverCapture(false);
          }}
          onClose={() => setShowCoverCapture(false)}
        />
      )}
    </div>
  );
};

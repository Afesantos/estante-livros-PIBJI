import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Loader2,
  ScanBarcode,
  AlertTriangle,
  Star,
  Sparkles,
  Check,
  Plus,
  Camera,
  BookOpen,
} from 'lucide-react';
import { Book, Bookshelf, ReadStatus } from '../types';
import {
  SPINE_PALETTE,
  cleanIsbn,
  generateInternalCode,
  getNextAvailablePosition,
  pickSpineColor,
} from '../utils/location';
import { lookupBookByIsbn, IsbnLookupResult } from '../services/isbnLookup';
import { BarcodeDisplay } from './BarcodeDisplay';
import { isValidIsbn13 } from '../hooks/useUsbScanner';
import { ImageCropModal } from './ImageCropModal';
import { CameraCaptureModal } from './CameraCaptureModal';
import { CoverIsbnScannerButton } from './CoverIsbnScannerButton';

const LAST_SHELF_STORAGE_KEY = 'ex_libris_last_shelf_id';

function getRememberedShelfId(shelves: Bookshelf[]): string {
  try {
    const saved = window.localStorage.getItem(LAST_SHELF_STORAGE_KEY);
    if (saved && shelves.some((s) => s.id === saved)) {
      return saved;
    }
  } catch {
    // Ignora caso o localStorage não esteja disponível
  }
  return shelves[0]?.id || '';
}

function saveRememberedShelfId(shelfId: string): void {
  try {
    if (shelfId) {
      window.localStorage.setItem(LAST_SHELF_STORAGE_KEY, shelfId);
    }
  } catch {
    // Ignora caso o localStorage não esteja disponível
  }
}

interface BookFormModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (bookData: Omit<Book, 'id' | 'createdAt'>, existingId?: string, quantity?: number) => void;
  editingBook?: Book | null;
  prefillLookup?: IsbnLookupResult | null;
  prefillIsbn?: string;
  shelves: Bookshelf[];
  existingBooks: Book[];
  onOpenScanner: () => void;
  onCreateShelf?: (shelfData: Omit<Bookshelf, 'id'>) => Bookshelf;
}

const COMMON_GENRES = [
  'Romance',
  'Ficção Literária',
  'Ficção Contemporânea',
  'Ficção Científica',
  'Distopia',
  'Fantasia',
  'Realismo Mágico',
  'Suspense',
  'Biografia',
  'História',
  'Filosofia',
  'Ciência',
  'Tecnologia',
  'Poesia',
  'Contos',
  'Autoajuda',
  'Negócios',
  'Psicologia',
  'Infantojuvenil',
  'Geral',
];

export const BookFormModal: React.FC<BookFormModalProps> = ({
  open,
  onClose,
  onSave,
  editingBook,
  prefillLookup,
  prefillIsbn,
  shelves,
  existingBooks,
  onOpenScanner,
  onCreateShelf,
}) => {
  const defaultShelfId = getRememberedShelfId(shelves);

  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [author, setAuthor] = useState('');
  const [isbn, setIsbn] = useState('');
  const [publisher, setPublisher] = useState('');
  const [year, setYear] = useState('');
  const [pages, setPages] = useState('');
  const [genre, setGenre] = useState('Romance');
  const [language, setLanguage] = useState('Português');
  const [coverUrl, setCoverUrl] = useState('');
  const [spineColor, setSpineColor] = useState(SPINE_PALETTE[0]);
  const [readStatus, setReadStatus] = useState<ReadStatus>('nao_lido');
  const [rating, setRating] = useState<number>(0);
  const [synopsis, setSynopsis] = useState('');
  const [notes, setNotes] = useState('');
  const [shelfId, setShelfId] = useState(defaultShelfId);
  const [shelfLevel, setShelfLevel] = useState(1);
  const [position, setPosition] = useState(1);
  const [quantity, setQuantity] = useState(1);
  const [showNewShelf, setShowNewShelf] = useState(false);
  const [newShelfName, setNewShelfName] = useState('');
  const [newShelfCode, setNewShelfCode] = useState('');
  const [newShelfLevels, setNewShelfLevels] = useState(4);
  const isbnInputRef = useRef<HTMLInputElement | null>(null);
  const submitButtonRef = useRef<HTMLButtonElement | null>(null);
  const coverFileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingCoverCropSrc, setPendingCoverCropSrc] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [showLookupSummary, setShowLookupSummary] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [fetchMsg, setFetchMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const cleanedIsbnInput = cleanIsbn(isbn);
  const isbn13Valido = isValidIsbn13(cleanedIsbnInput);
  const isbn13Invalido =
    cleanedIsbnInput.length === 13 &&
    (cleanedIsbnInput.startsWith('978') || cleanedIsbnInput.startsWith('979')) &&
    !isbn13Valido;

  useEffect(() => {
    if (!open) return;
    setFetchMsg(null);
    setShowNewShelf(false);
    setNewShelfName('');
    setNewShelfCode('');
    setNewShelfLevels(4);
    setPendingCoverCropSrc(null);
    setCameraOpen(false);
    setShowLookupSummary(Boolean(prefillLookup));

    if (editingBook) {
      setTitle(editingBook.title);
      setSubtitle(editingBook.subtitle || '');
      setAuthor(editingBook.author);
      setIsbn(editingBook.isbn);
      setPublisher(editingBook.publisher || '');
      setYear(editingBook.year ? String(editingBook.year) : '');
      setPages(editingBook.pages ? String(editingBook.pages) : '');
      setGenre(editingBook.genre || 'Geral');
      setLanguage(editingBook.language || 'Português');
      setCoverUrl(editingBook.coverUrl || '');
      setSpineColor(editingBook.spineColor || SPINE_PALETTE[0]);
      setReadStatus(editingBook.readStatus);
      setRating(editingBook.rating || 0);
      setSynopsis(editingBook.synopsis || '');
      setNotes(editingBook.notes || '');
      setShelfId(editingBook.shelfId);
      setShelfLevel(editingBook.shelfLevel);
      setPosition(editingBook.position);
      setQuantity(1);
    } else if (prefillLookup) {
      setTitle(prefillLookup.title);
      setSubtitle(prefillLookup.subtitle || '');
      setAuthor(prefillLookup.author);
      setIsbn(prefillLookup.isbn);
      setPublisher(prefillLookup.publisher || '');
      setYear(prefillLookup.year ? String(prefillLookup.year) : '');
      setPages(prefillLookup.pages ? String(prefillLookup.pages) : '');
      setGenre(prefillLookup.genre || 'Geral');
      setLanguage(prefillLookup.language || 'Português');
      setCoverUrl(prefillLookup.coverUrl || '');
      setSpineColor(pickSpineColor(prefillLookup.title));
      setReadStatus('nao_lido');
      setRating(0);
      setSynopsis(prefillLookup.synopsis || '');
      setNotes('');
      const sId = getRememberedShelfId(shelves);
      setShelfId(sId);
      setShelfLevel(1);
      setPosition(sId ? getNextAvailablePosition(existingBooks, sId, 1) : 1);
      setQuantity(1);
      setFetchMsg({ type: 'ok', text: `Dados preenchidos via ${prefillLookup.source}.` });
    } else {
      setTitle('');
      setSubtitle('');
      setAuthor('');
      setIsbn(prefillIsbn || '');
      setPublisher('');
      setYear('');
      setPages('');
      setGenre('Romance');
      setLanguage('Português');
      setCoverUrl('');
      setSpineColor(SPINE_PALETTE[Math.floor(Math.random() * SPINE_PALETTE.length)]);
      setReadStatus('nao_lido');
      setRating(0);
      setSynopsis('');
      setNotes('');
      const sId = getRememberedShelfId(shelves);
      setShelfId(sId);
      setShelfLevel(1);
      setPosition(sId ? getNextAvailablePosition(existingBooks, sId, 1) : 1);
      setQuantity(1);
    }
  }, [open, editingBook, prefillLookup, prefillIsbn, shelves]);

  useEffect(() => {
    if (!open) return;
    isbnInputRef.current?.blur();
    const timer = window.setTimeout(() => {
      submitButtonRef.current?.focus();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [open, prefillLookup, prefillIsbn, editingBook]);

  const selectedShelf = shelves.find((s) => s.id === shelfId);
  const maxLevels = selectedShelf?.levels || 1;

  const conflictingBook = existingBooks.find(
    (b) =>
      b.id !== editingBook?.id &&
      b.shelfId === shelfId &&
      b.shelfLevel === shelfLevel &&
      b.position === position
  );

  const applyLookupData = (data: IsbnLookupResult, sourceLabel?: string) => {
    setTitle(data.title);
    if (data.subtitle) setSubtitle(data.subtitle);
    if (data.author) setAuthor(data.author);
    if (data.publisher) setPublisher(data.publisher);
    if (data.year) setYear(String(data.year));
    if (data.pages) setPages(String(data.pages));
    if (data.genre) setGenre(data.genre);
    if (data.language) setLanguage(data.language);
    if (data.coverUrl) setCoverUrl(data.coverUrl);
    if (data.synopsis) setSynopsis(data.synopsis);
    if (data.isbn) setIsbn(data.isbn);
    setSpineColor(pickSpineColor(data.title));
    setShowLookupSummary(true);
    setFetchMsg({ type: 'ok', text: `Dados obtidos via ${sourceLabel || data.source}.` });
    isbnInputRef.current?.blur();
    window.setTimeout(() => {
      submitButtonRef.current?.focus();
    }, 60);
  };

  const handleShelfChange = (newShelfId: string) => {
    setShelfId(newShelfId);
    saveRememberedShelfId(newShelfId);
    setShelfLevel(1);
    if (!editingBook) {
      setPosition(getNextAvailablePosition(existingBooks, newShelfId, 1));
    }
  };

  const handleQuickCreateShelf = () => {
    if (!onCreateShelf) return;
    const trimmedName = newShelfName.trim();
    if (!trimmedName) return;
    const fallbackCode = `E${shelves.length + 1}`;
    const trimmedCode = (newShelfCode.trim() || fallbackCode).toUpperCase();
    const created = onCreateShelf({
      name: trimmedName,
      code: trimmedCode,
      levels: Math.max(1, Math.min(20, Number(newShelfLevels) || 4)),
    });
    setShelfId(created.id);
    saveRememberedShelfId(created.id);
    setShelfLevel(1);
    if (!editingBook) {
      setPosition(1);
    }
    setShowNewShelf(false);
    setNewShelfName('');
    setNewShelfCode('');
    setNewShelfLevels(4);
    setShowLookupSummary(Boolean(prefillLookup));
  };

  const handleCoverFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPendingCoverCropSrc(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleLevelChange = (newLevel: number) => {
    setShelfLevel(newLevel);
    if (!editingBook) {
      setPosition(getNextAvailablePosition(existingBooks, shelfId, newLevel));
    }
  };

  const handleAutoFillByIsbn = async () => {
    const cleaned = cleanIsbn(isbn);
    if (!cleaned) {
      setFetchMsg({ type: 'err', text: 'Digite um ISBN de 10 ou 13 dígitos primeiro.' });
      return;
    }
    setFetching(true);
    setFetchMsg(null);
    try {
      const data = await lookupBookByIsbn(cleaned);
      if (!data) {
        setFetchMsg({
          type: 'err',
          text: 'Não encontrado no Google Books / Open Library. Preencha manualmente ou busque pela capa.',
        });
        return;
      }
      applyLookupData(data);
    } catch (err) {
      setFetchMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao buscar dados do livro.',
      });
    } finally {
      setFetching(false);
      isbnInputRef.current?.blur();
      window.setTimeout(() => {
        submitButtonRef.current?.focus();
      }, 60);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !author.trim()) return;
    saveRememberedShelfId(shelfId);
    const finalIsbn = isbn.trim() || generateInternalCode(existingBooks.length + 1);
    onSave(
      {
        title: title.trim(),
        subtitle: subtitle.trim() || undefined,
        author: author.trim(),
        isbn: cleanIsbn(finalIsbn).length >= 10 && !finalIsbn.toUpperCase().startsWith('EXL-') ? cleanIsbn(finalIsbn) : finalIsbn.trim(),
        publisher: publisher.trim() || undefined,
        year: year ? Number(year) : undefined,
        pages: pages ? Number(pages) : undefined,
        genre: genre.trim() || 'Geral',
        language: language.trim() || 'Português',
        coverUrl: coverUrl.trim() || undefined,
        spineColor,
        readStatus,
        rating: rating > 0 ? rating : undefined,
        synopsis: synopsis.trim() || undefined,
        notes: notes.trim() || undefined,
        shelfId,
        shelfLevel: Math.max(1, Math.min(maxLevels, shelfLevel)),
        position: Math.max(1, position),
        finishedAt:
          readStatus === 'lido'
            ? editingBook?.finishedAt || new Date().toISOString().slice(0, 10)
            : undefined,
      },
      editingBook?.id,
      editingBook ? 1 : quantity
    );
    onClose();
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1D221F]/55 backdrop-blur-[2px] p-4 no-print">
      <form
        onSubmit={handleSubmit}
        className="bg-[#FFFDF9] border border-[#E2D9C9] rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2D9C9] bg-[#FBF7F0]">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#1D221F]">
              {editingBook ? 'Editar livro' : 'Registrar novo livro'}
            </h2>
            <p className="text-xs text-[#767E78]">
              Busque automaticamente pelo ISBN, pela foto da capa ou preencha os dados da sua estante
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-[#EFE9DE] text-[#4B534E] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <div className="p-6 overflow-y-auto overflow-x-hidden space-y-5">
          {/* ISBN Lookup strip */}
          <div className="p-4 rounded-xl bg-[#F6F2EA] border border-[#E2D9C9] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-[#4B534E]">
                Código de Barras / ISBN
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenScanner();
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#B85C38] hover:text-[#97482A] cursor-pointer"
                >
                  <ScanBarcode className="w-3.5 h-3.5" />
                  Usar câmera
                </button>
                <span className="text-[#D2C7B5]">•</span>
                <CoverIsbnScannerButton
                  label="Foto da capa (ISBN)"
                  onSelectResult={(result) => applyLookupData(result, 'leitura da capa')}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#24473A] hover:underline cursor-pointer"
                />
                <span className="text-[#D2C7B5]">•</span>
                <button
                  type="button"
                  onClick={() => setIsbn(generateInternalCode(existingBooks.length + 1))}
                  className="text-[11px] font-medium text-[#24473A] hover:underline cursor-pointer"
                >
                  Gerar código interno
                </button>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                ref={isbnInputRef}
                type="text"
                value={isbn}
                onChange={(e) => setIsbn(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAutoFillByIsbn();
                  }
                }}
                placeholder="Ex: 9788535914849 (bipe com scanner USB ou digite)"
                className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-[#D8CEBC] bg-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/30"
              />
              <button
                type="button"
                onClick={handleAutoFillByIsbn}
                disabled={fetching}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#24473A] hover:bg-[#1B362C] text-white text-xs font-medium disabled:opacity-60 cursor-pointer shrink-0"
              >
                {fetching ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                Preencher
              </button>
            </div>
            {isbn13Valido && (
              <p className="text-xs flex items-center gap-1.5 text-[#24473A] font-medium">
                <Check className="w-3.5 h-3.5" />
                ISBN-13 válido ({cleanedIsbnInput})
              </p>
            )}
            {isbn13Invalido && (
              <p className="text-xs flex items-center gap-1.5 text-[#8E2A23]">
                <AlertTriangle className="w-3.5 h-3.5" />
                ISBN-13 com dígito verificador inválido. Confira o código lido.
              </p>
            )}
            {fetchMsg && (
              <p
                className={`text-xs flex items-center gap-1.5 ${
                  fetchMsg.type === 'ok' ? 'text-[#24473A]' : 'text-[#8E2A23]'
                }`}
              >
                {fetchMsg.type === 'ok' ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5" />
                )}
                {fetchMsg.text}
              </p>
            )}
            {isbn.trim().length >= 5 && (
              <div className="pt-1 flex items-center gap-3">
                <div className="bg-white px-2.5 py-1 rounded border border-[#E2D9C9]">
                  <BarcodeDisplay value={isbn.trim()} height={26} width={1.2} fontSize={9} />
                </div>
                <span className="text-[11px] text-[#767E78]">Prévia do código de barras</span>
              </div>
            )}
          </div>

          {/* Resumo exibido após a pesquisa de um livro (usa apenas a capa real do livro ou placeholder) */}
          {showLookupSummary && (
            <div className="rounded-xl overflow-hidden border border-[#E2D9C9] bg-[#FBF7F0] flex items-center gap-3.5 p-3">
              {coverUrl ? (
                <img
                  src={coverUrl}
                  alt={title || 'Capa do livro'}
                  className="w-20 h-24 object-cover rounded-lg border border-[#D8CEBC] shrink-0 bg-[#EFE9DE]"
                />
              ) : (
                <div
                  className="w-20 h-24 rounded-lg border border-[#D8CEBC] shrink-0 flex flex-col items-center justify-center gap-1 text-[#FAF6EE] px-1 text-center"
                  style={{ backgroundColor: spineColor }}
                >
                  <BookOpen className="w-5 h-5 opacity-85" />
                  <span className="text-[10px] leading-tight line-clamp-2 opacity-90">
                    Sem capa
                  </span>
                </div>
              )}
              <div className="space-y-1 min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#24473A]">
                  Livro pesquisado via ISBN
                </p>
                <p className="text-sm font-semibold text-[#1D221F] truncate">
                  {title || 'Confira os dados abaixo'}
                </p>
                <p className="text-xs text-[#4B534E] truncate">
                  {author || 'Autor não informado'}
                </p>
                <p className="text-[11px] text-[#767E78]">
                  Revise as informações e clique em <strong>Adicionar à estante</strong>.
                </p>
              </div>
            </div>
          )}

          {/* Main Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#4B534E] mb-1">
                Título <span className="text-[#B85C38]">*</span>
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex: Dom Casmurro"
                className="w-full px-3 py-2 rounded-lg border border-[#D8CEBC] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/30"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4B534E] mb-1">
                Autor(a) <span className="text-[#B85C38]">*</span>
              </label>
              <input
                type="text"
                required
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="Ex: Machado de Assis"
                className="w-full px-3 py-2 rounded-lg border border-[#D8CEBC] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/30"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4B534E] mb-1">Gênero / Categoria</label>
              <input
                list="genre-options"
                type="text"
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                placeholder="Romance, História..."
                className="w-full px-3 py-2 rounded-lg border border-[#D8CEBC] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/30"
              />
              <datalist id="genre-options">
                {COMMON_GENRES.map((g) => (
                  <option key={g} value={g} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4B534E] mb-1">Editora</label>
              <input
                type="text"
                value={publisher}
                onChange={(e) => setPublisher(e.target.value)}
                placeholder="Ex: Companhia das Letras"
                className="w-full px-3 py-2 rounded-lg border border-[#D8CEBC] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/30"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#4B534E] mb-1">Ano</label>
                <input
                  type="number"
                  min={1400}
                  max={2100}
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  placeholder="2024"
                  className="w-full px-3 py-2 rounded-lg border border-[#D8CEBC] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/30"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4B534E] mb-1">Páginas</label>
                <input
                  type="number"
                  min={1}
                  max={10000}
                  value={pages}
                  onChange={(e) => setPages(e.target.value)}
                  placeholder="320"
                  className="w-full px-3 py-2 rounded-lg border border-[#D8CEBC] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/30"
                />
              </div>
            </div>
          </div>

          {/* Physical Location Picker */}
          <div className="p-4 rounded-xl bg-[#FBF7F0] border border-[#E2D9C9] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#4B534E]">
                Localização na Estante
              </span>
              {selectedShelf && (
                <span className="font-mono text-xs font-semibold text-[#24473A] bg-[#E3ECE7] px-2 py-0.5 rounded">
                  {selectedShelf.code} · P{shelfLevel} · {String(position).padStart(2, '0')}
                </span>
              )}
            </div>
            <div className={`grid grid-cols-1 gap-3 ${editingBook ? 'sm:grid-cols-3' : 'sm:grid-cols-4'}`}>
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-[11px] font-medium text-[#767E78]">Estante</label>
                  {onCreateShelf && (
                    <button
                      type="button"
                      onClick={() => setShowNewShelf((v) => !v)}
                      className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#24473A] hover:underline cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      Nova estante
                    </button>
                  )}
                </div>
                <select
                  value={shelfId}
                  onChange={(e) => handleShelfChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D8CEBC] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/30"
                >
                  {shelves.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} — {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#767E78] mb-1">
                  Prateleira (de cima p/ baixo)
                </label>
                <select
                  value={shelfLevel}
                  onChange={(e) => handleLevelChange(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-[#D8CEBC] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/30"
                >
                  {Array.from({ length: maxLevels }, (_, i) => i + 1).map((lvl) => (
                    <option key={lvl} value={lvl}>
                      P{lvl}
                      {selectedShelf?.shelfLabels?.[lvl] ? ` — ${selectedShelf.shelfLabels[lvl]}` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#767E78] mb-1">
                  Posição (esq. p/ dir.)
                </label>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={position}
                  onChange={(e) => setPosition(Math.max(1, Number(e.target.value)))}
                  className="w-full px-3 py-2 rounded-lg border border-[#D8CEBC] bg-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/30"
                />
              </div>
              {!editingBook && (
                <div>
                  <label className="block text-[11px] font-medium text-[#767E78] mb-1">
                    Exemplares
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                    className="w-full px-3 py-2 rounded-lg border border-[#D8CEBC] bg-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/30"
                  />
                </div>
              )}
            </div>
            {showNewShelf && onCreateShelf && (
              <div className="rounded-lg border border-[#D8CEBC] bg-white p-3 space-y-2.5">
                <div className="text-[11px] font-semibold text-[#24473A]">
                  Cadastrar nova estante
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={newShelfName}
                    onChange={(e) => setNewShelfName(e.target.value)}
                    placeholder="Nome (ex: Escritório)"
                    className="sm:col-span-1 px-2.5 py-1.5 rounded-lg border border-[#D8CEBC] text-xs focus:outline-none focus:ring-2 focus:ring-[#24473A]/30"
                  />
                  <input
                    type="text"
                    value={newShelfCode}
                    onChange={(e) => setNewShelfCode(e.target.value)}
                    placeholder={`Código (ex: E${shelves.length + 1})`}
                    className="px-2.5 py-1.5 rounded-lg border border-[#D8CEBC] font-mono text-xs uppercase focus:outline-none focus:ring-2 focus:ring-[#24473A]/30"
                  />
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={newShelfLevels}
                    onChange={(e) => setNewShelfLevels(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                    placeholder="Prateleiras"
                    className="px-2.5 py-1.5 rounded-lg border border-[#D8CEBC] font-mono text-xs focus:outline-none focus:ring-2 focus:ring-[#24473A]/30"
                  />
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewShelf(false)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-medium text-[#4B534E] hover:bg-[#EFE9DE] cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleQuickCreateShelf}
                    disabled={!newShelfName.trim()}
                    className="px-3 py-1 rounded-lg bg-[#24473A] hover:bg-[#1B362C] text-white text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    Criar e selecionar
                  </button>
                </div>
              </div>
            )}
            {!editingBook && quantity > 1 && (
              <p className="text-[11px] text-[#24473A] font-medium">
                Serão cadastrados {quantity} exemplares em sequência nas posições {String(position).padStart(2, '0')} até {String(position + quantity - 1).padStart(2, '0')}.
              </p>
            )}
            {conflictingBook && (
              <div className="flex items-center justify-between gap-2 text-xs text-[#875813] bg-[#F7EFE0] border border-[#E5C9A8] rounded-lg px-3 py-2">
                <span className="flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  Posição ocupada por “{conflictingBook.title}”.
                </span>
                <button
                  type="button"
                  onClick={() => setPosition(getNextAvailablePosition(existingBooks, shelfId, shelfLevel))}
                  className="font-semibold underline shrink-0 cursor-pointer"
                >
                  Usar próxima livre
                </button>
              </div>
            )}
          </div>

          {/* Reading status, Rating, Spine color */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#4B534E] mb-1.5">Status de leitura</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { value: 'lido', label: 'Lido' },
                    { value: 'lendo', label: 'Lendo' },
                    { value: 'nao_lido', label: 'Não lido' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setReadStatus(opt.value)}
                    className={`py-2 px-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      readStatus === opt.value
                        ? 'bg-[#24473A] text-white border-[#24473A]'
                        : 'bg-white text-[#4B534E] border-[#D8CEBC] hover:bg-[#F6F2EA]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4B534E] mb-1.5">Avaliação (opcional)</label>
              <div className="flex items-center gap-1.5 h-[38px]">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(rating === star ? 0 : star)}
                    className="p-1 cursor-pointer"
                    aria-label={`${star} estrelas`}
                  >
                    <Star
                      className={`w-5 h-5 transition-colors ${
                        star <= rating
                          ? 'fill-[#C48A3A] text-[#C48A3A]'
                          : 'text-[#D2C7B5] hover:text-[#C48A3A]'
                      }`}
                    />
                  </button>
                ))}
                {rating > 0 && (
                  <span className="text-xs text-[#767E78] ml-1">{rating}/5</span>
                )}
              </div>
            </div>
          </div>

          {/* Spine Color */}
          <div>
            <label className="block text-xs font-medium text-[#4B534E] mb-1.5">
              Cor da lombada na estante visual
            </label>
            <div className="flex flex-wrap gap-2">
              {SPINE_PALETTE.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setSpineColor(hex)}
                  className={`w-7 h-7 rounded-md transition-transform cursor-pointer ${
                    spineColor === hex ? 'ring-2 ring-offset-2 ring-[#1D221F] scale-110' : 'hover:scale-105'
                  }`}
                  style={{ backgroundColor: hex }}
                  aria-label={`Cor ${hex}`}
                />
              ))}
            </div>
          </div>

          {/* Cover URL & Notes */}
          <div className="grid grid-cols-1 gap-4">
            <div className="flex items-start gap-4">
              <button
                type="button"
                onClick={() => setCameraOpen(true)}
                title="Clique ou toque para abrir a câmera e capturar a nova capa"
                className="group relative w-20 h-28 rounded-lg border border-[#D8CEBC] bg-[#F6F2EA] overflow-hidden shrink-0 flex items-center justify-center cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#24473A]/40"
              >
                {coverUrl ? (
                  <img
                    src={coverUrl}
                    alt={title || 'Capa do livro'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-1 text-[#767E78] px-1 text-center">
                    <Camera className="w-5 h-5" />
                    <span className="text-[10px] leading-tight">Enviar capa</span>
                  </div>
                )}
                <div className="absolute inset-0 bg-[#1D221F]/55 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-[10px] font-medium gap-1">
                  <Camera className="w-4 h-4" />
                  <span>Abrir câmera</span>
                </div>
              </button>
              <input
                ref={coverFileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleCoverFileChange}
                className="hidden"
              />
              <div className="flex-1 min-w-0 space-y-2">
                <div>
                  <label className="block text-xs font-medium text-[#4B534E] mb-1">
                    Capa do livro (tire uma foto ou informe a URL)
                  </label>
                  <input
                    type="url"
                    value={coverUrl}
                    onChange={(e) => setCoverUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-lg border border-[#D8CEBC] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/30"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCameraOpen(true)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D8CEBC] bg-white hover:bg-[#F6F2EA] text-[#1D221F] text-xs font-medium whitespace-nowrap transition-colors cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5 text-[#B85C38] shrink-0" />
                    <span>Tirar foto da capa</span>
                  </button>
                  <span className="text-[11px] text-[#767E78]">
                    Com ajuste de corte após a foto.
                  </span>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4B534E] mb-1">Sinopse / Descrição</label>
              <textarea
                rows={2}
                value={synopsis}
                onChange={(e) => setSynopsis(e.target.value)}
                placeholder="Breve resumo do livro..."
                className="w-full px-3 py-2 rounded-lg border border-[#D8CEBC] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/30 resize-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4B534E] mb-1">Anotações pessoais</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex: Presente de aniversário, edição autografada..."
                className="w-full px-3 py-2 rounded-lg border border-[#D8CEBC] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/30"
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[#E2D9C9] bg-[#FBF7F0] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-medium text-[#4B534E] hover:bg-[#EFE9DE] transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            ref={submitButtonRef}
            type="submit"
            className="px-5 py-2 rounded-xl bg-[#B85C38] hover:bg-[#97482A] text-white text-sm font-medium transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#24473A]"
          >
            {editingBook
              ? 'Salvar alterações'
              : quantity > 1
                ? `Adicionar ${quantity} exemplares`
                : 'Adicionar à estante'}
          </button>
        </div>
      </form>

      <CameraCaptureModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={(dataUrl) => {
          setCameraOpen(false);
          setPendingCoverCropSrc(dataUrl);
        }}
      />

      <ImageCropModal
        open={Boolean(pendingCoverCropSrc)}
        imageSrc={pendingCoverCropSrc}
        title="Ajustar recorte da capa"
        subtitle="Arraste as bordas laterais, de cima ou de baixo."
        confirmLabel="Usar esta capa"
        onCancel={() => setPendingCoverCropSrc(null)}
        onConfirm={(croppedDataUrl) => {
          setCoverUrl(croppedDataUrl);
          setPendingCoverCropSrc(null);
        }}
      />
    </div>
  );
};

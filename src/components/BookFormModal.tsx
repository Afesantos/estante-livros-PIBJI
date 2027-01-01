import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Loader2,
  AlertTriangle,
  Star,
  Sparkles,
  Check,
  Plus,
  Camera,
  BookOpen,
  PenLine,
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
  preferredShelfId?: string;
  isCopyMode?: boolean;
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

const RealisticBarcodeCameraIcon: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <svg viewBox="0 0 96 96" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
    {/* Background soft halo */}
    <rect x="6" y="6" width="84" height="84" rx="22" fill="#FDF3EF" />
    {/* Smartphone / Scanner body */}
    <rect x="20" y="12" width="56" height="72" rx="11" fill="#1D221F" />
    <rect x="23" y="15" width="50" height="66" rx="8.5" fill="#2A312D" />
    {/* Screen area */}
    <rect x="25" y="21" width="46" height="52" rx="4" fill="#F8F5F0" />
    {/* Camera speaker notch */}
    <rect x="41" y="17.2" width="14" height="2.2" rx="1.1" fill="#4B534E" />
    {/* Subtle book back inside screen */}
    <rect x="30" y="28" width="36" height="36" rx="3" fill="#FFFFFF" stroke="#E2D9C9" strokeWidth="1" />
    {/* EAN-13 Barcode bars */}
    <g fill="#1D221F">
      <rect x="34" y="34" width="1.6" height="20" />
      <rect x="37" y="34" width="1" height="20" />
      <rect x="40" y="34" width="2.4" height="17" />
      <rect x="44" y="34" width="1.2" height="17" />
      <rect x="47" y="34" width="2.8" height="17" />
      <rect x="51.2" y="34" width="1" height="20" />
      <rect x="53.4" y="34" width="1" height="20" />
      <rect x="56" y="34" width="2" height="17" />
      <rect x="59.4" y="34" width="1.2" height="17" />
      <rect x="61.8" y="34" width="1.6" height="20" />
    </g>
    <text x="34" y="59" fontFamily="monospace" fontSize="5" fill="#4B534E" letterSpacing="0.8">
      978853591
    </text>
    {/* Corner focus brackets */}
    <path d="M29 33V27H35" stroke="#B85C38" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M67 33V27H61" stroke="#B85C38" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M29 59V65H35" stroke="#B85C38" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M67 59V65H61" stroke="#B85C38" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    {/* Laser scan line */}
    <rect x="27" y="44" width="42" height="2.4" rx="1.2" fill="#D95338" />
    <rect x="27" y="42.5" width="42" height="5.4" rx="2.7" fill="#D95338" fillOpacity="0.22" />
    {/* Shutter button */}
    <circle cx="48" cy="77" r="3" fill="#5D6660" />
    <circle cx="48" cy="77" r="1.8" fill="#FAF6EE" />
    {/* Gloss reflection */}
    <path d="M25 21H49L25 46V21Z" fill="#FFFFFF" fillOpacity="0.08" />
  </svg>
);

const RealisticManualEntryIcon: React.FC<{ className?: string }> = ({ className = 'w-16 h-16' }) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
    <rect x="6" y="6" width="52" height="52" rx="14" fill="#EEF4F0" />
    {/* Caderno / livro aberto realista */}
    <path d="M16 18C16 15.8 17.8 14 20 14H32V49H20C17.8 49 16 47.2 16 45V18Z" fill="#24473A" />
    <path d="M48 18C48 15.8 46.2 14 44 14H32V49H44C46.2 49 48 47.2 48 45V18Z" fill="#356150" />
    <path d="M20 17H31V46H20C19.4 46 19 45.6 19 45V18C19 17.4 19.4 17 20 17Z" fill="#FFFDF9" />
    <path d="M33 17H44C44.6 17 45 17.4 45 18V45C45 45.6 44.6 46 44 46H33V17Z" fill="#F5F1E8" />
    {/* Linhas de texto no caderno */}
    <line x1="22" y1="23" x2="29" y2="23" stroke="#9AA8A0" strokeWidth="1.8" strokeLinecap="round" />
    <line x1="22" y1="28" x2="29" y2="28" stroke="#9AA8A0" strokeWidth="1.8" strokeLinecap="round" />
    <line x1="22" y1="33" x2="27" y2="33" stroke="#9AA8A0" strokeWidth="1.8" strokeLinecap="round" />
    <line x1="35" y1="23" x2="42" y2="23" stroke="#9AA8A0" strokeWidth="1.8" strokeLinecap="round" />
    <line x1="35" y1="28" x2="41" y2="28" stroke="#9AA8A0" strokeWidth="1.8" strokeLinecap="round" />
    {/* Caneta realista sobre o canto */}
    <path d="M37 45L49.5 32.5C50.7 31.3 52.7 31.3 53.9 32.5L54.5 33.1C55.7 34.3 55.7 36.3 54.5 37.5L42 50L35.5 51.5L37 45Z" fill="#D97742" stroke="#1D221F" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M37 45L42 50L35.5 51.5L37 45Z" fill="#F5D0A9" />
    <path d="M47.5 34.5L52.5 39.5" stroke="#FFFDF9" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

const RealisticBookCoverCameraIcon: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <svg viewBox="0 0 96 96" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
    {/* Background soft halo */}
    <rect x="6" y="6" width="84" height="84" rx="22" fill="#EEF4F1" />
    {/* Ground shadow */}
    <ellipse cx="48" cy="77" rx="22" ry="4.5" fill="#1D221F" fillOpacity="0.12" />
    {/* Book back cover & pages */}
    <path d="M29 22H65C67.2 22 69 23.8 69 26V72C69 74.2 67.2 76 65 76H29V22Z" fill="#183228" />
    <path d="M31 70H66V74H31C29.3 74 28 72.7 28 71C28 70.4 28.4 70 29 70H31Z" fill="#F2EDE3" />
    <line x1="33" y1="71.5" x2="65" y2="71.5" stroke="#D8CEBC" strokeWidth="0.9" />
    <line x1="33" y1="73" x2="65" y2="73" stroke="#D8CEBC" strokeWidth="0.9" />
    {/* Book front cover */}
    <rect x="26" y="18" width="40" height="53" rx="4" fill="#24473A" />
    {/* Spine highlight */}
    <rect x="26" y="18" width="6.5" height="53" rx="2" fill="#1B362C" />
    <line x1="32.5" y1="18" x2="32.5" y2="71" stroke="#3D6B5A" strokeWidth="0.9" />
    {/* Gold cover embossing */}
    <rect x="37" y="25" width="24" height="34" rx="2" stroke="#E5C9A8" strokeWidth="1" strokeOpacity="0.7" />
    <circle cx="49" cy="36" r="5.5" fill="#C48A3A" fillOpacity="0.9" />
    <rect x="40" y="46" width="18" height="2.4" rx="1.2" fill="#FAF6EE" fillOpacity="0.9" />
    <rect x="43" y="51" width="12" height="1.8" rx="0.9" fill="#E5C9A8" fillOpacity="0.8" />
    {/* Satin bookmark ribbon */}
    <path d="M55 71V80L58 77.5L61 80V71H55Z" fill="#B85C38" />
    {/* Camera badge overlapping top-right */}
    <circle cx="67" cy="27" r="13" fill="#FFFFFF" />
    <circle cx="67" cy="27" r="11" fill="#B85C38" />
    <path
      d="M61.5 24.5H63.5L64.8 22.8H69.2L70.5 24.5H72.5C73.3 24.5 74 25.2 74 26V31.5C74 32.3 73.3 33 72.5 33H61.5C60.7 33 60 32.3 60 31.5V26C60 25.2 60.7 24.5 61.5 24.5Z"
      fill="#FFFFFF"
    />
    <circle cx="67" cy="28.6" r="2.7" fill="#B85C38" />
    <circle cx="67" cy="28.6" r="1.4" fill="#1D221F" />
    <circle cx="66.2" cy="27.8" r="0.6" fill="#FFFFFF" />
    {/* Focus corners around cover */}
    <path d="M21 24V15H30" stroke="#24473A" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" strokeOpacity="0.55" />
    <path d="M21 66V75H30" stroke="#24473A" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" strokeOpacity="0.55" />
  </svg>
);

export const BookFormModal: React.FC<BookFormModalProps> = ({
  open,
  onClose,
  onSave,
  editingBook,
  prefillLookup,
  prefillIsbn,
  preferredShelfId,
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
  const [coverFallbackStep, setCoverFallbackStep] = useState(0);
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
  const mainScrollRef = useRef<HTMLElement | null>(null);
  const submitButtonRef = useRef<HTMLButtonElement | null>(null);
  const coverFileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingCoverCropSrc, setPendingCoverCropSrc] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [showLookupSummary, setShowLookupSummary] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [fetchMsg, setFetchMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const cleanedIsbnInput = cleanIsbn(isbn);
  const isbn13Valido = isValidIsbn13(cleanedIsbnInput);
  const isbn13Invalido =
    cleanedIsbnInput.length === 13 &&
    (cleanedIsbnInput.startsWith('978') || cleanedIsbnInput.startsWith('979')) &&
    !isbn13Valido;

  useEffect(() => {
    if (!open) return;
    setFetchMsg(null);
    setSaveError(null);
    setSaving(false);
    setShowNewShelf(false);
    setNewShelfName('');
    setNewShelfCode('');
    setNewShelfLevels(4);
    setPendingCoverCropSrc(null);
    setCameraOpen(false);
    setShowLookupSummary(Boolean(prefillLookup));
    setShowDetails(Boolean(editingBook || prefillLookup || prefillIsbn));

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
      setCoverFallbackStep(0);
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
      setCoverFallbackStep(0);
      setSpineColor(pickSpineColor(prefillLookup.title));
      setReadStatus('nao_lido');
      setRating(0);
      setSynopsis(prefillLookup.synopsis || '');
      setNotes('');
      const sId =
        preferredShelfId && shelves.some((s) => s.id === preferredShelfId)
          ? preferredShelfId
          : getRememberedShelfId(shelves);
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
      const sId =
        preferredShelfId && shelves.some((s) => s.id === preferredShelfId)
          ? preferredShelfId
          : getRememberedShelfId(shelves);
      setShelfId(sId);
      setShelfLevel(1);
      setPosition(sId ? getNextAvailablePosition(existingBooks, sId, 1) : 1);
      setQuantity(1);
    }
  }, [open, editingBook, prefillLookup, prefillIsbn, preferredShelfId, shelves.length]);

  useEffect(() => {
    if (!open || editingBook || prefillLookup || !prefillIsbn) return;
    const cleaned = cleanIsbn(prefillIsbn);
    if (!cleaned || cleaned.length < 10) return;

    let cancelled = false;
    setFetching(true);
    setFetchMsg(null);

    const timeoutId = window.setTimeout(() => {
      if (cancelled) return;
      cancelled = true;
      setFetching(false);
      setShowDetails(true);
      setFetchMsg({
        type: 'err',
        text: 'Nenhuma informação foi retornada da internet dentro do tempo limite. Preencha os dados necessários abaixo para concluir o cadastro.',
      });
    }, 8000);

    lookupBookByIsbn(cleaned)
      .then((data) => {
        if (cancelled) return;
        window.clearTimeout(timeoutId);
        if (!data) {
          setShowDetails(true);
          setFetchMsg({
            type: 'err',
            text: 'Nenhuma informação foi encontrada na internet para este ISBN. Preencha os dados necessários abaixo para realizar o cadastro.',
          });
          return;
        }
        applyLookupData(data);
        setShowDetails(true);
      })
      .catch((err) => {
        if (cancelled) return;
        window.clearTimeout(timeoutId);
        setShowDetails(true);
        setFetchMsg({
          type: 'err',
          text:
            err instanceof Error
              ? `Nenhuma informação foi retornada da internet (${err.message}). Preencha os dados abaixo para cadastrar o livro.`
              : 'Nenhuma informação foi retornada da internet. Preencha os dados abaixo para cadastrar o livro.',
        });
      })
      .finally(() => {
        window.clearTimeout(timeoutId);
        if (!cancelled) {
          setFetching(false);
          setShowDetails(true);
        }
      });

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [open, editingBook, prefillLookup, prefillIsbn]);

  useEffect(() => {
    if (!open) return;
    const scrollToTop = () => {
      if (mainScrollRef.current) {
        mainScrollRef.current.scrollTop = 0;
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    };

    scrollToTop();
    if (!showDetails || fetching) return;

    isbnInputRef.current?.blur();
    const raf = window.requestAnimationFrame(scrollToTop);
    const t1 = window.setTimeout(scrollToTop, 60);
    const t2 = window.setTimeout(scrollToTop, 180);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [open, showDetails, fetching, fetchMsg, prefillLookup, prefillIsbn, editingBook]);

  const handleCoverImageError = () => {
    const clean = (isbn || '').replace(/\D/g, '');
    if (coverFallbackStep === 0 && clean.length === 13) {
      setCoverFallbackStep(1);
      setCoverUrl(`https://covers.openlibrary.org/b/isbn/${encodeURIComponent(clean)}-L.jpg`);
      return;
    }
    if (coverFallbackStep <= 1 && clean.length === 13 && clean.startsWith('978')) {
      const body = clean.slice(3, 12);
      let sum = 0;
      for (let i = 0; i < 9; i++) {
        sum += parseInt(body[i], 10) * (10 - i);
      }
      const rem = (11 - (sum % 11)) % 11;
      const isbn10 = body + (rem === 10 ? 'X' : String(rem));
      setCoverFallbackStep(2);
      setCoverUrl(`https://covers.openlibrary.org/b/isbn/${encodeURIComponent(isbn10)}-L.jpg`);
      return;
    }
    setCoverFallbackStep(3);
    setCoverUrl('');
  };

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
    if (data.author && data.author.trim()) setAuthor(data.author.trim());
    if (data.publisher) setPublisher(data.publisher);
    if (data.year) setYear(String(data.year));
    if (data.pages) setPages(String(data.pages));
    if (data.genre) setGenre(data.genre);
    if (data.language) setLanguage(data.language);
    if (data.coverUrl) { setCoverUrl(data.coverUrl); setCoverFallbackStep(0); }
    if (data.synopsis) setSynopsis(data.synopsis);
    if (data.isbn) setIsbn(data.isbn);
    setSpineColor(pickSpineColor(data.title));
    setShowLookupSummary(true);
    setShowDetails(true);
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
        setShowDetails(true);
        setFetchMsg({
          type: 'err',
          text: 'Nenhuma informação foi encontrada na internet para este ISBN. Preencha os dados necessários abaixo para realizar o cadastro.',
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
    if (saving) return;
    if (!showDetails) return;
    setSaveError(null);

    if (!title.trim() || !author.trim()) {
      setSaveError('Informe o título e o autor do livro antes de salvar.');
      return;
    }

    const effectiveShelfId = shelfId || shelves[0]?.id || '';
    if (!effectiveShelfId || !shelves.some((s) => s.id === effectiveShelfId)) {
      setSaveError('É necessário incluir pelo menos uma estante para o registro do livro.');
      if (onCreateShelf) {
        setShowNewShelf(true);
      }
      return;
    }

    const clampedLevel = Math.max(1, Math.min(maxLevels, Number(shelfLevel) || 1));
    const safePosition = Math.max(1, Number(position) || 1);

    setSaving(true);
    try {
      saveRememberedShelfId(effectiveShelfId);
      const finalIsbn = isbn.trim() || generateInternalCode(existingBooks.length + 1);
      onSave(
        {
          title: title.trim(),
          subtitle: subtitle.trim() || undefined,
          author: author.trim(),
          isbn:
            cleanIsbn(finalIsbn).length >= 10 && !finalIsbn.toUpperCase().startsWith('EXL-')
              ? cleanIsbn(finalIsbn)
              : finalIsbn.trim(),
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
          shelfId: effectiveShelfId,
          shelfLevel: clampedLevel,
          position: safePosition,
          finishedAt:
            readStatus === 'lido'
              ? editingBook?.finishedAt || new Date().toISOString().slice(0, 10)
              : undefined,
        },
        editingBook?.id,
        editingBook ? 1 : quantity
      );
      setSaving(false);
      window.setTimeout(() => {
        onClose();
      }, 0);
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : 'Não foi possível salvar o livro. Tente novamente.'
      );
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-white no-print flex flex-col">
      <form onSubmit={handleSubmit} className="w-full h-full flex flex-col bg-white">
        {/* Top Bar */}
        <header className="shrink-0 bg-white border-b border-[#EAEAEA] px-4 sm:px-8 py-4">
          <div className="max-w-2xl mx-auto flex items-center justify-between gap-4">
            <div className="min-w-0">
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#1D221F] truncate">
                {editingBook ? 'Editar livro' : 'Registrar novo livro'}
              </h2>
              <p className="text-xs sm:text-sm text-[#767E78] mt-0.5">
                {showDetails
                  ? 'Revise os dados encontrados e adicione o livro à sua estante'
                  : 'Escolha como deseja encontrar o livro'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2.5 rounded-full hover:bg-[#F5F5F5] text-[#4B534E] transition-colors cursor-pointer shrink-0"
              aria-label="Fechar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Scrollable Content */}
                {/* Tela de transição "Consultando ISBN..." enquanto busca os dados */}
        {fetching && showDetails && (
          <div className="flex-1 flex items-center justify-center bg-[#0D100E] px-6 py-10">
            <div className="w-full max-w-sm rounded-2xl bg-[#161B18] border border-white/15 shadow-2xl p-6 text-center space-y-4">
              <div className="relative w-full h-36 rounded-xl overflow-hidden border border-white/10 bg-black/60">
                <img
                  src="./scan-me.jpeg"
                  alt="Consultando ISBN"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                  }}
                  className="w-full h-full object-cover opacity-85"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#161B18] via-black/30 to-transparent flex items-end justify-center pb-2.5">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/70 text-[#FAF6EE] text-[11px] font-medium border border-white/10">
                    <BookOpen className="w-3.5 h-3.5 text-[#7EC19F]" />
                    Consultando bases
                  </span>
                </div>
              </div>
              <div className="space-y-1">
                <h3 className="font-display text-lg font-semibold text-[#FAF6EE]">
                  Consultando ISBN...
                </h3>
                <p className="text-xs text-[#A7B2AA]">
                  Aguarde enquanto trazemos título, autor, capa e demais dados do livro.
                </p>
              </div>
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/50 border border-white/15 font-mono text-xs font-semibold text-[#7EC19F]">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                {cleanedIsbnInput || isbn}
              </div>
            </div>
          </div>
        )}

        <main
          ref={mainScrollRef}
          className={`flex-1 overflow-y-auto overflow-x-hidden px-4 sm:px-8 py-6 sm:py-8 transition-colors duration-300 ${
            fetching && showDetails ? 'hidden' : ''
          } ${
            showDetails && fetchMsg?.type === 'ok'
              ? 'bg-[#D7EFE0]/80'
              : showDetails && fetchMsg?.type === 'err'
              ? 'bg-[#FADBD8]/80'
              : 'bg-white'
          }`}
        >
          <div className="max-w-2xl mx-auto space-y-6">
            {/* Search / Capture Options (exibida apenas na tela inicial de registro) */}
            {!showDetails && (
              <section className="space-y-5">
                {/* Botões principais com ícones realistas */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenScanner();
                    }}
                    style={{ backgroundColor: '#FAF6EE', borderColor: '#E2D9C9', color: '#1D221F' }}
                    className="group w-full flex flex-col items-center justify-center gap-3 p-5 sm:p-6 rounded-2xl !bg-[#FAF6EE] hover:!bg-[#F2EBE0] border !border-[#E2D9C9] hover:!border-[#C8BCA6] shadow-sm transition-all cursor-pointer text-center"
                  >
                    <RealisticBarcodeCameraIcon className="w-16 h-16 transition-transform group-hover:scale-105" />
                    <div className="space-y-0.5">
                      <span className="block text-base font-semibold !text-[#1D221F]">
                        Usar câmera
                      </span>
                      <span className="block text-xs !text-[#5B635E]">
                        Aponte para o código de barras na contracapa
                      </span>
                    </div>
                  </button>

                  <CoverIsbnScannerButton
                    label="Tirar Foto da Capa"
                    onSelectResult={(result) => applyLookupData(result, 'leitura da capa')}
                    className="group w-full flex flex-col items-center justify-center gap-3 p-5 sm:p-6 rounded-2xl !bg-[#FAF6EE] hover:!bg-[#F2EBE0] border !border-[#E2D9C9] hover:!border-[#C8BCA6] shadow-sm transition-all cursor-pointer text-center !text-[#1D221F]"
                  >
                    <RealisticBookCoverCameraIcon className="w-16 h-16 transition-transform group-hover:scale-105" />
                    <div className="space-y-0.5">
                      <span className="block text-base font-semibold !text-[#1D221F]">
                        Tirar Foto da Capa
                      </span>
                      <span className="block text-xs !text-[#5B635E]">
                        Identifique o livro pela capa
                      </span>
                    </div>
                  </CoverIsbnScannerButton>
                </div>

                {/* Card/Botão Preencher Manualmente (mesmo estilo e imagem realista dos cards anteriores) */}
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setShowDetails(true)}
                    style={{ backgroundColor: '#FAF6EE', borderColor: '#E2D9C9', color: '#1D221F' }}
                    className="group w-full flex flex-col items-center justify-center gap-3 p-5 sm:p-6 rounded-2xl !bg-[#FAF6EE] hover:!bg-[#F2EBE0] border !border-[#E2D9C9] hover:!border-[#C8BCA6] shadow-sm transition-all cursor-pointer text-center"
                  >
                    <RealisticManualEntryIcon className="w-16 h-16 transition-transform group-hover:scale-105" />
                    <div className="space-y-0.5">
                      <span className="block text-base font-semibold !text-[#1D221F] leading-snug whitespace-pre-line">
                        {'Preencher\nManualmente'}
                      </span>
                      <span className="block text-xs !text-[#5B635E]">
                        Informe todos os dados do livro sem código de barras
                      </span>
                    </div>
                  </button>
                </div>
              </section>
            )}

            {showDetails && (
              <section className="space-y-6">
                {/* Resumo exibido após a pesquisa de um livro */}
                {showLookupSummary && (
                  <div className="rounded-2xl border border-[#EAEAEA] bg-[#FAFAFA] flex items-center gap-4 p-3.5">
                    <div className="shrink-0 flex flex-col items-center gap-1.5">
                      {coverUrl ? (
                        <img
                          src={coverUrl}
                          onError={handleCoverImageError}
                          alt={title || 'Capa do livro'}
                          className="w-20 h-24 object-cover rounded-xl border border-[#E0E0E0] bg-white"
                        />
                      ) : (
                        <div
                          className="w-20 h-24 rounded-xl border border-[#E0E0E0] flex flex-col items-center justify-center gap-1 text-[#FAF6EE] px-1 text-center"
                          style={{ backgroundColor: spineColor }}
                        >
                          <BookOpen className="w-5 h-5 opacity-85" />
                          <span className="text-[10px] leading-tight line-clamp-2 opacity-90">
                            Sem capa
                          </span>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => setCameraOpen(true)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[#D8CEBC] bg-white hover:bg-[#F6F2EA] text-[10px] font-medium text-[#24473A] cursor-pointer"
                      >
                        <Camera className="w-3 h-3" />
                        Foto / Capa
                      </button>
                    </div>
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
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="block text-xs font-medium text-[#4B534E]">
                        ISBN / Código interno
                      </label>
                      <button
                        type="button"
                        onClick={() => setIsbn(generateInternalCode(existingBooks.length + 1))}
                        className="text-[11px] font-medium text-[#24473A] hover:underline cursor-pointer"
                      >
                        Gerar código interno
                      </button>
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
                        placeholder="Ex: 9788535914849 (opcional)"
                        className={`flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border border-[#E0E0E0] bg-white font-mono focus:outline-none focus:ring-2 focus:ring-[#24473A]/20 transition-all ${
                          isbn.trim().length > 0
                            ? 'text-[21px] font-bold leading-tight'
                            : 'text-sm font-normal'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={handleAutoFillByIsbn}
                        disabled={fetching}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#24473A] hover:bg-[#1B362C] text-white text-xs font-medium disabled:opacity-60 cursor-pointer shrink-0 transition-colors"
                      >
                        {fetching ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" />
                        )}
                        Buscar dados
                      </button>
                    </div>
                    {isbn13Valido && (
                      <p className="text-xs flex items-center gap-1.5 text-[#24473A] font-medium mt-1.5">
                        <Check className="w-3.5 h-3.5" />
                        ISBN-13 válido ({cleanedIsbnInput})
                      </p>
                    )}
                    {isbn13Invalido && (
                      <p className="text-xs flex items-center gap-1.5 text-[#8E2A23] mt-1.5">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        ISBN-13 com dígito verificador inválido. Confira o código lido.
                      </p>
                    )}
                    {fetchMsg && (
                      <p
                        className={`text-xs flex items-center gap-1.5 mt-1.5 ${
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
                      <div className="pt-2 flex items-center gap-3">
                        <div className="bg-white px-2.5 py-1 rounded-lg border border-[#EAEAEA]">
                          <BarcodeDisplay value={isbn.trim()} height={26} width={1.2} fontSize={9} />
                        </div>
                        <span className="text-[11px] text-[#767E78]">Prévia do código de barras</span>
                      </div>
                    )}
                  </div>
                </div>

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
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E0E0E0] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/20"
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
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E0E0E0] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/20"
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
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E0E0E0] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/20"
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
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E0E0E0] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/20"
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
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#E0E0E0] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/20"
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
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#E0E0E0] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/20"
                      />
                    </div>
                  </div>
                </div>

                {/* Physical Location Picker */}
                <div className="p-4 rounded-2xl bg-[#FAFAFA] border border-[#EAEAEA] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#4B534E]">
                      Estante e Prateleira de destino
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
                        className="w-full px-3 py-2 rounded-xl border border-[#E0E0E0] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/20"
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
                        className="w-full px-3 py-2 rounded-xl border border-[#E0E0E0] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/20"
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
                        className="w-full px-3 py-2 rounded-xl border border-[#E0E0E0] bg-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/20"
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
                          className="w-full px-3 py-2 rounded-xl border border-[#E0E0E0] bg-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/20"
                        />
                      </div>
                    )}
                  </div>
                  {showNewShelf && onCreateShelf && (
                    <div className="rounded-xl border border-[#E0E0E0] bg-white p-3 space-y-2.5">
                      <div className="text-[11px] font-semibold text-[#24473A]">
                        Cadastrar nova estante
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={newShelfName}
                          onChange={(e) => setNewShelfName(e.target.value)}
                          placeholder="Nome (ex: Escritório)"
                          className="sm:col-span-1 px-2.5 py-1.5 rounded-lg border border-[#E0E0E0] text-xs focus:outline-none focus:ring-2 focus:ring-[#24473A]/20"
                        />
                        <input
                          type="text"
                          value={newShelfCode}
                          onChange={(e) => setNewShelfCode(e.target.value)}
                          placeholder={`Código (ex: E${shelves.length + 1})`}
                          className="px-2.5 py-1.5 rounded-lg border border-[#E0E0E0] font-mono text-xs uppercase focus:outline-none focus:ring-2 focus:ring-[#24473A]/20"
                        />
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={newShelfLevels}
                          onChange={(e) => setNewShelfLevels(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                          placeholder="Prateleiras"
                          className="px-2.5 py-1.5 rounded-lg border border-[#E0E0E0] font-mono text-xs focus:outline-none focus:ring-2 focus:ring-[#24473A]/20"
                        />
                      </div>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowNewShelf(false)}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-medium text-[#4B534E] hover:bg-[#F5F5F5] cursor-pointer"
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

                {/* Reading status, Rating */}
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
                          className={`py-2 px-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                            readStatus === opt.value
                              ? 'bg-[#24473A] text-white border-[#24473A]'
                              : 'bg-white text-[#4B534E] border-[#E0E0E0] hover:bg-[#FAFAFA]'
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
                      className="group relative w-20 h-28 rounded-xl border border-[#E0E0E0] bg-[#FAFAFA] overflow-hidden shrink-0 flex items-center justify-center cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#24473A]/30"
                    >
                      {coverUrl ? (
                        <img
                          src={coverUrl}
                          onError={handleCoverImageError}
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
                          className="w-full px-3.5 py-2 rounded-xl border border-[#E0E0E0] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/20"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setCameraOpen(true)}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E0E0E0] bg-white hover:bg-[#FAFAFA] text-[#1D221F] text-xs font-medium whitespace-nowrap transition-colors cursor-pointer"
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
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E0E0E0] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/20 resize-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#4B534E] mb-1">Anotações pessoais</label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Ex: Presente de aniversário, edição autografada..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E0E0E0] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/20"
                    />
                  </div>
                </div>

                {/* Inline primary submit button inside result section */}
                <div className="pt-2">
                  {saveError && (
                    <div className="mb-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>{saveError}</span>
                    </div>
                  )}
                  <button
                    ref={submitButtonRef}
                    type="submit"
                    disabled={saving}
                    className="w-full py-3.5 px-5 rounded-xl bg-[#B85C38] hover:bg-[#97482A] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#24473A]"
                  >
                    {saving
                      ? 'Salvando...'
                      : editingBook
                        ? 'Salvar alterações'
                        : quantity > 1
                          ? `Adicionar ${quantity} exemplares`
                          : 'Adicionar à estante'}
                  </button>
                </div>
              </section>
            )}
          </div>
        </main>

        {/* Clean Fixed Footer with Cancel only */}
        <footer className="shrink-0 bg-white border-t border-[#EAEAEA] px-4 py-3.5 flex items-center justify-center">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 rounded-xl text-sm font-medium text-[#4B534E] hover:bg-[#F5F5F5] transition-colors cursor-pointer"
          >
            Cancelar
          </button>
        </footer>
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

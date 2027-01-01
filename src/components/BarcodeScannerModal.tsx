import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Zap,
  Keyboard,
  Check,
  BookOpen,
  X,
  Plus,
  Camera,
  Sparkles,
} from 'lucide-react';
import { BookItem, Bookshelf, ReadingStatus } from '../types';
import { lookupIsbnMetadata, normalizeIsbn } from '../services/isbnLookup';

interface ScannerPayload {
  title: string;
  author: string;
  isbn: string;
  publisher?: string;
  year?: number;
  pages?: number;
  coverUrl?: string;
  shelfId: string;
  status: ReadingStatus;
  tags: string[];
  availableForLoan: boolean;
  notes?: string;
}

interface BarcodeScannerModalProps {
  open: boolean;
  onClose: () => void;
  shelves: Bookshelf[];
  existingBooks?: BookItem[];
  onBookDetected: (isbn: string) => void;
  onSaveCatalogedBook?: (payload: ScannerPayload) => Promise<void> | void;
  onCreateShelf?: (name: string) => Promise<string | void> | string | void;
  onToast?: (msg: string, kind?: 'ok' | 'err') => void;
}

type ScanStep = 'camera' | 'detected' | 'catalog';

interface DetectedBookInfo {
  isbn: string;
  title: string;
  author: string;
  subtitle?: string;
  publisher?: string;
  year?: number;
  pages?: number;
  coverUrl?: string;
  category?: string;
  alreadyInLibrary: boolean;
}

const DEFAULT_TAGS = ['Literatura Brasileira', 'Clássicos', 'Humanidades'];

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({
  open,
  onClose,
  shelves,
  existingBooks = [],
  onBookDetected,
  onSaveCatalogedBook,
  onCreateShelf,
  onToast,
}) => {
  const [step, setStep] = useState<ScanStep>('camera');
  const [torchOn, setTorchOn] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualIsbn, setManualIsbn] = useState('');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [lookingUp, setLookingUp] = useState(false);
  const [lastScannedCode, setLastScannedCode] = useState<string>('');
  const [lookupStatusMsg, setLookupStatusMsg] = useState<string>('');
  const [lookupSource, setLookupSource] = useState<string>('');
  const [lookupFailed, setLookupFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  const [detected, setDetected] = useState<DetectedBookInfo | null>(null);

  // Step 3 catalog fields
  const [selectedShelfId, setSelectedShelfId] = useState<string>('');
  const [readingStatus, setReadingStatus] = useState<ReadingStatus>('nao_lido');
  const [tags, setTags] = useState<string[]>(['Clássicos']);
  const [newTagInput, setNewTagInput] = useState('');
  const [addingTag, setAddingTag] = useState(false);
  const [availableForLoan, setAvailableForLoan] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editAuthor, setEditAuthor] = useState('');
  const [editPublisher, setEditPublisher] = useState('');
  const [editYear, setEditYear] = useState('');
  const [editPages, setEditPages] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [newShelfName, setNewShelfName] = useState('');
  const [creatingShelf, setCreatingShelf] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);
  const handledRef = useRef(false);
  const onBookDetectedRef = useRef(onBookDetected);
  const existingBooksRef = useRef(existingBooks);
  const shelvesRef = useRef(shelves);

  useEffect(() => {
    onBookDetectedRef.current = onBookDetected;
  }, [onBookDetected]);

  useEffect(() => {
    existingBooksRef.current = existingBooks;
  }, [existingBooks]);

  useEffect(() => {
    shelvesRef.current = shelves;
  }, [shelves]);

  const stopCamera = useCallback(() => {
    if (scanTimerRef.current) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const processIsbnCode = useCallback(
    async (rawCode: string, bypassCache = false) => {
      if (handledRef.current && !bypassCache) return;
      const rawDigits = rawCode.replace(/[^0-9Xx]/g, '').toUpperCase();
      setLastScannedCode(rawDigits || rawCode.trim());
      const cleaned = normalizeIsbn(rawCode);
      if (!cleaned) {
        setLookupFailed(true);
        setLookupStatusMsg(`Código inválido (${rawDigits || rawCode}). Verifique o dígito verificador do ISBN-10 ou ISBN-13.`);
        onToast?.('Código lido não é um ISBN válido.', 'err');
        return;
      }
      handledRef.current = true;
      stopCamera();
      setLookingUp(true);
      setLookupFailed(false);
      setLookupSource('');
      setLookupStatusMsg(`Consultando Google Books e OpenLibrary para ISBN ${cleaned}...`);
      try {
        onBookDetectedRef.current(cleaned);
      } catch {
        // Não permitir que erro no componente pai trave o modal de busca
      }

      const already = existingBooksRef.current.some(
        (b) => normalizeIsbn(b.isbn || '') === cleaned
      );

      let info: DetectedBookInfo = {
        isbn: cleaned,
        title: `Livro ISBN ${cleaned}`,
        author: 'Autor não informado',
        category: 'Acervo',
        alreadyInLibrary: already,
      };

      try {
        let uiTimer: number | undefined;
        const meta = await Promise.race([
          lookupIsbnMetadata(cleaned, { bypassCache }),
          new Promise<null>((resolve) => {
            uiTimer = window.setTimeout(() => resolve(null), 5000);
          }),
        ]).finally(() => {
          if (uiTimer !== undefined) window.clearTimeout(uiTimer);
        });
        if (meta) {
          info = {
            isbn: cleaned,
            title: meta.title || info.title,
            author: meta.author || info.author,
            subtitle: meta.subtitle,
            publisher: meta.publisher,
            year: meta.year,
            pages: meta.pages,
            coverUrl: meta.coverUrl,
            category: meta.categories?.[0] || meta.genre || 'Acervo',
            alreadyInLibrary: already,
          };
          setLookupSource(meta.source || 'API externa');
          setLookupStatusMsg(`Dados encontrados via ${meta.source || 'internet'}.`);
          setLookupFailed(false);
        } else {
          setLookupFailed(true);
          setLookupStatusMsg('Nenhum resultado retornado pelas APIs (ou sem resposta em 2,5s). Você pode tentar novamente.');
        }
      } catch {
        setLookupFailed(true);
        setLookupStatusMsg('Falha de rede ao consultar o ISBN na internet.');
      } finally {
        setDetected(info);
        setEditTitle(info.title);
        setEditAuthor(info.author);
        setEditPublisher(info.publisher || '');
        setEditYear(info.year ? String(info.year) : '');
        setEditPages(info.pages ? String(info.pages) : '');
        setEditNotes(info.subtitle || '');
        setTags(info.category ? [info.category] : ['Acervo']);
        setLookingUp(false);
        setStep('detected');
      }
    },
    [stopCamera]
  );

  useEffect(() => {
    if (!open) {
      stopCamera();
      setStep('camera');
      setDetected(null);
      setManualOpen(false);
      setManualIsbn('');
      setCameraError(null);
      setLastScannedCode('');
      setLookupStatusMsg('');
      setLookupSource('');
      setLookupFailed(false);
      handledRef.current = false;
      return;
    }

    setSelectedShelfId((prev) => (prev && shelvesRef.current.some((s) => s.id === prev) ? prev : shelvesRef.current[0]?.id || ''));
    if (step !== 'camera') return;

    handledRef.current = false;
    let cancelled = false;

    const startCamera = async () => {
      setCameraError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Câmera indisponível neste navegador. Use "Digitar ISBN".');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }

        const BarcodeDetectorCtor = (
          window as unknown as {
            BarcodeDetector?: new (opts?: { formats?: string[] }) => {
              detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
            };
          }
        ).BarcodeDetector;

        if (BarcodeDetectorCtor) {
          const detector = new BarcodeDetectorCtor({
            formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'],
          });
          scanTimerRef.current = window.setInterval(async () => {
            const videoEl = videoRef.current;
            if (!videoEl || handledRef.current || cancelled) return;
            if (videoEl.readyState < 2 || videoEl.videoWidth === 0) return;
            try {
              const codes = await detector.detect(videoEl);
              const match = codes.find((c) => {
                return Boolean(normalizeIsbn(c.rawValue || ''));
              });
              if (match?.rawValue) {
                void processIsbnCode(match.rawValue);
              }
            } catch {
              // Ignora frame inválido
            }
          }, 450);
        }
      } catch {
        if (!cancelled) {
          setCameraError(
            'Não foi possível acessar a câmera. Verifique a permissão ou toque em "Digitar ISBN".'
          );
        }
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [open, step, stopCamera]);

  const toggleTorch = async () => {
    const next = !torchOn;
    setTorchOn(next);
    const track = streamRef.current?.getVideoTracks?.()[0];
    if (track && 'applyConstraints' in track) {
      try {
        await (track as MediaStreamTrack & {
          applyConstraints: (c: Record<string, unknown>) => Promise<void>;
        }).applyConstraints({ advanced: [{ torch: next }] });
      } catch {
        onToast?.('Lanterna não suportada neste aparelho.', 'err');
      }
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeIsbn(manualIsbn);
    if (!cleaned) {
      onToast?.('Informe um ISBN-10 ou ISBN-13 válido.', 'err');
      return;
    }
    setManualOpen(false);
    void processIsbnCode(cleaned);
  };

  const handleAddTag = () => {
    const clean = newTagInput.trim();
    if (!clean) return;
    if (!tags.includes(clean)) {
      setTags((prev) => [...prev, clean]);
    }
    setNewTagInput('');
    setAddingTag(false);
  };

  const handleCreateShelfInline = async () => {
    const clean = newShelfName.trim();
    if (!clean) {
      onToast?.('Informe um nome para a estante.', 'err');
      return;
    }
    if (!onCreateShelf) {
      onToast?.('Criação de estante indisponível nesta tela. Crie uma estante na aba Estantes.', 'err');
      return;
    }
    setCreatingShelf(true);
    try {
      const createdId = await onCreateShelf(clean);
      if (typeof createdId === 'string' && createdId) {
        setSelectedShelfId(createdId);
      }
      setNewShelfName('');
      onToast?.(`Estante "${clean}" criada!`, 'ok');
    } catch {
      onToast?.('Não foi possível criar a estante.', 'err');
    } finally {
      setCreatingShelf(false);
    }
  };

  const handleSaveCatalog = async () => {
    if (!detected) return;
    if (shelves.length === 0) {
      onToast?.('É necessário incluir pelo menos uma estante para o registro do livro.', 'err');
      return;
    }
    const validShelfId = selectedShelfId || shelves[0]?.id || '';
    if (!validShelfId || !shelves.some((s) => s.id === validShelfId)) {
      onToast?.('É necessário incluir pelo menos uma estante para o registro do livro.', 'err');
      return;
    }
    const cleanTitle = editTitle.trim();
    const cleanAuthor = editAuthor.trim();
    if (!cleanTitle || /^livro\s+isbn\s+/i.test(cleanTitle)) {
      onToast?.('Informe o título real do livro antes de salvar.', 'err');
      return;
    }
    if (!cleanAuthor || /^autor\s+n[aã]o\s+informado$/i.test(cleanAuthor)) {
      onToast?.('Informe o autor do livro antes de salvar.', 'err');
      return;
    }
    const cleanIsbn = (detected.isbn || '').replace(/[^0-9Xx]/g, '');
    if (cleanIsbn.length !== 10 && cleanIsbn.length !== 13) {
      onToast?.('ISBN incompleto ou inválido (exija 10 ou 13 dígitos).', 'err');
      return;
    }
    setSaving(true);
    try {
      const parsedYear = editYear.trim() ? Number(editYear.trim()) : undefined;
      const parsedPages = editPages.trim() ? Number(editPages.trim()) : undefined;
      const payload: ScannerPayload = {
        title: cleanTitle,
        author: cleanAuthor,
        isbn: detected.isbn,
        publisher: editPublisher.trim() || undefined,
        year: parsedYear && Number.isFinite(parsedYear) ? parsedYear : undefined,
        pages: parsedPages && Number.isFinite(parsedPages) ? parsedPages : undefined,
        coverUrl: detected.coverUrl,
        shelfId: validShelfId,
        status: readingStatus,
        tags,
        availableForLoan,
        notes: editNotes.trim() || undefined,
      };
      if (onSaveCatalogedBook) {
        await onSaveCatalogedBook(payload);
      }
      onToast?.(`"${payload.title}" adicionado à estante.`, 'ok');
      onClose();
    } catch (err) {
      onToast?.(
        err instanceof Error ? err.message : 'Falha ao salvar livro na estante.',
        'err'
      );
    } finally {
      setSaving(false);
    }
  };

  const suggestedTags = useMemo(
    () => DEFAULT_TAGS.filter((t) => !tags.includes(t)),
    [tags]
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] bg-[#141715] text-white flex flex-col overflow-hidden no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Escaneamento de Código de Barras ISBN"
    >
      {/* STEP 1: CAMERA & MIRA */}
      {step === 'camera' && (
        <div className="relative flex-1 flex flex-col bg-[#141715]">
          <video
            ref={videoRef}
            playsInline
            muted
            className="absolute inset-0 w-full h-full object-cover opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/65 via-black/25 to-black/75 pointer-events-none" />

          {/* Top Bar */}
          <header className="relative z-10 px-4 py-3.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="w-10 h-10 rounded-full bg-black/45 hover:bg-black/65 flex items-center justify-center cursor-pointer"
                aria-label="Voltar"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h1 className="m3-title-md tracking-tight">
                Escanear Código de Barras
              </h1>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleTorch}
                className={`w-10 h-10 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                  torchOn ? 'bg-[#C05A2C] text-white' : 'bg-black/45 hover:bg-black/65 text-white'
                }`}
                aria-label="Alternar lanterna"
                title={torchOn ? 'Desligar lanterna' : 'Ligar lanterna'}
              >
                <Zap className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setManualOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white text-[#1D221F] text-xs font-semibold shadow-sm cursor-pointer"
              >
                <Keyboard className="w-3.5 h-3.5" />
                Digitar ISBN
              </button>
            </div>
          </header>

          {/* Instruction Pill */}
          <div className="relative z-10 px-4 mt-2 flex justify-center">
            <div className="inline-flex items-center gap-2 rounded-full bg-black/65 backdrop-blur-xs px-4 py-2 text-xs text-white/95 border border-white/15">
              <Camera className="w-4 h-4 text-[#4ADE80]" />
              Aponte a câmera para o verso do livro
            </div>
          </div>

          {/* Reticle */}
          <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6">
            <div className="relative w-full max-w-[320px] h-44 flex items-center justify-center">
              <span className="absolute top-0 left-0 w-9 h-9 border-t-4 border-l-4 border-[#34D399] rounded-tl-xl" />
              <span className="absolute top-0 right-0 w-9 h-9 border-t-4 border-r-4 border-[#34D399] rounded-tr-xl" />
              <span className="absolute bottom-0 left-0 w-9 h-9 border-b-4 border-l-4 border-[#34D399] rounded-bl-xl" />
              <span className="absolute bottom-0 right-0 w-9 h-9 border-b-4 border-r-4 border-[#34D399] rounded-br-xl" />
              <div className="w-full h-0.5 bg-[#34D399] shadow-[0_0_12px_#34D399]" />
            </div>

            <p className="mt-4 text-xs sm:text-sm font-medium text-white/95 text-center">
              Alinhe o código de barras na área demarcada
            </p>

            {cameraError && (
              <p className="mt-3 max-w-sm rounded-xl bg-black/75 border border-white/20 px-3.5 py-2 text-xs text-amber-200 text-center">
                {cameraError}
              </p>
            )}

            {(lookingUp || lastScannedCode) && (
              <div className="mt-3 w-full max-w-sm rounded-2xl bg-black/85 border border-white/20 px-4 py-3 text-left text-xs text-white shadow-lg">
                <p className="text-[11px] uppercase tracking-wider font-semibold text-emerald-300">
                  {lookingUp ? 'Buscando na internet' : lookupFailed ? 'Atenção na busca' : 'Último código lido'}
                </p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-white">
                  ISBN {lastScannedCode || detected?.isbn}
                </p>
                <p className="mt-1 text-white/80">
                  {lookupStatusMsg || (lookingUp ? 'Consultando Google Books e OpenLibrary...' : '')}
                </p>
                {!lookingUp && lookupFailed && lastScannedCode && (
                  <button
                    type="button"
                    onClick={() => void processIsbnCode(lastScannedCode, true)}
                    className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#C05A2C] hover:bg-[#A64A21] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                  >
                    Tentar buscar novamente
                  </button>
                )}
              </div>
            )}

            {manualOpen && (
              <form
                onSubmit={handleManualSubmit}
                className="mt-4 w-full max-w-sm rounded-2xl bg-[#FAF6F1] text-[#1D221F] p-4 space-y-3 shadow-xl"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold">Digitar ISBN manualmente</p>
                  <button
                    type="button"
                    onClick={() => setManualOpen(false)}
                    className="p-1 text-[#767E78] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <input
                  type="text"
                  autoFocus
                  value={manualIsbn}
                  onChange={(e) => setManualIsbn(e.target.value)}
                  placeholder="Ex.: 9788535902778"
                  className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm font-mono"
                />
                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#C05A2C] hover:bg-[#A64A21] text-white text-xs font-semibold py-2.5 cursor-pointer"
                >
                  Identificar Livro
                </button>
              </form>
            )}
          </div>

          {/* Footer Torch & Tip */}
          <footer className="relative z-10 px-4 pb-6 pt-2 flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={toggleTorch}
              className="inline-flex items-center gap-1.5 rounded-full bg-black/65 border border-white/20 px-4 py-1.5 text-xs font-medium text-white cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5 text-amber-300" />
              {torchOn ? 'Ligado' : 'Desligado'}
            </button>
            <p className="text-[11px] text-white/75">
              Mantenha o livro plano e iluminado
            </p>
          </footer>
        </div>
      )}

      {/* STEP 2: CÓDIGO DETECTADO (IDENTIFICAÇÃO) */}
      {step === 'detected' && detected && (
        <div className="relative flex-1 flex flex-col bg-[#1E1C1A]">
          <div className="flex-1 flex flex-col items-center justify-center px-6 relative">
            <div className="relative w-full max-w-[300px] h-40 rounded-2xl border-2 border-[#34D399]/70 bg-white/5 flex flex-col items-center justify-center gap-2">
              <div className="w-12 h-12 rounded-2xl bg-[#22C55E] text-white flex items-center justify-center shadow-md">
                <Check className="w-7 h-7 stroke-[3]" />
              </div>
              <p className="text-sm font-bold text-white tracking-tight">
                Código detectado: {detected.isbn}
              </p>
            </div>
          </div>

          <div className="bg-[#FAF6F1] text-[#1D221F] rounded-t-[28px] px-5 pt-5 pb-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="m3-title-lg text-[#111512]">Livro Encontrado!</h2>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-full hover:bg-[#EFE9DE] text-[#4B534E] cursor-pointer"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-white border border-[#E2D9C9] p-3.5 flex items-center gap-3.5">
              {detected.coverUrl ? (
                <img
                  src={detected.coverUrl}
                  alt={detected.title}
                  className="w-12 h-16 rounded-lg object-cover border border-[#E2D9C9] shrink-0"
                />
              ) : (
                <div className="w-12 h-16 rounded-lg bg-[#6B2D26] text-white flex items-center justify-center text-[10px] font-bold text-center px-1 shrink-0">
                  {detected.title.slice(0, 14)}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-[#1D221F] truncate">
                  {detected.title} · {detected.author}
                </p>
                <p className="text-xs text-[#6B726C] truncate mt-0.5">
                  {[
                    detected.publisher,
                    detected.category,
                    detected.pages ? `${detected.pages} págs` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'Edição catalogada'}
                </p>
                <p className="text-[11px] font-mono text-[#767E78] mt-0.5">
                  ISBN {detected.isbn}
                </p>
              </div>
            </div>

            <p className="m3-body-sm text-[#4B534E] flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-[#24473A]" />
              {detected.alreadyInLibrary
                ? 'Este livro já consta no seu acervo.'
                : 'Este livro ainda não está no seu acervo.'}
            </p>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => setStep('catalog')}
                className="w-full rounded-full bg-[#C05A2C] hover:bg-[#A64A21] text-white m3-label-lg py-3.5 shadow-sm cursor-pointer"
              >
                Continuar e Adicionar
              </button>
              <button
                type="button"
                onClick={() => {
                  setDetected(null);
                  setStep('camera');
                }}
                className="w-full rounded-full border border-[#D8CEBC] bg-white hover:bg-[#EFE9DE] text-[#1D221F] m3-label-lg py-3 cursor-pointer"
              >
                Escanear outro livro
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 3: CATALOGAÇÃO & ADICIONAR À ESTANTE */}
      {step === 'catalog' && detected && (
        <div className="flex-1 flex flex-col bg-[#FAF6F1] text-[#1D221F] overflow-y-auto">
          <header className="sticky top-0 z-10 bg-[#FAF6F1]/95 backdrop-blur-xs border-b border-[#E6DDD0] px-4 py-3.5 flex items-center gap-3">
            <button
              type="button"
              onClick={() => setStep('detected')}
              className="p-1.5 -ml-1.5 rounded-full hover:bg-[#EFE9DE] text-[#1D221F] cursor-pointer"
              aria-label="Voltar"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="leading-tight">
              <h2 className="m3-title-md text-[#111512]">Adicionar ao Acervo</h2>
              <p className="text-xs text-[#767E78]">Concluindo cadastro</p>
            </div>
          </header>

          <div className="max-w-lg w-full mx-auto px-4 sm:px-6 py-5 space-y-5 flex-1">
            {/* Summary Card */}
            <div className="rounded-2xl bg-white border border-[#E2D9C9] p-3.5 flex items-center gap-3.5">
              {detected.coverUrl ? (
                <img
                  src={detected.coverUrl}
                  alt={editTitle || detected.title}
                  className="w-12 h-16 rounded-lg object-cover border border-[#E2D9C9] shrink-0"
                />
              ) : (
                <div className="w-12 h-16 rounded-lg bg-[#6B2D26] text-white flex items-center justify-center text-[10px] font-bold text-center px-1 shrink-0">
                  {editTitle.slice(0, 12) || 'Livro'}
                </div>
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full bg-transparent text-sm font-bold text-[#1D221F] focus:outline-none border-b border-transparent focus:border-[#C05A2C]"
                />
                <input
                  type="text"
                  value={editAuthor}
                  onChange={(e) => setEditAuthor(e.target.value)}
                  className="w-full bg-transparent text-xs text-[#6B726C] focus:outline-none border-b border-transparent focus:border-[#C05A2C]"
                />
                <p className="text-[11px] font-mono text-[#767E78]">ISBN {detected.isbn}</p>
              </div>
            </div>

            {/* Metadata to be saved */}
            <div className="rounded-2xl bg-white border border-[#E2D9C9] p-4 space-y-3">
              <p className="m3-label-md text-[#1D221F] font-semibold">
                Informações que serão salvas no seu acervo
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-[#4B534E]">Editora</label>
                  <input
                    type="text"
                    value={editPublisher}
                    onChange={(e) => setEditPublisher(e.target.value)}
                    placeholder="Ex.: Companhia das Letras"
                    className="w-full rounded-xl border border-[#D8CEBC] bg-[#FAF6F1] px-3 py-2 text-xs text-[#1D221F] focus:outline-none focus:border-[#C05A2C]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-[#4B534E]">Ano</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={editYear}
                      onChange={(e) => setEditYear(e.target.value)}
                      placeholder="Ex.: 2024"
                      className="w-full rounded-xl border border-[#D8CEBC] bg-[#FAF6F1] px-3 py-2 text-xs text-[#1D221F] focus:outline-none focus:border-[#C05A2C]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-[#4B534E]">Páginas</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={editPages}
                      onChange={(e) => setEditPages(e.target.value)}
                      placeholder="Ex.: 320"
                      className="w-full rounded-xl border border-[#D8CEBC] bg-[#FAF6F1] px-3 py-2 text-xs text-[#1D221F] focus:outline-none focus:border-[#C05A2C]"
                    />
                  </div>
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[#4B534E]">Observações / Subtítulo</label>
                <textarea
                  rows={2}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Anotações sobre a edição ou sinopse..."
                  className="w-full rounded-xl border border-[#D8CEBC] bg-[#FAF6F1] px-3 py-2 text-xs text-[#1D221F] focus:outline-none focus:border-[#C05A2C]"
                />
              </div>
            </div>

            {/* Shelf Check & Select / Create */}
            <div className="space-y-2">
              <label className="m3-label-md text-[#4B534E]">Estante de destino *</label>
              {shelves.length === 0 ? (
                <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 space-y-2.5">
                  <p className="text-xs font-semibold text-amber-900">
                    Nenhuma estante encontrada no seu perfil.
                  </p>
                  <p className="text-[11px] text-amber-800">
                    Crie uma estante agora para poder salvar este livro corretamente.
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newShelfName}
                      onChange={(e) => setNewShelfName(e.target.value)}
                      placeholder="Nome da nova estante (ex.: Principal)"
                      className="flex-1 rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs text-[#1D221F]"
                    />
                    <button
                      type="button"
                      disabled={creatingShelf}
                      onClick={() => void handleCreateShelfInline()}
                      className="rounded-xl bg-[#24473A] hover:bg-[#1B352B] text-white px-3.5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
                    >
                      {creatingShelf ? 'Criando...' : 'Criar'}
                    </button>
                  </div>
                </div>
              ) : (
                <select
                  value={selectedShelfId}
                  onChange={(e) => setSelectedShelfId(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3.5 py-2.5 text-sm text-[#1D221F] focus:outline-none focus:border-[#C05A2C]"
                >
                  {shelves.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Reading Status */}
            <div className="space-y-2">
              <p className="m3-label-md text-[#4B534E]">Status de Leitura</p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'nao_lido', label: 'Não lido (Fila)' },
                    { id: 'lendo', label: 'Lendo' },
                    { id: 'lido', label: 'Lido' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setReadingStatus(item.id)}
                    className={`rounded-xl border py-2 px-2.5 text-xs font-semibold cursor-pointer transition-colors ${
                      readingStatus === item.id
                        ? 'bg-[#24473A] text-white border-[#24473A]'
                        : 'bg-white text-[#4B534E] border-[#D8CEBC] hover:bg-[#EFE9DE]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Tags */}
            <div className="space-y-2">
              <p className="m3-label-md text-[#4B534E]">Marcadores / Etiquetas</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setAddingTag((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#C05A2C] text-[#C05A2C] px-3 py-1 text-xs font-semibold cursor-pointer hover:bg-[#C05A2C]/10"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Adicionar tag
                </button>
                {tags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setTags((prev) => prev.filter((t) => t !== tag))}
                    className="inline-flex items-center gap-1 rounded-full bg-white border border-[#D8CEBC] px-3 py-1 text-xs font-medium text-[#1D221F] cursor-pointer hover:bg-[#FDF5F4]"
                    title="Remover tag"
                  >
                    {tag} ×
                  </button>
                ))}
                {suggestedTags.slice(0, 2).map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setTags((prev) => [...prev, tag])}
                    className="rounded-full bg-[#F2ECE2] px-3 py-1 text-xs text-[#6B726C] hover:text-[#1D221F] cursor-pointer"
                  >
                    {tag}
                  </button>
                ))}
              </div>
              {addingTag && (
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={newTagInput}
                    onChange={(e) => setNewTagInput(e.target.value)}
                    placeholder="Nome da etiqueta..."
                    className="flex-1 rounded-xl border border-[#D8CEBC] bg-white px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddTag}
                    className="rounded-xl bg-[#24473A] text-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    Incluir
                  </button>
                </div>
              )}
            </div>

            {/* Available for Loan Toggle */}
            <label className="flex items-center justify-between gap-3 rounded-2xl bg-white border border-[#E2D9C9] px-4 py-3 cursor-pointer">
              <span className="text-sm font-medium text-[#1D221F]">
                Disponível para empréstimo
              </span>
              <input
                type="checkbox"
                checked={availableForLoan}
                onChange={(e) => setAvailableForLoan(e.target.checked)}
                className="w-4 h-4 accent-[#C05A2C]"
              />
            </label>

            {/* Primary & Secondary Actions */}
            <div className="space-y-2 pt-2">
              <button
                type="button"
                disabled={saving || shelves.length === 0}
                onClick={() => void handleSaveCatalog()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#C05A2C] hover:bg-[#A64A21] disabled:opacity-60 text-white text-sm font-semibold py-3.5 shadow-sm cursor-pointer"
              >
                <Check className="w-4 h-4" />
                {saving ? 'Salvando...' : 'Salvar na Estante'}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-full py-2.5 text-sm font-medium text-[#6B726C] hover:text-[#1D221F] cursor-pointer"
              >
                Descartar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

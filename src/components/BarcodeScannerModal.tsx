import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  Camera,
  CameraOff,
  Search,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  ScanBarcode,
  BookOpen,
  MapPin,
  Plus,
} from 'lucide-react';
import { Book, Bookshelf } from '../types';
import { lookupBookByIsbn, IsbnLookupResult } from '../services/isbnLookup';
import { cleanIsbn, formatIsbn, getLocationCode } from '../utils/location';
import { BarcodeDisplay } from './BarcodeDisplay';
import { BookCover } from './BookCover';

interface BarcodeScannerModalProps {
  open: boolean;
  onClose: () => void;
  existingBooks: Book[];
  shelves: Bookshelf[];
  onSelectLookupResult: (result: IsbnLookupResult) => void;
  onRegisterManualIsbn: (isbn: string) => void;
  onLocateExistingBook: (book: Book) => void;
}

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({
  open,
  onClose,
  existingBooks,
  shelves,
  onSelectLookupResult,
  onRegisterManualIsbn,
  onLocateExistingBook,
}) => {
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualIsbn, setManualIsbn] = useState('');
  const [loading, setLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [result, setResult] = useState<IsbnLookupResult | null>(null);
  const [matchedBook, setMatchedBook] = useState<Book | null>(null);
  const [lastScanned, setLastScanned] = useState<string | null>(null);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const readerId = 'ex-libris-barcode-reader';

  const stopCamera = async () => {
    try {
      if (scannerRef.current && scannerRef.current.isScanning) {
        await scannerRef.current.stop();
      }
      if (scannerRef.current) {
        scannerRef.current.clear();
      }
    } catch {
      // Ignore cleanup errors
    } finally {
      scannerRef.current = null;
      setCameraActive(false);
    }
  };

  useEffect(() => {
    if (!open) {
      stopCamera();
      setLookupError(null);
      setCameraError(null);
      setResult(null);
      setMatchedBook(null);
      setLastScanned(null);
      setManualIsbn('');
    }
    return () => {
      stopCamera();
    };
  }, [open]);

  const handleSearchCode = async (rawCode: string, forceRemoteLookup = false) => {
    const cleaned = cleanIsbn(rawCode);
    if (!cleaned) return;
    setLastScanned(cleaned);
    setManualIsbn(cleaned);
    setLookupError(null);
    setResult(null);

    const existing = existingBooks.find(
      (b) => cleanIsbn(b.isbn) === cleaned || b.isbn.trim().toUpperCase() === rawCode.trim().toUpperCase()
    );
    setMatchedBook(existing || null);

    // If book is already in catalog, show it immediately without an unnecessary loading spinner
    if (existing && !forceRemoteLookup) {
      return;
    }

    if (cleaned.length !== 10 && cleaned.length !== 13) {
      if (!existing) {
        setLookupError('Código lido não é um ISBN-10 ou ISBN-13. Você pode cadastrá-lo como código interno.');
      }
      return;
    }

    setLoading(true);
    try {
      const found = await lookupBookByIsbn(cleaned);
      if (found) {
        setResult(found);
      } else if (!existing) {
        setLookupError('Livro não encontrado nas bases Google Books / Open Library. Você pode cadastrar manualmente com este ISBN.');
      }
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Não foi possível consultar o ISBN agora.');
    } finally {
      setLoading(false);
    }
  };

  const startCamera = async () => {
    setCameraError(null);
    try {
      await stopCamera();
      const instance = new Html5Qrcode(readerId);
      scannerRef.current = instance;
      await instance.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: { width: 260, height: 150 },
        },
        async (decodedText) => {
          await stopCamera();
          handleSearchCode(decodedText);
        },
        () => {
          // Ignore per-frame decode misses
        }
      );
      setCameraActive(true);
    } catch {
      setCameraError(
        'Não foi possível acessar a câmera neste navegador/dispositivo. Verifique as permissões ou digite / use um leitor USB de código de barras abaixo.'
      );
      setCameraActive(false);
    }
  };

  if (!open) return null;

  const sampleIsbns = [
    { label: 'O Pequeno Príncipe', isbn: '9788522031443' },
    { label: 'O Alquimista', isbn: '9788576653721' },
    { label: 'Dom Quixote', isbn: '9788535916430' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1D221F]/55 backdrop-blur-[2px] p-4 no-print">
      <div className="bg-[#FFFDF9] border border-[#E2D9C9] rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2D9C9] bg-[#FBF7F0]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#24473A] text-[#FAF6EE] flex items-center justify-center">
              <ScanBarcode className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold leading-tight text-[#1D221F]">
                Escanear Código de Barras / ISBN
              </h2>
              <p className="text-xs text-[#767E78]">
                Câmera, leitor USB ou busca automática de dados do livro
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="p-2 rounded-lg hover:bg-[#EFE9DE] text-[#4B534E] transition-colors cursor-pointer"
            aria-label="Fechar scanner"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {/* Camera preview box */}
          <div className="rounded-xl border border-[#E2D9C9] bg-[#1D221F] overflow-hidden relative min-h-[210px] flex flex-col items-center justify-center text-center">
            <div id={readerId} className="w-full" />
            {!cameraActive && (
              <div className="p-6 flex flex-col items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-white/10 text-[#F5EBD6] flex items-center justify-center">
                  <Camera className="w-6 h-6" />
                </div>
                <div className="max-w-xs">
                  <p className="text-sm font-medium text-[#FAF6EE]">
                    Leitor óptico pela câmera
                  </p>
                  <p className="text-xs text-[#C6C2B9] mt-1">
                    Aponte para o código de barras EAN-13 na contracapa do livro ou para um QR Code da sua estante.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={startCamera}
                  className="mt-1 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#B85C38] hover:bg-[#97482A] text-white text-sm font-medium transition-colors cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  Ativar câmera
                </button>
              </div>
            )}
            {cameraActive && (
              <button
                type="button"
                onClick={stopCamera}
                className="mb-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-medium cursor-pointer"
              >
                <CameraOff className="w-3.5 h-3.5" />
                Parar câmera
              </button>
            )}
          </div>

          {cameraError && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[#FBE9E7] border border-[#EBC0BA] text-[#8E2A23] text-xs leading-relaxed">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{cameraError}</span>
            </div>
          )}

          {/* Manual / USB barcode input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSearchCode(manualIsbn);
            }}
            className="space-y-2"
          >
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#4B534E]">
              Digitar ISBN ou bipar com leitor USB
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#767E78] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoFocus
                  value={manualIsbn}
                  onChange={(e) => setManualIsbn(e.target.value)}
                  placeholder="Ex: 9788535914849"
                  className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-[#D8CEBC] bg-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/30 focus:border-[#24473A]"
                />
              </div>
              <button
                type="submit"
                disabled={loading || !manualIsbn.trim()}
                className="px-4 py-2.5 rounded-xl bg-[#24473A] hover:bg-[#1B362C] disabled:opacity-50 text-white text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                Buscar dados
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] text-[#767E78]">Testar com ISBN real:</span>
              {sampleIsbns.map((s) => (
                <button
                  key={s.isbn}
                  type="button"
                  onClick={() => handleSearchCode(s.isbn)}
                  className="text-[11px] px-2 py-0.5 rounded-full bg-[#EFE9DE] hover:bg-[#E2D9C9] text-[#4B534E] transition-colors cursor-pointer"
                >
                  {s.label}
                </button>
              ))}
            </div>
          </form>

          {/* Existing book matched */}
          {matchedBook && (
            <div className="rounded-xl border border-[#24473A]/30 bg-[#E3ECE7]/60 p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#1E4636]">
                <CheckCircle2 className="w-4 h-4" />
                Este livro já está cadastrado no seu acervo!
              </div>
              <div className="flex items-center gap-3.5">
                <BookCover book={matchedBook} size="sm" />
                <div className="flex-1 min-w-0">
                  <h4 className="font-display font-semibold text-sm text-[#1D221F] truncate">
                    {matchedBook.title}
                  </h4>
                  <p className="text-xs text-[#4B534E] truncate">{matchedBook.author}</p>
                  <div className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-[#C6D8CF] font-mono text-[11px] font-medium text-[#24473A]">
                    <MapPin className="w-3 h-3" />
                    {getLocationCode(matchedBook, shelves)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onLocateExistingBook(matchedBook);
                    onClose();
                  }}
                  className="px-3 py-2 rounded-lg bg-[#24473A] hover:bg-[#1B362C] text-white text-xs font-medium shrink-0 cursor-pointer"
                >
                  Localizar na estante
                </button>
              </div>
              {!result && (
                <button
                  type="button"
                  onClick={() => handleSearchCode(matchedBook.isbn, true)}
                  disabled={loading}
                  className="text-[11px] font-medium text-[#24473A] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Search className="w-3 h-3" />}
                  Consultar dados online para cadastrar outro exemplar
                </button>
              )}
            </div>
          )}

          {/* Lookup result from API */}
          {result && (
            <div className="rounded-xl border border-[#D8CEBC] bg-[#FBF7F0] p-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#24473A]">
                  <BookOpen className="w-4 h-4" />
                  Dados encontrados ({result.source})
                </span>
                <span className="font-mono text-[11px] text-[#767E78]">{formatIsbn(result.isbn)}</span>
              </div>
              <div className="flex gap-4">
                <div className="w-20 shrink-0">
                  <BookCover
                    book={{
                      title: result.title,
                      author: result.author,
                      spineColor: '#24473A',
                      coverUrl: result.coverUrl,
                      genre: result.genre || 'Geral',
                      year: result.year,
                    }}
                  />
                </div>
                <div className="flex-1 min-w-0 space-y-1">
                  <h4 className="font-display text-base font-semibold leading-snug text-[#1D221F]">
                    {result.title}
                  </h4>
                  <p className="text-sm text-[#4B534E]">{result.author}</p>
                  <div className="flex flex-wrap gap-2 pt-1 text-[11px] text-[#767E78]">
                    {result.publisher && <span>{result.publisher}</span>}
                    {result.year && <span>• {result.year}</span>}
                    {result.pages && <span>• {result.pages} pág.</span>}
                    {result.genre && <span>• {result.genre}</span>}
                  </div>
                  {result.synopsis && (
                    <p className="text-xs text-[#4B534E] line-clamp-3 pt-1 leading-relaxed">
                      {result.synopsis}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#E2D9C9]">
                <div className="bg-white px-2 py-1 rounded border border-[#E2D9C9]">
                  <BarcodeDisplay value={result.isbn} height={28} width={1.2} fontSize={9} />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onSelectLookupResult(result);
                    onClose();
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#B85C38] hover:bg-[#97482A] text-white text-sm font-medium transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {matchedBook ? 'Cadastrar outro exemplar' : 'Usar dados e cadastrar'}
                </button>
              </div>
            </div>
          )}

          {/* Lookup miss / error */}
          {lookupError && !result && (
            <div className="rounded-xl border border-[#E5C9A8] bg-[#F7EFE0] p-4 space-y-3">
              <div className="flex items-start gap-2 text-xs text-[#7D5211]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{lookupError}</span>
              </div>
              {lastScanned && (
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs text-[#4B534E]">Código: {lastScanned}</span>
                  <button
                    type="button"
                    onClick={() => {
                      onRegisterManualIsbn(lastScanned);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1D221F] hover:bg-[#313834] text-white text-xs font-medium cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Cadastrar manualmente
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

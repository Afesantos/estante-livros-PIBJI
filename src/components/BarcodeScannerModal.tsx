import React, { useCallback, useEffect, useRef, useState } from 'react';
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

const CAMERA_AUTO_START_KEY = 'ex_libris_camera_auto_start';
const CAMERA_DEVICE_ID_KEY = 'ex_libris_camera_device_id';

type CameraPermissionState = 'unknown' | 'granted' | 'prompt' | 'denied';

function readAutoStartPreference(): boolean {
  try {
    return window.localStorage.getItem(CAMERA_AUTO_START_KEY) === 'true';
  } catch {
    return false;
  }
}

function saveAutoStartPreference(enabled: boolean): void {
  try {
    if (enabled) {
      window.localStorage.setItem(CAMERA_AUTO_START_KEY, 'true');
    } else {
      window.localStorage.removeItem(CAMERA_AUTO_START_KEY);
    }
  } catch {
    // Ignora erro de localStorage
  }
}

function readPreferredCameraId(): string | null {
  try {
    return window.localStorage.getItem(CAMERA_DEVICE_ID_KEY);
  } catch {
    return null;
  }
}

function savePreferredCameraId(deviceId: string | null): void {
  try {
    if (deviceId) {
      window.localStorage.setItem(CAMERA_DEVICE_ID_KEY, deviceId);
    } else {
      window.localStorage.removeItem(CAMERA_DEVICE_ID_KEY);
    }
  } catch {
    // Ignora erro de localStorage
  }
}

function describeCameraError(err: unknown): { message: string; denied: boolean } {
  const name = err instanceof Error ? err.name : '';
  const msg = err instanceof Error ? err.message : String(err || '');
  const combined = `${name} ${msg}`.toLowerCase();

  if (combined.includes('notallowed') || combined.includes('permission') || combined.includes('denied')) {
    return {
      denied: true,
      message:
        'Acesso à câmera bloqueado pelo navegador. Clique no ícone de cadeado ou câmera na barra de endereços, altere para "Permitir" e recarregue a página.',
    };
  }
  if (combined.includes('notfound') || combined.includes('devicesnotfound') || combined.includes('no camera')) {
    return {
      denied: false,
      message:
        'Nenhuma câmera foi encontrada neste dispositivo. Você pode digitar o ISBN ou usar um leitor USB abaixo.',
    };
  }
  if (combined.includes('notreadable') || combined.includes('in use') || combined.includes('busy')) {
    return {
      denied: false,
      message:
        'A câmera parece estar em uso por outro aplicativo. Feche o outro app e tente novamente.',
    };
  }
  return {
    denied: false,
    message:
      'Não foi possível acessar a câmera neste navegador/dispositivo. Verifique as permissões (use HTTPS) ou digite / use um leitor USB abaixo.',
  };
}

interface BarcodeScannerModalProps {
  open: boolean;
  onClose: () => void;
  existingBooks: Book[];
  shelves: Bookshelf[];
  onSelectLookupResult: (result: IsbnLookupResult) => void;
  onAddCopyOfExisting: (book: Book) => void;
  onRegisterManualIsbn: (isbn: string) => void;
  onLocateExistingBook: (book: Book) => void;
}

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({
  open,
  onClose,
  existingBooks,
  shelves,
  onSelectLookupResult,
  onAddCopyOfExisting,
  onRegisterManualIsbn,
  onLocateExistingBook,
}) => {
  const scanImageSrc = `${((import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL || './')}scan-me.jpeg`;

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [permissionState, setPermissionState] = useState<CameraPermissionState>('unknown');
  const [manualIsbn, setManualIsbn] = useState('');
  const [loading, setLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [result, setResult] = useState<IsbnLookupResult | null>(null);
  const [matchedBook, setMatchedBook] = useState<Book | null>(null);
  const [lastScanned, setLastScanned] = useState<string | null>(null);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const isOpenRef = useRef(false);
  const startingRef = useRef(false);
  const onSelectLookupResultRef = useRef(onSelectLookupResult);
  const onCloseRef = useRef(onClose);
  const readerId = 'ex-libris-barcode-reader';

  useEffect(() => {
    onSelectLookupResultRef.current = onSelectLookupResult;
    onCloseRef.current = onClose;
  }, [onSelectLookupResult, onClose]);

  const stopCamera = useCallback(async () => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    try {
      if (instance && instance.isScanning) {
        await instance.stop();
      }
      if (instance) {
        instance.clear();
      }
    } catch {
      // Ignore cleanup errors
    } finally {
      setCameraActive(false);
      setCameraStarting(false);
    }
  }, []);

  const handleSearchCode = useCallback(
    async (rawCode: string, forceRemoteLookup = false, fromCamera = false) => {
      const cleaned = cleanIsbn(rawCode);
      if (!cleaned) return;

      // Desliga a câmera sempre antes de fazer a busca do ISBN
      await stopCamera();

      setLastScanned(cleaned);
      setManualIsbn(cleaned);
      setLookupError(null);
      setResult(null);

      const matches = existingBooks.filter(
        (b) => cleanIsbn(b.isbn) === cleaned || b.isbn.trim().toUpperCase() === rawCode.trim().toUpperCase()
      );
      const existing = matches[0] || null;
      setMatchedBook(existing);

      // Se o livro já existe no banco de dados, pergunta imediatamente se deseja acrescentar outra cópia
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
          // Após captura pela câmera de livro novo, abre direto a tela de revisão/edição
          if (fromCamera && !existing) {
            onSelectLookupResultRef.current(found);
            onCloseRef.current();
            return;
          }
          setResult(found);
        } else if (!existing) {
          setLookupError(
            'Livro não encontrado nas bases BrasilAPI / Google Books / Open Library / Apple Books. Você pode cadastrar manualmente com este ISBN.'
          );
        }
      } catch (err) {
        setLookupError(err instanceof Error ? err.message : 'Não foi possível consultar o ISBN agora.');
      } finally {
        setLoading(false);
      }
    },
    [existingBooks, stopCamera]
  );

  const startCamera = useCallback(async () => {
    if (startingRef.current || !isOpenRef.current) return;
    startingRef.current = true;
    setCameraError(null);
    setCameraStarting(true);

    try {
      await stopCamera();
      if (!isOpenRef.current) return;

      const element = document.getElementById(readerId);
      if (!element) return;

      const instance = new Html5Qrcode(readerId);
      scannerRef.current = instance;

      const config = {
        fps: 10,
        qrbox: { width: 260, height: 150 },
      };

      const onDecoded = async (decodedText: string) => {
        await stopCamera();
        void handleSearchCode(decodedText, false, true);
      };

      const onDecodeMiss = () => {
        // Ignore per-frame decode misses
      };

      const preferredId = readPreferredCameraId();
      try {
        await instance.start(
          preferredId ? preferredId : { facingMode: 'environment' },
          config,
          onDecoded,
          onDecodeMiss
        );
      } catch (firstErr) {
        // Se o deviceId salvo não existir mais, tenta novamente pela câmera traseira padrão
        if (preferredId) {
          savePreferredCameraId(null);
          await instance.start({ facingMode: 'environment' }, config, onDecoded, onDecodeMiss);
        } else {
          throw firstErr;
        }
      }

      // Caso o modal tenha sido fechado enquanto a câmera inicializava, encerra imediatamente
      if (!isOpenRef.current) {
        await stopCamera();
        return;
      }

      setCameraActive(true);
      setPermissionState('granted');
      saveAutoStartPreference(true);

      // Memoriza a câmera traseira para abertura mais rápida nas próximas vezes (não pede permissão novamente)
      if (!preferredId) {
        try {
          const cameras = await Html5Qrcode.getCameras();
          if (cameras && cameras.length > 0) {
            const backCam =
              cameras.find((c) => /back|rear|traseir|environment/i.test(c.label)) ||
              cameras[cameras.length - 1];
            if (backCam?.id) {
              savePreferredCameraId(backCam.id);
            }
          }
        } catch {
          // Ignora falha ao listar câmeras
        }
      }
    } catch (err) {
      const info = describeCameraError(err);
      if (info.denied) {
        setPermissionState('denied');
        saveAutoStartPreference(false);
      }
      setCameraError(info.message);
      setCameraActive(false);
      await stopCamera();
    } finally {
      startingRef.current = false;
      setCameraStarting(false);
    }
  }, [handleSearchCode, stopCamera]);

  useEffect(() => {
    isOpenRef.current = open;

    if (!open) {
      void stopCamera();
      setLookupError(null);
      setCameraError(null);
      setResult(null);
      setMatchedBook(null);
      setLastScanned(null);
      setManualIsbn('');
      return;
    }

    let cancelled = false;
    let statusRef: PermissionStatus | null = null;

    const handlePermissionChange = () => {
      if (!statusRef || cancelled) return;
      const next = statusRef.state as CameraPermissionState;
      setPermissionState(next);
      if (next === 'denied') {
        saveAutoStartPreference(false);
      } else if (next === 'granted') {
        saveAutoStartPreference(true);
      }
    };

    const checkAndAutoStart = async () => {
      let state: CameraPermissionState = 'unknown';

      if (navigator.permissions && typeof navigator.permissions.query === 'function') {
        try {
          const status = await navigator.permissions.query({
            name: 'camera' as PermissionName,
          });
          if (cancelled) return;
          statusRef = status;
          state = status.state as CameraPermissionState;
          status.addEventListener?.('change', handlePermissionChange);
        } catch {
          // Safari/Firefox antigos podem não suportar name: 'camera' em Permissions API
          state = 'unknown';
        }
      }

      if (cancelled) return;
      setPermissionState(state);

      if (state === 'denied') {
        saveAutoStartPreference(false);
        setCameraError(
          'Acesso à câmera bloqueado pelo navegador. Clique no ícone de cadeado ou câmera na barra de endereços, altere para "Permitir" e recarregue a página.'
        );
        return;
      }

      // Abre automaticamente se a permissão já foi concedida (sem precisar clicar nem pedir novamente)
      if (state === 'granted' || (state === 'unknown' && readAutoStartPreference())) {
        await startCamera();
      }
    };

    // Pequeno atraso garante que o elemento #ex-libris-barcode-reader já esteja no DOM
    const timer = window.setTimeout(() => {
      void checkAndAutoStart();
    }, 60);

    return () => {
      cancelled = true;
      isOpenRef.current = false;
      window.clearTimeout(timer);
      statusRef?.removeEventListener?.('change', handlePermissionChange);
      void stopCamera();
    };
  }, [open, startCamera, stopCamera]);

  if (!open) return null;

  const sampleIsbns = [
    { label: 'O Pequeno Príncipe', isbn: '9788522031443' },
    { label: 'O Alquimista', isbn: '9788576653721' },
    { label: 'Mãos de cavalo', isbn: '9788535916430' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1D221F]/55 backdrop-blur-[2px] p-2.5 sm:p-4 no-print">
      <div className="bg-[#FFFDF9] border border-[#E2D9C9] rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-3 sm:py-4 border-b border-[#E2D9C9] bg-[#FBF7F0] shrink-0">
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
              void stopCamera();
              onClose();
            }}
            className="p-2 rounded-lg hover:bg-[#EFE9DE] text-[#4B534E] transition-colors cursor-pointer"
            aria-label="Fechar scanner"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto overflow-x-hidden space-y-4 sm:space-y-5 flex-1">
          {/* Camera preview box */}
          <div className="rounded-xl border border-[#E2D9C9] bg-[#1D221F] overflow-hidden relative min-h-[210px] flex flex-col items-center justify-center text-center">
            <div id={readerId} className="w-full" />
            {!cameraActive && (
              <>
                <img
                  src={scanImageSrc}
                  alt=""
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none select-none"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1D221F]/90 via-[#1D221F]/60 to-[#1D221F]/55 pointer-events-none" />
                <div className="relative z-10 p-5 sm:p-6 flex flex-col items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-white/15 backdrop-blur-[2px] text-[#F5EBD6] flex items-center justify-center">
                    {loading || cameraStarting ? (
                      <Loader2 className="w-6 h-6 animate-spin text-[#E5C9A8]" />
                    ) : (
                      <Camera className="w-6 h-6" />
                    )}
                  </div>
                  <div className="max-w-xs">
                    {loading ? (
                      <>
                        <p className="text-sm font-semibold text-[#FAF6EE]">
                          Aguarde, buscando dados do livro...
                        </p>
                        <p className="text-xs text-[#E8E3D9] mt-1">
                          Consultando bases online para o código{' '}
                          <span className="font-mono text-[#E5C9A8]">{lastScanned}</span>.
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="text-sm font-medium text-[#FAF6EE]">
                          {cameraStarting
                            ? 'Abrindo câmera...'
                            : permissionState === 'granted'
                              ? 'Câmera habilitada e pronta'
                              : 'Leitor óptico pela câmera'}
                        </p>
                        <p className="text-xs text-[#E8E3D9] mt-1">
                          {cameraStarting
                            ? 'Aguarde um instante enquanto o leitor é iniciado.'
                            : permissionState === 'granted'
                              ? 'Toque em "Ler código" para apontar para o código de barras do livro.'
                              : 'Aponte para o código de barras EAN-13 na contracapa do livro ou para um QR Code da sua estante.'}
                        </p>
                        {!cameraStarting && permissionState === 'prompt' && (
                          <p className="text-[11px] text-[#E5C9A8] mt-2 leading-relaxed">
                            Dica: ao autorizar, escolha &ldquo;Permitir enquanto visita o site&rdquo; ou
                            &ldquo;Sempre permitir&rdquo; — nas próximas vezes a câmera abrirá automaticamente.
                          </p>
                        )}
                      </>
                    )}
                  </div>
                  {!cameraStarting && !loading && (
                    <button
                      type="button"
                      onClick={() => void startCamera()}
                      className="mt-1 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#B85C38] hover:bg-[#97482A] text-white text-sm font-medium transition-colors cursor-pointer shadow-sm"
                    >
                      <Camera className="w-4 h-4" />
                      {permissionState === 'granted' ? 'Ler código' : 'Ativar câmera'}
                    </button>
                  )}
                </div>
              </>
            )}
            {cameraActive && (
              <button
                type="button"
                onClick={() => void stopCamera()}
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
              void handleSearchCode(manualIsbn);
            }}
            className="space-y-2"
          >
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#4B534E]">
              Digitar ISBN ou bipar com leitor USB
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1 min-w-0">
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
                className="px-4 py-2.5 rounded-xl bg-[#24473A] hover:bg-[#1B362C] disabled:opacity-50 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0"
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
                  onClick={() => void handleSearchCode(s.isbn)}
                  className="text-[11px] px-2 py-0.5 rounded-full bg-[#EFE9DE] hover:bg-[#E2D9C9] text-[#4B534E] transition-colors cursor-pointer"
                >
                  {s.label}
                </button>
              ))}
            </div>
          </form>

          {/* Existing book matched */}
          {matchedBook && (() => {
            const matchedCleaned = cleanIsbn(matchedBook.isbn);
            const copyCount = existingBooks.filter(
              (b) =>
                (matchedCleaned.length >= 10 && cleanIsbn(b.isbn) === matchedCleaned) ||
                b.isbn.trim().toUpperCase() === matchedBook.isbn.trim().toUpperCase()
            ).length;
            return (
              <div className="rounded-xl border-2 border-[#B9832F]/50 bg-[#F7EFE0]/70 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#7D5211]">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-[#B9832F]" />
                    <span>Este livro já existe no banco de dados!</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-white border border-[#E5C9A8] text-[10px] font-mono font-semibold text-[#7D5211]">
                    {copyCount} cópia{copyCount !== 1 ? 's' : ''}
                  </span>
                </div>
                <div className="flex items-center gap-3.5">
                  <BookCover book={matchedBook} size="sm" className="shrink-0" />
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
                </div>
                <div className="rounded-lg bg-white border border-[#E5C9A8] p-3 space-y-2.5">
                  <p className="text-xs font-medium text-[#1D221F]">
                    Deseja acrescentar outra cópia deste livro?
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onAddCopyOfExisting(matchedBook);
                        onClose();
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#B85C38] hover:bg-[#97482A] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Sim, acrescentar outra cópia
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onLocateExistingBook(matchedBook);
                        onClose();
                      }}
                      className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#24473A] hover:bg-[#1B362C] text-white text-xs font-medium cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      Localizar na estante
                    </button>
                  </div>
                </div>
                {!result && (
                  <button
                    type="button"
                    onClick={() => void handleSearchCode(matchedBook.isbn, true, false)}
                    disabled={loading}
                    className="text-[11px] font-medium text-[#7D5211] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Search className="w-3 h-3" />}
                    Buscar dados online atualizados para cadastrar nova cópia
                  </button>
                )}
              </div>
            );
          })()}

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
                  <p className="text-sm text-[#4B534E]">
                    {result.author || (
                      <span className="text-[#9A6315] italic text-xs">
                        Autor não informado pela base — complete no formulário
                      </span>
                    )}
                  </p>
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
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#E2D9C9]">
                <div className="bg-white px-2 py-1 rounded border border-[#E2D9C9] overflow-x-auto max-w-full self-center sm:self-auto">
                  <BarcodeDisplay value={result.isbn} height={28} width={1.2} fontSize={9} />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onSelectLookupResult(result);
                    onClose();
                  }}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#B85C38] hover:bg-[#97482A] text-white text-sm font-medium transition-colors cursor-pointer"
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
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 sm:gap-3">
                  <span className="font-mono text-xs text-[#4B534E] break-all">Código: {lastScanned}</span>
                  <button
                    type="button"
                    onClick={() => {
                      onRegisterManualIsbn(lastScanned);
                      onClose();
                    }}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1D221F] hover:bg-[#313834] text-white text-xs font-medium cursor-pointer"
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

import React, { useEffect, useRef, useState } from 'react';
import { X, Flashlight, CameraOff, Loader2, BookOpen } from 'lucide-react';

interface BarcodeScannerModalProps {
  open: boolean;
  onClose: () => void;
  onDetected: (code: string) => void;
}

/**
 * Scanner de ISBN / código de barras com início imediato da câmera,
 * tela de "Consultando ISBN..." logo após a leitura e encerramento seguro.
 */
export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({
  open,
  onClose,
  onDetected,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const detectedRef = useRef(false);
  const onDetectedRef = useRef(onDetected);
  const onCloseRef = useRef(onClose);

  const [torchOn, setTorchOn] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [detectedCode, setDetectedCode] = useState<string | null>(null);

  onDetectedRef.current = onDetected;
  onCloseRef.current = onClose;

  const stopCamera = () => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const stream = streamRef.current;
    streamRef.current = null;
    if (stream) {
      stream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Ignora
        }
      });
    }
    if (videoRef.current) {
      try {
        videoRef.current.pause();
      } catch {
        // Ignora
      }
      videoRef.current.srcObject = null;
    }
    setTorchOn(false);
  };

  const toggleTorch = async () => {
    const stream = streamRef.current;
    if (!stream) return;
    const track = stream.getVideoTracks()[0] as (MediaStreamTrack & {
      applyConstraints?: (c: Record<string, unknown>) => Promise<void>;
    }) | undefined;
    if (!track?.applyConstraints) return;
    try {
      const next = !torchOn;
      await track.applyConstraints({ advanced: [{ torch: next }] });
      setTorchOn(next);
    } catch {
      // Ignora caso o dispositivo não suporte lanterna via WebRTC
    }
  };

  useEffect(() => {
    if (!open) {
      stopCamera();
      setDetectedCode(null);
      return;
    }

    detectedRef.current = false;
    setDetectedCode(null);
    setErrorMsg(null);
    let cancelled = false;

    const handleFoundCode = (cleaned: string) => {
      if (detectedRef.current || cancelled) return;
      detectedRef.current = true;
      stopCamera();
      setDetectedCode(cleaned);

      // Notifica o pai logo após a leitura e fecha o scanner em seguida
      window.setTimeout(() => {
        if (!cancelled) {
          try {
            onDetectedRef.current(cleaned);
          } finally {
            window.setTimeout(() => {
              if (!cancelled) {
                setDetectedCode(null);
                onCloseRef.current();
              }
            }, 400);
          }
        }
      }, 150);
    };

    const startImmediate = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setErrorMsg('Câmera não disponível neste navegador.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        });

        if (cancelled || detectedRef.current) {
          stream.getTracks().forEach((t) => {
            try {
              t.stop();
            } catch {
              // Ignora
            }
          });
          return;
        }

        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          video.setAttribute('playsinline', 'true');
          await video.play().catch(() => {});
        }

        const track = stream.getVideoTracks()[0] as (MediaStreamTrack & {
          getCapabilities?: () => Record<string, unknown>;
        }) | undefined;
        const caps = track?.getCapabilities?.();
        setTorchSupported(Boolean(caps && 'torch' in caps));

        const BarcodeDetectorCtor = (window as unknown as {
          BarcodeDetector?: new (opts?: { formats?: string[] }) => {
            detect: (src: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
          };
        }).BarcodeDetector;

        if (!BarcodeDetectorCtor) {
          return;
        }

        const detector = new BarcodeDetectorCtor({
          formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'],
        });

        let busy = false;

        const scanFrame = async () => {
          if (cancelled || detectedRef.current) return;
          const el = videoRef.current;
          if (!busy && el && el.readyState >= 2) {
            busy = true;
            try {
              const codes = await detector.detect(el);
              const match = codes.find((c) => {
                const digits = (c.rawValue || '').replace(/\D/g, '');
                return digits.length === 10 || digits.length === 13;
              });
              if (match?.rawValue && !detectedRef.current) {
                const cleaned = match.rawValue.replace(/\D/g, '');
                busy = false;
                handleFoundCode(cleaned);
                return;
              }
            } catch {
              // Continua tentando no próximo frame
            } finally {
              busy = false;
            }
          }
          if (!cancelled && !detectedRef.current) {
            rafRef.current = window.requestAnimationFrame(scanFrame);
          }
        };

        rafRef.current = window.requestAnimationFrame(scanFrame);
      } catch (err) {
        if (cancelled) return;
        setErrorMsg(
          err instanceof Error ? err.message : 'Não foi possível acessar a câmera.'
        );
      }
    };

    startImmediate();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[85] bg-[#4A4E52] flex flex-col no-print">
      {!detectedCode ? (
        <>
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover"
          />

          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="w-72 max-w-[82vw] h-32 rounded-2xl border-2 border-white/85 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
          </div>

          <div className="absolute top-4 left-4 right-4 flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                stopCamera();
                onCloseRef.current();
              }}
              className="px-3.5 py-2 rounded-full bg-black/70 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <X className="w-4 h-4" />
              Fechar
            </button>

            {torchSupported && (
              <button
                type="button"
                onClick={toggleTorch}
                className={`px-3.5 py-2 rounded-full text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                  torchOn ? 'bg-[#C48A3A] text-black' : 'bg-black/70 text-white'
                }`}
              >
                <Flashlight className="w-4 h-4" />
                Lanterna
              </button>
            )}
          </div>
        </>
      ) : (
        <div className="flex-1 flex items-center justify-center bg-[#4A4E52] p-6 relative">
          <img
            src="/scan-me.jpeg"
            alt="Leitura concluída"
            className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-20"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
          <div className="relative z-10 w-full max-w-sm rounded-2xl bg-[#3A3D40]/95 border border-white/15 shadow-2xl p-6 text-center space-y-4 text-white">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-white/10 text-[#A7D7BE] flex items-center justify-center">
              <BookOpen className="w-7 h-7" />
            </div>
            <div className="space-y-1">
              <span className="inline-block text-[11px] uppercase tracking-wider font-semibold text-[#A7D7BE]">
                Leitura concluída
              </span>
              <h3 className="font-display text-lg font-semibold text-white">
                Consultando ISBN...
              </h3>
              <p className="text-xs text-white/75">
                Buscando informações do livro para preencher o cadastro.
              </p>
            </div>
            <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-[#2B2E31] border border-white/20 font-mono text-xl sm:text-2xl font-bold tracking-wider text-white">
              <Loader2 className="w-5 h-5 animate-spin text-[#A7D7BE]" />
              {detectedCode}
            </div>
            <div>
              <button
                type="button"
                onClick={() => {
                  setDetectedCode(null);
                  onCloseRef.current();
                }}
                className="mt-1 px-4 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs text-white/85 cursor-pointer"
              >
                Abrir cadastro agora
              </button>
            </div>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="absolute bottom-6 left-4 right-4 mx-auto max-w-sm rounded-xl bg-black/85 border border-white/15 px-4 py-3 text-white text-xs flex items-center gap-2">
          <CameraOff className="w-4 h-4 text-[#E57373] shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
};

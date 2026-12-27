import React, { useEffect, useRef, useState } from 'react';
import { Camera, X, RefreshCw, AlertCircle, Upload } from 'lucide-react';

interface CameraCaptureModalProps {
  open: boolean;
  onClose: () => void;
  onCapture: (dataUrl: string) => void;
  title?: string;
}

/**
 * Abre a câmera do dispositivo diretamente (getUserMedia) para tirar foto da capa.
 * Caso o navegador não permita ou não tenha câmera, oferece fallback para escolher arquivo.
 */
export const CameraCaptureModal: React.FC<CameraCaptureModalProps> = ({
  open,
  onClose,
  onCapture,
  title = 'Tirar foto da capa',
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileFallbackRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setReady(false);
  };

  useEffect(() => {
    if (!open) {
      stopStream();
      setError(null);
      return;
    }

    let cancelled = false;

    const startCamera = async () => {
      setError(null);
      setReady(false);
      stopStream();

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setError('Câmera não suportada neste navegador. Use a opção de escolher imagem.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1280 },
            height: { ideal: 1920 },
          },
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
          setReady(true);
        }
      } catch {
        if (!cancelled) {
          setError('Não foi possível acessar a câmera. Verifique as permissões ou escolha uma imagem.');
        }
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [open, facingMode]);

  if (!open) return null;

  const handleTakePhoto = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !video.videoWidth || !video.videoHeight) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    stopStream();
    onCapture(dataUrl);
  };

  const handleFallbackFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        stopStream();
        onCapture(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="fixed inset-0 z-[65] flex items-center justify-center bg-[#1D221F]/85 backdrop-blur-[2px] p-3 no-print">
      <div className="bg-[#FFFDF9] border border-[#E2D9C9] rounded-2xl shadow-2xl w-full max-w-md max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E2D9C9] bg-[#FBF7F0] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Camera className="w-4 h-4 text-[#B85C38] shrink-0" />
            <h2 className="font-display text-base font-semibold text-[#1D221F] truncate">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              stopStream();
              onClose();
            }}
            className="p-1.5 rounded-lg hover:bg-[#EFE9DE] text-[#4B534E] cursor-pointer shrink-0"
            aria-label="Fechar câmera"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="relative bg-black flex items-center justify-center min-h-[300px] max-h-[60vh] overflow-hidden">
          {error ? (
            <div className="p-6 text-center space-y-3 text-white">
              <AlertCircle className="w-8 h-8 text-[#E5A992] mx-auto" />
              <p className="text-xs leading-relaxed">{error}</p>
              <button
                type="button"
                onClick={() => fileFallbackRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-[#1D221F] text-xs font-semibold cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Escolher imagem
              </button>
            </div>
          ) : (
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className="w-full h-full object-contain max-h-[60vh]"
            />
          )}
          <canvas ref={canvasRef} className="hidden" />
        </div>

        <div className="px-4 py-3 border-t border-[#E2D9C9] bg-[#FBF7F0] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#D8CEBC] bg-white hover:bg-[#F6F2EA] text-[#4B534E] text-xs font-medium cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Virar
          </button>

          <button
            type="button"
            onClick={handleTakePhoto}
            disabled={!ready || Boolean(error)}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#B85C38] hover:bg-[#97482A] text-white text-xs font-semibold cursor-pointer disabled:opacity-50 shadow-xs"
          >
            <Camera className="w-4 h-4" />
            Capturar foto
          </button>

          <button
            type="button"
            onClick={() => fileFallbackRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#D8CEBC] bg-white hover:bg-[#F6F2EA] text-[#4B534E] text-xs font-medium cursor-pointer"
            title="Escolher da galeria"
          >
            <Upload className="w-3.5 h-3.5" />
            Arquivo
          </button>
        </div>

        <input
          ref={fileFallbackRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFallbackFile}
          className="hidden"
        />
      </div>
    </div>
  );
};

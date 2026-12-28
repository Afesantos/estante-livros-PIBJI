import React, { useEffect, useRef, useState } from 'react';
import { Camera, X, AlertCircle } from 'lucide-react';

interface CameraCaptureModalProps {
  open: boolean;
  onClose: () => void;
  onCapture: (dataUrl: string) => void;
  title?: string;
}

/**
 * Abre a câmera do dispositivo diretamente (getUserMedia) em tela cheia para tirar foto da capa.
 */
export const CameraCaptureModal: React.FC<CameraCaptureModalProps> = ({
  open,
  onClose,
  onCapture,
  title = 'Tirar foto da capa',
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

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
        setError('Câmera não suportada neste navegador.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        // Tenta aplicar o menor zoom disponível na lente para capturar a capa inteira sem ficar muito perto
        try {
          const [videoTrack] = stream.getVideoTracks();
          const caps = videoTrack?.getCapabilities?.() as { zoom?: { min?: number; max?: number } } | undefined;
          if (caps?.zoom && typeof caps.zoom.min === 'number') {
            await videoTrack.applyConstraints({
              advanced: [{ zoom: caps.zoom.min } as MediaTrackConstraintSet],
            });
          }
        } catch {
          // Navegador não suporta controle manual de zoom; segue com enquadramento padrão
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
          setReady(true);
        }
      } catch {
        if (!cancelled) {
          setError('Não foi possível acessar a câmera. Verifique as permissões do navegador.');
        }
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [open]);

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

  return (
    <div className="fixed inset-0 z-[65] flex items-center justify-center bg-black/95 p-2 no-print">
      <div className="w-[96vw] max-w-[96vw] max-h-[92dvh] h-auto flex-1 flex flex-col bg-black rounded-2xl overflow-hidden border border-white/10 shadow-2xl">
      {/* Cabeçalho superior discreto em tela cheia */}
      <div className="shrink-0 px-4 py-3 bg-black/80 border-b border-white/10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Camera className="w-4 h-4 text-[#E5A992] shrink-0" />
          <h2 className="font-display text-base font-semibold text-white truncate">
            {title}
          </h2>
        </div>
        <button
          type="button"
          onClick={() => {
            stopStream();
            onClose();
          }}
          className="p-2 rounded-full hover:bg-white/15 text-white cursor-pointer shrink-0 transition-colors"
          aria-label="Fechar câmera"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Área da câmera em largura total e tela cheia */}
      <div className="relative w-full flex-1 bg-black flex items-center justify-center overflow-hidden min-h-[220px] max-h-[68dvh]">
        {error ? (
          <div className="p-6 text-center space-y-3 text-white max-w-sm">
            <AlertCircle className="w-8 h-8 text-[#E5A992] mx-auto" />
            <p className="text-sm leading-relaxed">{error}</p>
          </div>
        ) : (
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className="w-full h-full object-contain"
          />
        )}
        <canvas ref={canvasRef} className="hidden" />
      </div>

      {/* Rodapé limpo apenas com o botão de capturar foto */}
      <div className="shrink-0 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-black/95 border-t border-white/10 flex items-center justify-center">
        <button
          type="button"
          onClick={handleTakePhoto}
          disabled={!ready || Boolean(error)}
          className="w-full max-w-xs inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#B85C38] hover:bg-[#97482A] text-white text-sm font-semibold cursor-pointer disabled:opacity-50 transition-colors shadow-sm"
        >
          <Camera className="w-5 h-5" />
          Capturar foto
        </button>
        </div>
      </div>
    </div>
  );
};

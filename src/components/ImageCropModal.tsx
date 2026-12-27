import React, { useEffect, useRef, useState } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';

interface ImageCropModalProps {
  open: boolean;
  imageSrc: string | null;
  onCancel: () => void;
  onConfirm: (croppedDataUrl: string) => void;
  title?: string;
  subtitle?: string;
  confirmLabel?: string;
}

interface CropRect {
  top: number;    // 0..100 (%)
  right: number;  // 0..100 (%)
  bottom: number; // 0..100 (%)
  left: number;   // 0..100 (%)
}

type Edge = 'top' | 'right' | 'bottom' | 'left';

const DEFAULT_CROP: CropRect = { top: 0, right: 0, bottom: 0, left: 0 };
const MIN_SIZE_PCT = 10;

/**
 * Modal leve de recorte (crop) de imagem.
 * Permite arrastar as bordas superior, inferior, esquerda e direita
 * diretamente com o dedo (celular) ou mouse (computador).
 */
export const ImageCropModal: React.FC<ImageCropModalProps> = ({
  open,
  imageSrc,
  onCancel,
  onConfirm,
  title = 'Ajustar recorte da capa',
  subtitle = 'Arraste as bordas laterais, de cima ou de baixo.',
  confirmLabel = 'Aplicar corte',
}) => {
  const [crop, setCrop] = useState<CropRect>(DEFAULT_CROP);
  const [draggingEdge, setDraggingEdge] = useState<Edge | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (open) {
      setCrop(DEFAULT_CROP);
      setDraggingEdge(null);
    }
  }, [open, imageSrc]);

  useEffect(() => {
    if (!draggingEdge) return;

    const handleMove = (clientX: number, clientY: number) => {
      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const xPct = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
      const yPct = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100));

      setCrop((prev) => {
        if (draggingEdge === 'left') {
          const maxLeft = 100 - prev.right - MIN_SIZE_PCT;
          return { ...prev, left: Math.max(0, Math.min(maxLeft, xPct)) };
        }
        if (draggingEdge === 'right') {
          const rightPct = 100 - xPct;
          const maxRight = 100 - prev.left - MIN_SIZE_PCT;
          return { ...prev, right: Math.max(0, Math.min(maxRight, rightPct)) };
        }
        if (draggingEdge === 'top') {
          const maxTop = 100 - prev.bottom - MIN_SIZE_PCT;
          return { ...prev, top: Math.max(0, Math.min(maxTop, yPct)) };
        }
        if (draggingEdge === 'bottom') {
          const bottomPct = 100 - yPct;
          const maxBottom = 100 - prev.top - MIN_SIZE_PCT;
          return { ...prev, bottom: Math.max(0, Math.min(maxBottom, bottomPct)) };
        }
        return prev;
      });
    };

    const onPointerMove = (e: PointerEvent) => {
      e.preventDefault();
      handleMove(e.clientX, e.clientY);
    };
    const onPointerUp = () => setDraggingEdge(null);

    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [draggingEdge]);

  if (!open || !imageSrc) return null;

  const handleConfirm = () => {
    const img = imgRef.current;
    if (!img || !img.naturalWidth || !img.naturalHeight) {
      onConfirm(imageSrc);
      return;
    }

    const sx = (crop.left / 100) * img.naturalWidth;
    const sy = (crop.top / 100) * img.naturalHeight;
    const sw = Math.max(1, ((100 - crop.left - crop.right) / 100) * img.naturalWidth);
    const sh = Math.max(1, ((100 - crop.top - crop.bottom) / 100) * img.naturalHeight);

    const canvas = document.createElement('canvas');
    const maxW = 1200;
    const scale = sw > maxW ? maxW / sw : 1;
    canvas.width = Math.round(sw * scale);
    canvas.height = Math.round(sh * scale);

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      onConfirm(imageSrc);
      return;
    }

    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    onConfirm(canvas.toDataURL('image/jpeg', 0.9));
  };

  const startDrag = (edge: Edge) => (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDraggingEdge(edge);
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#1D221F]/80 backdrop-blur-[2px] p-3 no-print">
      <div className="bg-[#FFFDF9] border border-[#E2D9C9] rounded-2xl shadow-2xl w-full max-w-md max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E2D9C9] bg-[#FBF7F0] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold text-[#1D221F] truncate">
              {title}
            </h2>
            <p className="text-[11px] text-[#767E78]">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-lg hover:bg-[#EFE9DE] text-[#4B534E] cursor-pointer shrink-0"
            aria-label="Cancelar recorte"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 p-4 flex items-center justify-center overflow-hidden bg-[#1D221F]/90">
          <div
            ref={containerRef}
            className="relative inline-block max-w-full max-h-[58vh] select-none touch-none"
          >
            <img
              ref={imgRef}
              src={imageSrc}
              alt="Pré-visualização para recorte"
              className="block max-w-full max-h-[58vh] w-auto h-auto pointer-events-none select-none rounded-sm"
              draggable={false}
            />

            {/* Áreas escurecidas fora do recorte */}
            <div
              className="pointer-events-none absolute top-0 left-0 right-0 bg-black/55"
              style={{ height: `${crop.top}%` }}
            />
            <div
              className="pointer-events-none absolute bottom-0 left-0 right-0 bg-black/55"
              style={{ height: `${crop.bottom}%` }}
            />
            <div
              className="pointer-events-none absolute bg-black/55"
              style={{
                top: `${crop.top}%`,
                bottom: `${crop.bottom}%`,
                left: 0,
                width: `${crop.left}%`,
              }}
            />
            <div
              className="pointer-events-none absolute bg-black/55"
              style={{
                top: `${crop.top}%`,
                bottom: `${crop.bottom}%`,
                right: 0,
                width: `${crop.right}%`,
              }}
            />

            {/* Moldura da área mantida */}
            <div
              className="pointer-events-none absolute border-2 border-[#FFFDF9] shadow-[0_0_0_1px_rgba(0,0,0,0.45)]"
              style={{
                top: `${crop.top}%`,
                right: `${crop.right}%`,
                bottom: `${crop.bottom}%`,
                left: `${crop.left}%`,
              }}
            />

            {/* Alça SUPERIOR */}
            <div
              onPointerDown={startDrag('top')}
              className="absolute z-10 h-6 -translate-y-1/2 cursor-ns-resize flex items-center justify-center touch-none"
              style={{
                top: `${crop.top}%`,
                left: `${crop.left}%`,
                right: `${crop.right}%`,
              }}
              aria-label="Arrastar borda superior"
            >
              <span className="w-10 h-1.5 rounded-full bg-[#B85C38] border border-white shadow" />
            </div>

            {/* Alça INFERIOR */}
            <div
              onPointerDown={startDrag('bottom')}
              className="absolute z-10 h-6 translate-y-1/2 cursor-ns-resize flex items-center justify-center touch-none"
              style={{
                bottom: `${crop.bottom}%`,
                left: `${crop.left}%`,
                right: `${crop.right}%`,
              }}
              aria-label="Arrastar borda inferior"
            >
              <span className="w-10 h-1.5 rounded-full bg-[#B85C38] border border-white shadow" />
            </div>

            {/* Alça ESQUERDA */}
            <div
              onPointerDown={startDrag('left')}
              className="absolute z-10 w-6 -translate-x-1/2 cursor-ew-resize flex items-center justify-center touch-none"
              style={{
                left: `${crop.left}%`,
                top: `${crop.top}%`,
                bottom: `${crop.bottom}%`,
              }}
              aria-label="Arrastar borda esquerda"
            >
              <span className="h-10 w-1.5 rounded-full bg-[#B85C38] border border-white shadow" />
            </div>

            {/* Alça DIREITA */}
            <div
              onPointerDown={startDrag('right')}
              className="absolute z-10 w-6 translate-x-1/2 cursor-ew-resize flex items-center justify-center touch-none"
              style={{
                right: `${crop.right}%`,
                top: `${crop.top}%`,
                bottom: `${crop.bottom}%`,
              }}
              aria-label="Arrastar borda direita"
            >
              <span className="h-10 w-1.5 rounded-full bg-[#B85C38] border border-white shadow" />
            </div>
          </div>
        </div>

        <div className="px-4 py-3 border-t border-[#E2D9C9] bg-[#FBF7F0] flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setCrop(DEFAULT_CROP)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#D8CEBC] bg-white hover:bg-[#F6F2EA] text-[#4B534E] text-xs font-medium cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restaurar
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="px-3.5 py-2 rounded-xl border border-[#D8CEBC] bg-white hover:bg-[#F6F2EA] text-[#4B534E] text-xs font-medium cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#24473A] hover:bg-[#1B362C] text-white text-xs font-semibold cursor-pointer shadow-xs"
            >
              <Check className="w-3.5 h-3.5" />
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

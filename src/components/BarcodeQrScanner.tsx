import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { Camera, Usb, X, AlertCircle, Check } from 'lucide-react';

interface BarcodeQrScannerProps {
  mode: 'barcode' | 'qrcode';
  onDetected: (decodedText: string) => void;
  onClose: () => void;
}

export const BarcodeQrScanner: React.FC<BarcodeQrScannerProps> = ({
  mode,
  onDetected,
  onClose,
}) => {
  const isLikelyMobile =
    typeof navigator !== 'undefined' &&
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

  const [inputMode, setInputMode] = useState<'camera' | 'usb'>(
    isLikelyMobile ? 'camera' : 'camera'
  );
  const [usbValue, setUsbValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const hasDetectedRef = useRef(false);
  const usbInputRef = useRef<HTMLInputElement | null>(null);
  const readerId = 'html5-qrcode-reader';

  useEffect(() => {
    if (inputMode !== 'camera') {
      if (scannerRef.current?.isScanning) {
        scannerRef.current.stop().catch(() => {});
      }
      setTimeout(() => usbInputRef.current?.focus(), 50);
      return;
    }

    let isMounted = true;
    setError(null);
    hasDetectedRef.current = false;

    const formats =
      mode === 'barcode'
        ? [
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.UPC_E,
            Html5QrcodeSupportedFormats.CODE_128,
            Html5QrcodeSupportedFormats.CODE_39,
          ]
        : [Html5QrcodeSupportedFormats.QR_CODE];

    const html5QrCode = new Html5Qrcode(readerId, {
      formatsToSupport: formats,
      verbose: false,
    });
    scannerRef.current = html5QrCode;

    html5QrCode
      .start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: mode === 'barcode' ? { width: 280, height: 140 } : { width: 240, height: 240 },
          aspectRatio: 1.333,
        },
        (decodedText) => {
          if (!hasDetectedRef.current && isMounted) {
            hasDetectedRef.current = true;
            html5QrCode
              .stop()
              .catch(() => {})
              .finally(() => {
                onDetected(decodedText);
              });
          }
        },
        () => {
          // Ignore per-frame scan misses
        }
      )
      .catch((err) => {
        if (isMounted) {
          setError(
            'Não foi possível acessar a câmera. Verifique as permissões ou use a aba "Leitor USB (PC)".'
          );
          console.error('Scanner error:', err);
        }
      });

    return () => {
      isMounted = false;
      if (scannerRef.current?.isScanning) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, [inputMode, mode, onDetected]);

  const handleUsbSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = usbValue.trim();
    if (!trimmed) return;
    onDetected(trimmed);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <div className="flex items-center gap-2">
            {inputMode === 'camera' ? (
              <Camera className="h-5 w-5 text-indigo-600" />
            ) : (
              <Usb className="h-5 w-5 text-indigo-600" />
            )}
            <h3 className="font-semibold text-slate-900">
              {mode === 'barcode' ? 'Escanear Código de Barras' : 'Escanear QR Code'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Fechar scanner"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Seletor Câmera vs Leitor USB */}
        <div className="grid grid-cols-2 gap-1.5 border-b border-slate-100 bg-slate-50 p-2">
          <button
            type="button"
            onClick={() => setInputMode('camera')}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
              inputMode === 'camera'
                ? 'bg-white text-indigo-600 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Camera className="h-4 w-4" />
            Câmera (Celular/PC)
          </button>
          <button
            type="button"
            onClick={() => setInputMode('usb')}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
              inputMode === 'usb'
                ? 'bg-white text-indigo-600 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Usb className="h-4 w-4" />
            Leitor USB (PC)
          </button>
        </div>

        <div className="p-4">
          {inputMode === 'usb' ? (
            <form onSubmit={handleUsbSubmit} className="space-y-4">
              <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-4 text-center">
                <Usb className="mx-auto h-8 w-8 text-indigo-600" />
                <p className="mt-2 text-sm font-semibold text-slate-800">
                  Pronto para leitura via Scanner USB
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Aponte o leitor de mão USB para o{' '}
                  {mode === 'barcode' ? 'código de barras' : 'QR Code'} do livro. O código
                  será capturado automaticamente ao pressionar Enter.
                </p>
              </div>

              <div className="flex gap-2">
                <input
                  ref={usbInputRef}
                  type="text"
                  autoFocus
                  value={usbValue}
                  onChange={(e) => setUsbValue(e.target.value)}
                  placeholder="Aguardando leitura do scanner USB..."
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  <Check className="h-4 w-4" />
                  OK
                </button>
              </div>
            </form>
          ) : error ? (
            <div className="flex flex-col items-center gap-3 rounded-xl bg-red-50 p-6 text-center text-red-700">
              <AlertCircle className="h-8 w-8 text-red-500" />
              <p className="text-sm">{error}</p>
              <button
                type="button"
                onClick={() => setInputMode('usb')}
                className="mt-1 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                Usar Leitor USB (PC)
              </button>
            </div>
          ) : (
            <>
              <div
                id={readerId}
                className="overflow-hidden rounded-xl bg-slate-900"
              />
              <p className="mt-3 text-center text-xs text-slate-500">
                {mode === 'barcode'
                  ? 'Aponte a câmera para o código de barras (ISBN/EAN) na contracapa do livro.'
                  : 'Aponte a câmera para o QR Code do livro.'}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

import React, { useRef, useState } from 'react';
import { Camera, Loader2, Search, X, AlertCircle, BookOpen } from 'lucide-react';
import { IsbnLookupResult } from '../services/isbnLookup';
import { CoverSearchProgress, searchBookByCoverImage } from '../services/coverSearch';
import { ImageCropModal } from './ImageCropModal';
import { CameraCaptureModal } from './CameraCaptureModal';

interface CoverIsbnScannerButtonProps {
  onSelectResult: (result: IsbnLookupResult) => void;
  label?: string;
  className?: string;
  children?: React.ReactNode;
}

/**
 * Fluxo completo para buscar dados/ISBN a partir da foto da capa ou contracapa:
 * 1) Abre a câmera em tela cheia (CameraCaptureModal) para tirar a foto.
 *    (Também mantém um fallback de input de arquivo oculto caso necessário.)
 * 2) Abre o ImageCropModal para ajustar largura/comprimento arrastando as bordas.
 * 3) Escaneia a imagem com OCR (Tesseract.js), prioriza ISBN detectado e faz a busca.
 * 4) Se houver 1 resultado exato por ISBN, já devolve direto; se houver vários, exibe para escolher.
 */
export const CoverIsbnScannerButton: React.FC<CoverIsbnScannerButtonProps> = ({
  onSelectResult,
  label = 'Buscar pela capa',
  className = '',
  children,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [pendingCropSrc, setPendingCropSrc] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState<CoverSearchProgress | null>(null);
  const [results, setResults] = useState<IsbnLookupResult[] | null>(null);
  const [detectedInfo, setDetectedInfo] = useState<{ isbn: string | null; query: string } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleOpenCapture = () => {
    setErrorMsg(null);
    setResults(null);
    setDetectedInfo(null);
    setCameraOpen(true);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setErrorMsg(null);
        setResults(null);
        setDetectedInfo(null);
        setPendingCropSrc(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCropConfirmed = async (croppedDataUrl: string) => {
    setPendingCropSrc(null);
    setScanning(true);
    setErrorMsg(null);
    setResults(null);
    setProgress({ status: 'Iniciando análise...', progress: 5 });

    try {
      const output = await searchBookByCoverImage(croppedDataUrl, (info) => {
        setProgress(info);
      });

      setDetectedInfo({ isbn: output.detectedIsbn, query: output.query });

      if (output.results.length === 1 && output.detectedIsbn) {
        onSelectResult(output.results[0]);
        setResults(null);
      } else if (output.results.length > 0) {
        setResults(output.results);
      } else {
        setResults([]);
        setErrorMsg(
          output.detectedIsbn
            ? `ISBN ${output.detectedIsbn} lido, mas não encontrado nas bases online.`
            : 'Não foi possível identificar o ISBN ou título na imagem. Tente recortar mais próximo do texto.'
        );
      }
    } catch {
      setErrorMsg('Erro ao analisar a imagem. Tente novamente.');
    } finally {
      setScanning(false);
    }
  };

  const closeResultsModal = () => {
    setResults(null);
    setErrorMsg(null);
    setDetectedInfo(null);
    setProgress(null);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpenCapture}
        disabled={scanning}
        className={
          className ||
          'inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#D8CEBC] bg-white hover:bg-[#F6F2EA] text-[#1D221F] text-xs font-medium whitespace-nowrap transition-colors cursor-pointer disabled:opacity-60'
        }
      >
        {children ? (
          children
        ) : (
          <>
            {scanning ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#B85C38] shrink-0" />
            ) : (
              <Camera className="w-3.5 h-3.5 text-[#B85C38] shrink-0" />
            )}
            <span>{scanning ? 'Lendo...' : label}</span>
          </>
        )}
      </button>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileChange}
        className="hidden"
      />

      <CameraCaptureModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={(dataUrl) => {
          setCameraOpen(false);
          setPendingCropSrc(dataUrl);
        }}
      />

      <ImageCropModal
        open={Boolean(pendingCropSrc)}
        imageSrc={pendingCropSrc}
        title="Ajustar imagem para leitura"
        subtitle="Arraste as bordas para isolar o ISBN, título ou capa."
        confirmLabel="Escanear e buscar"
        onCancel={() => setPendingCropSrc(null)}
        onConfirm={handleCropConfirmed}
      />

      {/* Modal de progresso durante o OCR */}
      {scanning && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center bg-[#1D221F]/65 backdrop-blur-[2px] p-4 no-print">
          <div className="bg-[#FFFDF9] border border-[#E2D9C9] rounded-2xl shadow-xl w-full max-w-xs p-5 space-y-3 text-center">
            <Loader2 className="w-7 h-7 animate-spin text-[#B85C38] mx-auto" />
            <p className="text-sm font-semibold text-[#1D221F]">
              {progress?.status || 'Escaneando imagem...'}
            </p>
            <div className="w-full h-2 bg-[#EFE9DE] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#24473A] transition-all duration-200"
                style={{ width: `${progress?.progress ?? 10}%` }}
              />
            </div>
            <p className="text-[11px] text-[#767E78]">{progress?.progress ?? 0}%</p>
          </div>
        </div>
      )}

      {/* Modal de resultados / erro */}
      {!scanning && (results !== null || errorMsg) && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center bg-[#1D221F]/65 backdrop-blur-[2px] p-3 no-print">
          <div className="bg-[#FFFDF9] border border-[#E2D9C9] rounded-2xl shadow-2xl w-full max-w-md max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E2D9C9] bg-[#FBF7F0] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Search className="w-4 h-4 text-[#B85C38] shrink-0" />
                <h3 className="font-display text-sm font-semibold text-[#1D221F] truncate">
                  Resultados da imagem
                </h3>
              </div>
              <button
                type="button"
                onClick={closeResultsModal}
                className="p-1.5 rounded-lg hover:bg-[#EFE9DE] text-[#4B534E] cursor-pointer shrink-0"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-3">
              {detectedInfo && (detectedInfo.isbn || detectedInfo.query) && (
                <p className="text-[11px] text-[#767E78] bg-[#F6F2EA] px-3 py-1.5 rounded-lg break-words">
                  {detectedInfo.isbn ? (
                    <>
                      ISBN detectado: <strong className="font-mono text-[#1D221F]">{detectedInfo.isbn}</strong>
                    </>
                  ) : (
                    <>
                      Texto lido: <strong className="text-[#1D221F]">{detectedInfo.query}</strong>
                    </>
                  )}
                </p>
              )}

              {errorMsg && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-[#FBE9E7] text-[#9A2E26] text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {results && results.length > 0 && (
                <div className="space-y-2">
                  {results.map((item, idx) => (
                    <button
                      key={`${item.isbn || item.title}-${idx}`}
                      type="button"
                      onClick={() => {
                        onSelectResult(item);
                        closeResultsModal();
                      }}
                      className="w-full text-left flex items-start gap-3 p-2.5 rounded-xl border border-[#E2D9C9] bg-white hover:bg-[#F6F2EA] transition-colors cursor-pointer"
                    >
                      {item.coverUrl ? (
                        <img
                          src={item.coverUrl}
                          alt={item.title}
                          className="w-10 h-14 object-cover rounded shadow-xs shrink-0 bg-[#EFE9DE]"
                        />
                      ) : (
                        <div className="w-10 h-14 rounded bg-[#EFE9DE] flex items-center justify-center text-[#767E78] shrink-0">
                          <BookOpen className="w-4 h-4" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#1D221F] line-clamp-2">
                          {item.title}
                        </p>
                        {item.author && (
                          <p className="text-[11px] text-[#4B534E] truncate">{item.author}</p>
                        )}
                        <p className="text-[10px] text-[#767E78] mt-0.5">
                          {[item.publisher, item.year, item.isbn ? `ISBN ${item.isbn}` : '']
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="px-4 py-3 border-t border-[#E2D9C9] bg-[#FBF7F0] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  closeResultsModal();
                  handleOpenCapture();
                }}
                className="px-3.5 py-2 rounded-xl border border-[#D8CEBC] bg-white hover:bg-[#F6F2EA] text-[#1D221F] text-xs font-medium cursor-pointer"
              >
                Tirar outra foto
              </button>
              <button
                type="button"
                onClick={closeResultsModal}
                className="px-3.5 py-2 rounded-xl bg-[#24473A] hover:bg-[#1B362C] text-white text-xs font-semibold cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

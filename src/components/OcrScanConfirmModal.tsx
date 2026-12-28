import React, { useState, useEffect } from 'react';
import { X, Search, ScanText, Barcode, AlertCircle } from 'lucide-react';

interface OcrScanConfirmModalProps {
  open: boolean;
  rawText: string;
  detectedIsbn: string | null;
  suggestedQuery: string;
  previewImageUrl?: string;
  onCancel: () => void;
  onConfirmSearch: (payload: { isbn: string | null; query: string }) => void;
}

export const OcrScanConfirmModal: React.FC<OcrScanConfirmModalProps> = ({
  open,
  rawText,
  detectedIsbn,
  suggestedQuery,
  previewImageUrl,
  onCancel,
  onConfirmSearch,
}) => {
  const [query, setQuery] = useState(suggestedQuery);
  const [isbn, setIsbn] = useState(detectedIsbn || '');

  useEffect(() => {
    if (open) {
      setQuery(suggestedQuery);
      setIsbn(detectedIsbn || '');
    }
  }, [open, suggestedQuery, detectedIsbn]);

  if (!open) return null;

  const cleanedIsbn = isbn.replace(/[^0-9Xx]/g, '').toUpperCase() || null;
  const canSearch = Boolean(cleanedIsbn || query.trim());

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-[#1D221F]/65 backdrop-blur-[2px] p-3 sm:p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ocr-confirm-title"
    >
      <div className="bg-[#FFFDF9] border border-[#E2D9C9] rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-[#E2D9C9] bg-[#FBF7F0] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#24473A]/10 text-[#24473A] flex items-center justify-center">
              <ScanText className="w-4 h-4" />
            </div>
            <div>
              <h2 id="ocr-confirm-title" className="font-display text-base sm:text-lg font-semibold text-[#1D221F]">
                Dados obtidos da imagem
              </h2>
              <p className="text-xs text-[#767E78]">
                Deseja continuar a busca com estas informações?
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-2 rounded-lg hover:bg-[#EFE9DE] text-[#4B534E] cursor-pointer"
            aria-label="Cancelar e fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
          {previewImageUrl && (
            <div className="flex items-center gap-3 rounded-xl border border-[#E2D9C9] bg-[#FBF7F0] p-2.5">
              <img
                src={previewImageUrl}
                alt="Capa escaneada"
                className="w-14 h-20 rounded-lg object-cover border border-[#E2D9C9] shrink-0"
              />
              <div className="min-w-0 text-xs text-[#4B534E]">
                <p className="font-semibold text-[#1D221F]">Imagem recortada</p>
                <p className="text-[#767E78] mt-0.5">
                  Revise o ISBN ou o termo de busca antes de consultar as bases.
                </p>
              </div>
            </div>
          )}

          {/* ISBN detectado */}
          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-[#1D221F]">
              <Barcode className="w-3.5 h-3.5 text-[#24473A]" />
              ISBN detectado
            </label>
            <input
              type="text"
              value={isbn}
              onChange={(e) => setIsbn(e.target.value)}
              placeholder="Nenhum ISBN detectado"
              className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3.5 py-2 text-sm text-[#1D221F] focus:outline-none focus:ring-2 focus:ring-[#24473A]/20"
            />
          </div>

          {/* Consulta sugerida (título/autor) */}
          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-[#1D221F]">
              <Search className="w-3.5 h-3.5 text-[#24473A]" />
              Termo para busca (título / autor)
            </label>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ex.: Dom Casmurro Machado de Assis"
              className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3.5 py-2 text-sm text-[#1D221F] focus:outline-none focus:ring-2 focus:ring-[#24473A]/20"
            />
          </div>

          {/* Texto bruto lido pelo OCR */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#767E78]">
              Texto bruto lido pelo OCR
            </span>
            <pre className="rounded-xl border border-[#E2D9C9] bg-[#F6F2EA] p-3 text-xs text-[#4B534E] whitespace-pre-wrap max-h-36 overflow-y-auto font-mono">
              {rawText?.trim() || 'Nenhum texto legível foi extraído.'}
            </pre>
          </div>

          {!canSearch && (
            <div className="flex items-center gap-2 rounded-xl border border-[#E5B8B4] bg-[#FDF5F4] px-3 py-2 text-xs text-[#9A2E26]">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>Informe um ISBN ou termo de busca para continuar, ou clique em Não.</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3.5 border-t border-[#E2D9C9] bg-[#FBF7F0] flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl border border-[#D8CEBC] bg-white hover:bg-[#EFE9DE] text-xs font-semibold text-[#4B534E] cursor-pointer"
          >
            Não, cancelar
          </button>
          <button
            type="button"
            disabled={!canSearch}
            onClick={() => onConfirmSearch({ isbn: cleanedIsbn, query: query.trim() })}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#24473A] hover:bg-[#1B362C] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <Search className="w-3.5 h-3.5" />
            Sim, continuar busca
          </button>
        </div>
      </div>
    </div>
  );
};

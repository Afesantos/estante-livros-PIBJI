import React from 'react';
import { X, Check, Sparkles, BookOpen } from 'lucide-react';
import { CoverCandidate } from '../services/isbnLookup';

interface CoverCandidatePickerModalProps {
  open: boolean;
  onClose: () => void;
  candidates: CoverCandidate[];
  loading?: boolean;
  fallbackCoverUrl?: string;
  onSelect: (candidate: CoverCandidate) => void;
}

export const CoverCandidatePickerModal: React.FC<CoverCandidatePickerModalProps> = ({
  open,
  onClose,
  candidates,
  loading = false,
  fallbackCoverUrl,
  onSelect,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-[#1D221F]/65 backdrop-blur-[2px] p-3 sm:p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cover-picker-title"
    >
      <div className="bg-[#FFFDF9] border border-[#E2D9C9] rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-[#E2D9C9] bg-[#FBF7F0] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#24473A]/10 text-[#24473A] flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 id="cover-picker-title" className="font-display text-base sm:text-lg font-semibold text-[#1D221F]">
                Escolher capa mais parecida
              </h2>
              <p className="text-xs text-[#767E78]">
                Resultados de Google Books, Open Library e Mercado Livre
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-[#EFE9DE] text-[#4B534E] cursor-pointer"
            aria-label="Fechar seletor de capas"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1">
          {loading ? (
            <div className="py-12 text-center text-sm text-[#4B534E]">
              Buscando e comparando capas semelhantes...
            </div>
          ) : candidates.length === 0 ? (
            <div className="py-12 text-center space-y-2 text-[#4B534E]">
              <BookOpen className="w-8 h-8 mx-auto text-[#767E78]/60" />
              <p className="text-sm font-medium">Nenhuma capa candidata encontrada.</p>
              <p className="text-xs text-[#767E78]">
                Tente buscar usando um título mais curto ou o ISBN do livro.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {candidates.map((item, idx) => (
                <button
                  key={`${item.coverUrl || idx}-${idx}`}
                  type="button"
                  onClick={() => onSelect({ ...item, coverUrl: item.coverUrl || fallbackCoverUrl })}
                  className="group text-left rounded-xl border border-[#E2D9C9] bg-white hover:border-[#24473A] hover:ring-2 hover:ring-[#24473A]/15 overflow-hidden flex flex-col transition-all cursor-pointer"
                >
                  <div className="relative aspect-[2/3] w-full bg-[#EFE9DE] overflow-hidden">
                    {(item.coverUrl || fallbackCoverUrl) ? (
                      <img
                        src={item.coverUrl || fallbackCoverUrl}
                        alt={item.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#767E78]">
                        <BookOpen className="w-6 h-6" />
                      </div>
                    )}
                    {typeof item.similarityScore === 'number' && (
                      <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#24473A]/90 text-white shadow-sm">
                        {item.similarityScore}% similar
                      </span>
                    )}
                    <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#1D221F]/75 text-white">
                      {item.source}
                    </span>
                  </div>
                  <div className="p-2.5 flex-1 flex flex-col justify-between gap-1.5">
                    <div>
                      <p className="text-xs font-semibold text-[#1D221F] line-clamp-2 leading-snug">
                        {item.title}
                      </p>
                      {item.author && (
                        <p className="text-[11px] text-[#767E78] line-clamp-1 mt-0.5">
                          {item.author}
                        </p>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#24473A]">
                      <Check className="w-3.5 h-3.5" />
                      Usar estes dados
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3 border-t border-[#E2D9C9] bg-[#FBF7F0] flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-medium text-[#4B534E] hover:bg-[#EFE9DE] cursor-pointer"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
};

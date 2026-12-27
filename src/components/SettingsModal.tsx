import React, { useState } from 'react';
import { X, Settings, Trash2, AlertTriangle, Check } from 'lucide-react';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  totalBooks: number;
  totalShelves: number;
  totalLoans: number;
  onClearAllData: () => Promise<void> | void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  totalBooks,
  totalShelves,
  totalLoans,
  onClearAllData,
}) => {
  const [confirming, setConfirming] = useState(false);
  const [clearing, setClearing] = useState(false);

  if (!open) return null;

  const handleClose = () => {
    setConfirming(false);
    setClearing(false);
    onClose();
  };

  const handleConfirmClear = async () => {
    setClearing(true);
    try {
      await onClearAllData();
      setConfirming(false);
      onClose();
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1D221F]/55 backdrop-blur-[2px] p-2.5 sm:p-4 no-print">
      <div className="bg-[#FFFDF9] border border-[#E2D9C9] rounded-2xl shadow-2xl w-full max-w-lg max-h-[92vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 border-b border-[#E2D9C9] bg-[#FBF7F0] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#24473A]/10 text-[#24473A] flex items-center justify-center">
              <Settings className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold text-[#1D221F]">
                Configuração
              </h2>
              <p className="text-xs text-[#767E78]">
                Gerencie os dados armazenados localmente no app
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-2 rounded-lg hover:bg-[#EFE9DE] text-[#4B534E] cursor-pointer"
            aria-label="Fechar configuração"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 space-y-5 overflow-y-auto flex-1">
          {/* Resumo dos dados atuais */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <div className="rounded-xl border border-[#E2D9C9] bg-[#FBF7F0] p-3 text-center">
              <div className="font-mono text-lg font-semibold text-[#1D221F]">{totalBooks}</div>
              <div className="text-[11px] text-[#767E78]">Livros</div>
            </div>
            <div className="rounded-xl border border-[#E2D9C9] bg-[#FBF7F0] p-3 text-center">
              <div className="font-mono text-lg font-semibold text-[#1D221F]">{totalShelves}</div>
              <div className="text-[11px] text-[#767E78]">Estantes</div>
            </div>
            <div className="rounded-xl border border-[#E2D9C9] bg-[#FBF7F0] p-3 text-center">
              <div className="font-mono text-lg font-semibold text-[#1D221F]">{totalLoans}</div>
              <div className="text-[11px] text-[#767E78]">Empréstimos</div>
            </div>
          </div>

          {/* Zona de perigo */}
          <div className="rounded-xl border border-[#E5B8B4] bg-[#FDF5F4] p-4 space-y-3">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#F5DCDA] text-[#9A2E26] flex items-center justify-center shrink-0 mt-0.5">
                <Trash2 className="w-4 h-4" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-[#7D241E]">
                  Limpar todos os dados
                </h3>
                <p className="text-xs text-[#6B4A47] leading-relaxed">
                  Remove permanentemente todos os livros, empréstimos e a última estante
                  memorizada deste navegador (SQLite / IndexedDB e localStorage).
                  Recomendamos exportar um backup antes de confirmar.
                </p>
              </div>
            </div>

            {!confirming ? (
              <div className="pt-1 flex justify-end">
                <button
                  type="button"
                  onClick={() => setConfirming(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#9A2E26] hover:bg-[#7D241E] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Limpar todos os dados
                </button>
              </div>
            ) : (
              <div className="rounded-lg border border-[#D99B96] bg-white p-3.5 space-y-3">
                <div className="flex items-start gap-2 text-xs text-[#7D241E]">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B4372F]" />
                  <p>
                    <strong>Tem certeza?</strong> Essa ação não pode ser desfeita. Todos os{' '}
                    <strong>{totalBooks}</strong> livro(s) e{' '}
                    <strong>{totalLoans}</strong> empréstimo(s) serão apagados.
                  </p>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={clearing}
                    onClick={() => setConfirming(false)}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-[#4B534E] hover:bg-[#EFE9DE] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={clearing}
                    onClick={handleConfirmClear}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#B4372F] hover:bg-[#8E2A23] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {clearing ? 'Limpando...' : 'Confirmar limpeza'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3 border-t border-[#E2D9C9] bg-[#FBF7F0] flex justify-end shrink-0">
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 rounded-xl text-xs font-medium text-[#4B534E] hover:bg-[#EFE9DE] transition-colors cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};

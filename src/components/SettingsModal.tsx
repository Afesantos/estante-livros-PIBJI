import React, { useState } from 'react';
import {
  X,
  Settings,
  Trash2,
  AlertTriangle,
  Check,
  Download,
  User,
  Mail,
  Phone,
  LogIn,
  ShieldCheck,
  Share2,
  Database,
  Info,
  Globe,
  Lock,
  Smartphone,
} from 'lucide-react';

export interface SettingsShelfItem {
  id: string;
  code: string;
  name: string;
  room?: string;
  isShared?: boolean;
}

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  totalBooks: number;
  totalShelves: number;
  totalLoans: number;
  onClearAllData: () => Promise<void> | void;
  onOpenInstallGuide?: () => void;
  isAppInstalled?: boolean;
  userName?: string;
  userEmail?: string;
  userPhone?: string;
  sharedShelvesCount?: number;
  appVersion?: string;
  onOpenAuth?: () => void;
  userShelves?: SettingsShelfItem[];
  onToggleShelfSharing?: (shelfId: string, isShared: boolean) => void;
  isAnonymous?: boolean;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  totalBooks,
  totalShelves,
  totalLoans,
  onClearAllData,
  onOpenInstallGuide,
  isAppInstalled = false,
  userName,
  userEmail,
  userPhone,
  sharedShelvesCount,
  appVersion = '2.0',
  onOpenAuth,
  userShelves = [],
  onToggleShelfSharing,
  isAnonymous = false,
}) => {
  const [confirming, setConfirming] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [showUninstallPanel, setShowUninstallPanel] = useState(false);
  const [uninstalling, setUninstalling] = useState(false);
  const [uninstallDone, setUninstallDone] = useState(false);

  if (!open) return null;

  const isAuthenticated = Boolean((userName || userEmail) && !isAnonymous);
  const effectiveSharedCount =
    typeof sharedShelvesCount === 'number'
      ? sharedShelvesCount
      : userShelves.filter((s) => Boolean(s.isShared)).length;

  const handleClose = () => {
    setConfirming(false);
    setClearing(false);
    setShowUninstallPanel(false);
    setUninstalling(false);
    setUninstallDone(false);
    onClose();
  };

  const handleUninstallApp = async () => {
    setUninstalling(true);
    try {
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        await Promise.all(registrations.map((reg) => reg.unregister()));
      }
      if ('caches' in window) {
        const cacheNames = await caches.keys();
        await Promise.all(cacheNames.map((name) => caches.delete(name)));
      }
      setUninstallDone(true);
    } finally {
      setUninstalling(false);
    }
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
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-[#1D221F]/60 backdrop-blur-[2px] p-2.5 sm:p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="bg-[#FFFDF9] border border-[#E2D9C9] rounded-2xl shadow-2xl w-full max-w-lg max-h-[92vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 border-b border-[#E2D9C9] bg-[#FBF7F0] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#24473A]/10 text-[#24473A] flex items-center justify-center">
              <Settings className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="settings-modal-title"
                className="font-display text-lg font-semibold text-[#1D221F]"
              >
                Configuração
              </h2>
              <p className="text-xs text-[#767E78]">
                Conta, compartilhamento, instalação e dados do Ex Libris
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
          {/* 1. Conta e Sessão */}
          <section className="rounded-xl border border-[#E2D9C9] bg-[#FBF7F0] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#24473A]" />
                <h3 className="text-sm font-semibold text-[#1D221F]">
                  Conta e Acesso
                </h3>
              </div>
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${
                  isAuthenticated
                    ? 'bg-[#E3ECE7] text-[#1E4636]'
                    : 'bg-[#F7EFE0] text-[#7D5211]'
                }`}
              >
                {isAuthenticated ? 'Conectado' : 'Modo visitante'}
              </span>
            </div>

            {isAuthenticated ? (
              <div className="space-y-1.5 text-xs text-[#4B534E]">
                {userName && (
                  <p className="flex items-center gap-2">
                    <User className="w-3.5 h-3.5 text-[#767E78]" />
                    <span className="font-medium text-[#1D221F]">{userName}</span>
                  </p>
                )}
                {userEmail && (
                  <p className="flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 text-[#767E78]" />
                    <span>{userEmail}</span>
                  </p>
                )}
                {userPhone && (
                  <p className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-[#767E78]" />
                    <span>{userPhone}</span>
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs text-[#4B534E] leading-relaxed">
                  No modo visitante você pode visualizar apenas estantes compartilhadas em modo somente leitura. Entre com Google ou cadastre-se para criar e compartilhar suas estantes.
                </p>
                {onOpenAuth && (
                  <button
                    type="button"
                    onClick={() => {
                      handleClose();
                      onOpenAuth();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#24473A] hover:bg-[#1B362C] text-white text-xs font-semibold cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    Entrar / Cadastrar
                  </button>
                )}
              </div>
            )}
          </section>

          {/* 2. Estantes geradas pelo usuário ativo e controle de compartilhamento */}
          {isAuthenticated && (
            <section className="rounded-xl border border-[#E2D9C9] bg-[#FBF7F0] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Share2 className="w-4 h-4 text-[#24473A]" />
                  <h3 className="text-sm font-semibold text-[#1D221F]">
                    Minhas Estantes e Compartilhamento
                  </h3>
                </div>
                <span className="font-mono text-[11px] font-semibold text-[#24473A] bg-white border border-[#DCD3C2] px-2 py-0.5 rounded-full">
                  {effectiveSharedCount}/{userShelves.length}
                </span>
              </div>

              {userShelves.length === 0 ? (
                <p className="text-xs text-[#767E78]">
                  Nenhuma estante gerada por você ainda.
                </p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-0.5">
                  {userShelves.map((shelf) => {
                    const shared = Boolean(shelf.isShared);
                    return (
                      <div
                        key={shelf.id}
                        className="rounded-xl border border-[#E2D9C9] bg-white p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#1D221F] truncate">
                              <span className="font-mono text-[#24473A] mr-1.5">
                                {shelf.code}
                              </span>
                              {shelf.name}
                            </p>
                            {shelf.room && (
                              <p className="text-[11px] text-[#767E78] truncate">
                                {shelf.room}
                              </p>
                            )}
                          </div>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                              shared
                                ? 'bg-[#E3ECE7] text-[#1E4636]'
                                : 'bg-[#EFE9DE] text-[#4B534E]'
                            }`}
                          >
                            {shared ? (
                              <>
                                <Globe className="w-3 h-3" />
                                Pública
                              </>
                            ) : (
                              <>
                                <Lock className="w-3 h-3" />
                                Privada
                              </>
                            )}
                          </span>
                        </div>

                        <label className="flex items-center gap-2 text-xs text-[#4B534E] cursor-pointer select-none pt-1 border-t border-[#EFE9DE]">
                          <input
                            type="checkbox"
                            checked={shared}
                            onChange={(e) =>
                              onToggleShelfSharing?.(shelf.id, e.target.checked)
                            }
                            className="w-4 h-4 rounded accent-[#24473A] cursor-pointer shrink-0"
                          />
                          <span>
                            Permitir visualização por outras pessoas e anônimos
                          </span>
                        </label>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* 3. Resumo do Catálogo e Estantes Compartilhadas */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#767E78]">
              <Database className="w-3.5 h-3.5" />
              Resumo da Biblioteca
            </div>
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
            <div className="rounded-xl border border-[#E2D9C9] bg-white px-3.5 py-2.5 flex items-center justify-between text-xs text-[#4B534E]">
              <span className="inline-flex items-center gap-2">
                <Share2 className="w-3.5 h-3.5 text-[#24473A]" />
                Estantes compartilhadas
              </span>
              <span className="font-mono font-semibold text-[#1D221F]">
                {effectiveSharedCount}
              </span>
            </div>
          </section>

          {/* 4. Instalação e Desinstalação do App (PWA) */}
          <section className="rounded-xl border border-[#E2D9C9] bg-[#FBF7F0] p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-[#1D221F]">
                    Aplicativo (PWA)
                  </h3>
                  {isAppInstalled && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#E3ECE7] text-[#1E4636]">
                      Instalado
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#767E78]">
                  {isAppInstalled
                    ? 'O Ex Libris está instalado neste dispositivo. Você pode rever as instruções ou desinstalá-lo.'
                    : 'Adicione o Ex Libris à tela inicial ou limpe o cache offline.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  onOpenInstallGuide?.();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#24473A] hover:bg-[#1B362C] text-white text-xs font-semibold shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                {isAppInstalled ? 'Ver aviso' : 'Instalar'}
              </button>
            </div>

            <div className="pt-2 border-t border-[#E2D9C9] flex flex-col gap-2.5">
              {!showUninstallPanel ? (
                <button
                  type="button"
                  onClick={() => setShowUninstallPanel(true)}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E5B8B4] bg-white hover:bg-[#FDF5F4] text-[#9A2E26] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  Desinstalar aplicativo
                </button>
              ) : (
                <div className="rounded-lg border border-[#D99B96] bg-white p-3.5 space-y-3">
                  {!uninstallDone ? (
                    <>
                      <p className="text-xs text-[#4B534E] leading-relaxed">
                        Isso remove o <strong>modo offline (Service Worker)</strong> e o{' '}
                        <strong>cache local</strong> do Ex Libris sem apagar seus livros salvos.
                        Em seguida, mostraremos como remover o ícone da tela inicial.
                      </p>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={uninstalling}
                          onClick={() => setShowUninstallPanel(false)}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium text-[#4B534E] hover:bg-[#EFE9DE] cursor-pointer disabled:opacity-50"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          disabled={uninstalling}
                          onClick={handleUninstallApp}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#9A2E26] hover:bg-[#7D241E] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          {uninstalling ? 'Removendo...' : 'Remover cache e desinstalar'}
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="space-y-2 text-xs text-[#4B534E] leading-relaxed">
                      <p className="font-semibold text-[#1E4636] flex items-center gap-1.5">
                        <Check className="w-4 h-4" />
                        Cache offline removido com sucesso!
                      </p>
                      <p className="text-[#4B534E]">
                        Para concluir a remoção do ícone neste dispositivo:
                      </p>
                      <ul className="list-disc pl-4 space-y-1 text-[11px] text-[#616963]">
                        <li>
                          <strong>Android (Chrome):</strong> segure o ícone do Ex Libris na tela
                          inicial e toque em <em>Desinstalar</em> (ou no menu ⋮ do app aberto).
                        </li>
                        <li>
                          <strong>iPhone / iPad (Safari):</strong> segure o ícone na tela inicial e
                          toque em <em>Remover App → Apagar App</em>.
                        </li>
                        <li>
                          <strong>Windows / Edge ou Chrome:</strong> abra o menu ⋮ da janela do app
                          e clique em <em>Desinstalar Ex Libris</em>.
                        </li>
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* 5. Versão do Aplicativo */}
          <section className="rounded-xl border border-[#E2D9C9] bg-white px-3.5 py-2.5 flex items-center justify-between text-xs text-[#4B534E]">
            <span className="inline-flex items-center gap-2">
              <Info className="w-3.5 h-3.5 text-[#767E78]" />
              Versão do Ex Libris
            </span>
            <span className="font-mono font-semibold text-[#24473A]">
              v{appVersion}
            </span>
          </section>

          {/* 6. Zona de perigo */}
          <section className="rounded-xl border border-[#E5B8B4] bg-[#FDF5F4] p-4 space-y-3">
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
          </section>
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

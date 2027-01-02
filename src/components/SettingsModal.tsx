import React from 'react';
import { Eye, Monitor, Moon, ShieldCheck, Smartphone, Sun, Trash2, X } from 'lucide-react';
import { ThemeMode } from '../utils/theme';

export interface SettingsShelfOption {
  id: string;
  name: string;
}

export interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  totalBooks: number;
  totalShelves: number;
  totalLoans: number;
  onClearAllData: () => void | Promise<void>;
  onClearCatalogBooks?: () => void | Promise<void>;
  isAppInstalled?: boolean;
  onOpenInstallGuide?: () => void;
  userName?: string;
  userEmail?: string;
  isAnonymous?: boolean;
  isAdmin?: boolean;
  sharedShelvesCount?: number;
  userShelves?: SettingsShelfOption[];
  onToggleShelfSharing?: (shelfId: string, isShared: boolean) => void;
  onOpenAuth?: () => void;
  showWelcomeOnStart?: boolean;
  onToggleShowWelcome?: (show: boolean) => void;
  onPreviewWelcome?: () => void;
  themeMode?: ThemeMode;
  onChangeThemeMode?: (mode: ThemeMode) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  totalBooks,
  totalShelves,
  totalLoans,
  onClearAllData,
  onClearCatalogBooks,
  isAppInstalled = false,
  onOpenInstallGuide,
  userName,
  userEmail,
  isAnonymous = false,
  isAdmin = false,
  sharedShelvesCount = 0,
  userShelves = [],
  onToggleShelfSharing,
  onOpenAuth,
  showWelcomeOnStart = true,
  onToggleShowWelcome,
  onPreviewWelcome,
  themeMode = 'light',
  onChangeThemeMode,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl border border-[#D8CEBC] bg-[#FAF6F1] p-5 text-[#1D221F] shadow-2xl dark:border-[#2E3832] dark:bg-[#171B19] dark:text-[#F6F2EA]">
        <div className="flex items-center justify-between border-b border-[#E5DCCB] pb-3 dark:border-[#2E3832]">
          <div>
            <h2 id="settings-modal-title" className="font-display text-xl font-semibold text-[#1E3A2F] dark:text-[#9FD3B8]">
              Configuração
            </h2>
            <p className="text-xs text-[#4B534E]">
              Preferências do aplicativo, conta e compartilhamento
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-[#5A625C] hover:bg-[#EDE5D8] hover:text-[#1D221F] cursor-pointer"
            aria-label="Fechar configuração"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {/* Resumo do perfil e acervo */}
          <div className="rounded-2xl border border-[#E2D9C9] bg-white p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#1D221F] truncate">
                  {userName || (isAnonymous ? 'Visitante Anônimo' : 'Usuário')}
                  {isAdmin && (
                    <span className="ml-2 inline-flex items-center rounded-full bg-[#24473A] px-2 py-0.5 text-[10px] font-semibold text-white align-middle">
                      Administrador
                    </span>
                  )}
                </p>
                {userEmail && (
                  <p className="text-xs text-[#5A625C] truncate">{userEmail}</p>
                )}
              </div>
              {onOpenAuth && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth();
                  }}
                  className="rounded-xl border border-[#D8CEBC] bg-[#FAF6F1] px-3 py-1.5 text-xs font-semibold text-[#24473A] hover:bg-[#EFE9DE] cursor-pointer"
                >
                  {isAnonymous ? 'Entrar / Cadastrar' : 'Trocar conta'}
                </button>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2 pt-1 text-center text-xs">
              <div className="rounded-xl bg-[#F5EFE6] p-2">
                <p className="font-semibold text-[#1D221F]">{totalBooks}</p>
                <p className="text-[11px] text-[#5A625C]">Livros</p>
              </div>
              <div className="rounded-xl bg-[#F5EFE6] p-2">
                <p className="font-semibold text-[#1D221F]">{totalShelves}</p>
                <p className="text-[11px] text-[#5A625C]">Estantes</p>
              </div>
              <div className="rounded-xl bg-[#F5EFE6] p-2">
                <p className="font-semibold text-[#1D221F]">{totalLoans}</p>
                <p className="text-[11px] text-[#5A625C]">Empréstimos</p>
              </div>
            </div>
          </div>


          {/* Aparência (Modo Claro / Escuro) */}
          {onChangeThemeMode && (
            <div className="rounded-2xl border border-[#E2D9C9] bg-white p-3.5 space-y-2.5 dark:border-[#2E3832] dark:bg-[#1E2320]">
              <div>
                <p className="text-sm font-semibold text-[#1D221F] dark:text-[#F6F2EA]">
                  Aparência
                </p>
                <p className="text-xs text-[#4B534E] dark:text-[#A9B2AC]">
                  Escolha entre o tema claro, escuro ou seguir o sistema.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => onChangeThemeMode('light')}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    themeMode === 'light'
                      ? 'border-[#24473A] bg-[#24473A] text-white'
                      : 'border-[#D8CEBC] bg-[#FAF6F1] text-[#1D221F] hover:bg-[#EFE9DE] dark:border-[#3A433D] dark:bg-[#252B28] dark:text-[#F6F2EA] dark:hover:bg-[#2E3631]'
                  }`}
                >
                  <Sun className="h-3.5 w-3.5" />
                  Claro
                </button>
                <button
                  type="button"
                  onClick={() => onChangeThemeMode('dark')}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    themeMode === 'dark'
                      ? 'border-[#24473A] bg-[#24473A] text-white'
                      : 'border-[#D8CEBC] bg-[#FAF6F1] text-[#1D221F] hover:bg-[#EFE9DE] dark:border-[#3A433D] dark:bg-[#252B28] dark:text-[#F6F2EA] dark:hover:bg-[#2E3631]'
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" />
                  Escuro
                </button>
                <button
                  type="button"
                  onClick={() => onChangeThemeMode('system')}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    themeMode === 'system'
                      ? 'border-[#24473A] bg-[#24473A] text-white'
                      : 'border-[#D8CEBC] bg-[#FAF6F1] text-[#1D221F] hover:bg-[#EFE9DE] dark:border-[#3A433D] dark:bg-[#252B28] dark:text-[#F6F2EA] dark:hover:bg-[#2E3631]'
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" />
                  Sistema
                </button>
              </div>
            </div>
          )}

          {/* Tela de boas-vindas */}
          <div className="rounded-2xl border border-[#E2D9C9] bg-white p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
              <div className="min-w-0">
                <label
                  htmlFor="toggle-welcome-screen"
                  className="block text-sm font-semibold text-[#1D221F] cursor-pointer"
                >
                  Tela de boas-vindas ao iniciar
                </label>
                <p className="text-xs text-[#4B534E]">
                  {showWelcomeOnStart
                    ? 'Habilitada: será exibida na abertura do aplicativo.'
                    : 'Desabilitada: o aplicativo abrirá direto na estante.'}
                </p>
              </div>
              <button
                id="toggle-welcome-screen"
                type="button"
                role="switch"
                aria-checked={showWelcomeOnStart}
                onClick={() => onToggleShowWelcome?.(!showWelcomeOnStart)}
                className={
                  showWelcomeOnStart
                    ? 'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full bg-[#24473A] transition-colors cursor-pointer'
                    : 'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full bg-[#CFC4B0] transition-colors cursor-pointer'
                }
              >
                <span
                  className={
                    showWelcomeOnStart
                      ? 'inline-block h-4 w-4 translate-x-6 rounded-full bg-white transition-transform'
                      : 'inline-block h-4 w-4 translate-x-1 rounded-full bg-white transition-transform'
                  }
                />
              </button>
            </div>
            {onPreviewWelcome && (
              <button
                type="button"
                onClick={onPreviewWelcome}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#24473A] hover:underline cursor-pointer"
              >
                <Eye className="h-3.5 w-3.5" />
                Visualizar tela de boas-vindas agora
              </button>
            )}
          </div>

          {/* Compartilhamento de estantes */}
          {onToggleShelfSharing && (
            <div className="rounded-2xl border border-[#E2D9C9] bg-white p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-[#1D221F] flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-[#24473A]" />
                  Estantes compartilhadas ({sharedShelvesCount})
                </p>
              </div>
              <div className="space-y-1.5">
                {userShelves.length === 0 ? (<p className="text-xs text-[#5A625C]">Nenhuma estante cadastrada.</p>) : userShelves.map((shelf) => (
                  <label
                    key={shelf.id}
                    className="flex items-center justify-between rounded-xl bg-[#FAF6F1] px-3 py-2 text-xs cursor-pointer"
                  >
                    <span className="font-medium text-[#1D221F] truncate">{shelf.name}</span>
                    <input
                      type="checkbox"
                      onChange={(e) => onToggleShelfSharing(shelf.id, e.target.checked)}
                      className="h-4 w-4 accent-[#24473A]"
                    />
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Instalação PWA */}
          {onOpenInstallGuide && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#E2D9C9] bg-white p-3.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <Smartphone className="h-4 w-4 shrink-0 text-[#24473A]" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#1D221F]">Aplicativo (PWA)</p>
                  <p className="text-xs text-[#4B534E]">
                    {isAppInstalled ? 'Instalado no dispositivo' : 'Disponível para instalar'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenInstallGuide();
                }}
                className="rounded-xl border border-[#D8CEBC] px-3 py-1.5 text-xs font-semibold text-[#1D221F] hover:bg-[#F5EFE6] cursor-pointer"
              >
                Guia
              </button>
            </div>
          )}

          {/* Limpeza de dados e Catálogo (restrito ao Administrador) */}
          {onClearCatalogBooks && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-amber-900">Limpar livros do Catálogo</p>
                <p className="text-xs text-amber-800">
                  Exclui todos os livros do Catálogo e banco de dados (restrito ao Administrador).
                </p>
              </div>
              <button
                type="button"
                disabled={!isAdmin}
                onClick={() => {
                  if (!isAdmin) return;
                  if (window.confirm('Tem certeza que deseja excluir todos os livros do Catálogo e do banco de dados?')) {
                    void onClearCatalogBooks();
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Excluir Livros
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-red-200 bg-red-50/70 p-3.5">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-red-900">Zerar todas as informações do app</p>
              <p className="text-xs text-red-700">
                Remove livros, estantes, empréstimos e cache local (restrito ao Administrador).
              </p>
            </div>
            <button
              type="button"
              disabled={!isAdmin}
              onClick={() => {
                if (!isAdmin) return;
                if (window.confirm('Tem certeza que deseja ZERAR todas as informações do app? Esta ação não pode ser desfeita.')) {
                  void onClearAllData();
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Zerar App
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

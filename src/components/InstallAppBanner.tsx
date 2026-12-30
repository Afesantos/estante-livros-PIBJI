import React, { useEffect, useState } from 'react';
import { Download, Share, X, CheckCircle2, Smartphone } from 'lucide-react';
import {
  BeforeInstallPromptEvent,
  isAppAlreadyInstalled,
  isInstallDismissed,
  setInstallDismissed,
  subscribeInstallPrompt,
  triggerNativeInstallPrompt,
} from '../utils/pwaInstall';

export { isAppAlreadyInstalled };

interface InstallAppBannerProps {
  delayMs?: number;
  forceOpen?: boolean;
  onCloseForceOpen?: () => void;
}

export const InstallAppBanner: React.FC<InstallAppBannerProps> = ({
  delayMs = 1200,
  forceOpen = false,
  onCloseForceOpen,
}) => {
  const [visible, setVisible] = useState(false);
  const [dontShowAgain, setDontShowAgain] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(isAppAlreadyInstalled);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const isIos =
    /iphone|ipad|ipod/i.test(window.navigator.userAgent) &&
    !(window as unknown as { MSStream?: unknown }).MSStream;

  useEffect(() => {
    const unsubscribe = subscribeInstallPrompt((prompt) => {
      setDeferredPrompt(prompt);
      if (prompt && !installed && !isInstallDismissed()) {
        setVisible(true);
      }
    });

    const handleAppInstalled = () => {
      setInstalled(true);
      setVisible(false);
      onCloseForceOpen?.();
    };

    const mediaQuery = window.matchMedia?.('(display-mode: standalone)');
    const handleDisplayModeChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        setInstalled(true);
        setVisible(false);
        onCloseForceOpen?.();
      }
    };

    window.addEventListener('appinstalled', handleAppInstalled);
    mediaQuery?.addEventListener?.('change', handleDisplayModeChange);

    return () => {
      unsubscribe();
      window.removeEventListener('appinstalled', handleAppInstalled);
      mediaQuery?.removeEventListener?.('change', handleDisplayModeChange);
    };
  }, [onCloseForceOpen]);

  useEffect(() => {
    if (installed || isInstallDismissed()) return;
    const timer = window.setTimeout(() => {
      setVisible(true);
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [delayMs, installed]);

  useEffect(() => {
    if (!forceOpen) return;
    if (installed) {
      onCloseForceOpen?.();
      return;
    }
    setStatusMessage(null);
    setVisible(true);
  }, [forceOpen, installed, onCloseForceOpen]);

  const handleClose = () => {
    if (dontShowAgain) {
      setInstallDismissed(true);
    }
    setVisible(false);
    onCloseForceOpen?.();
  };

  const handleInstallClick = async () => {
    setStatusMessage(null);
    const outcome = await triggerNativeInstallPrompt();

    if (outcome === 'accepted') {
      setInstalled(true);
      handleClose();
      return;
    }

    if (outcome === 'dismissed') {
      setStatusMessage('Instalação cancelada. Você pode tentar novamente pelo menu do navegador.');
      return;
    }

    if (isIos) {
      setStatusMessage('No Safari, toque em Compartilhar e depois em Adicionar à Tela de Início.');
    } else {
      setStatusMessage(
        'O Android/Chrome ainda não liberou o prompt automático. Abra o menu (⋮) e toque em "Instalar app" ou "Adicionar à tela inicial".'
      );
    }
  };

  if (!visible || installed) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center bg-[#1D221F]/50 p-4 pt-6 backdrop-blur-[2px] no-print"
      style={{ animation: 'fadeIn 0.2s ease-out' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-banner-title"
    >
      <div
        className="w-full max-w-md rounded-2xl bg-[#FAF6EE] border border-[#E2D9C9] p-5 shadow-2xl"
        style={{ animation: 'slideDown 0.35s ease-out' }}
      >
        <div className="flex items-start gap-4">
          <img
            src={`${(import.meta.env.BASE_URL || '/estante-livros-PIBJI/').replace(/\/?$/, '/')}logo_app.png`}
            alt="Ícone do app Ex Libris"
            className="h-16 w-16 shrink-0 rounded-2xl shadow-md border border-[#E2D9C9]"
          />

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <h2 id="install-banner-title" className="font-display text-lg font-semibold text-[#1E3A2F]">
                Instale o Ex Libris
              </h2>
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg p-1 text-[#4B534E] hover:bg-[#EFE9DE] cursor-pointer"
                aria-label="Fechar aviso de instalação"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {installed ? (
              <div className="mt-2 flex items-center gap-2 text-sm text-[#24473A]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Este aplicativo já está instalado neste dispositivo.</span>
              </div>
            ) : (
              <p className="mt-1 text-sm leading-relaxed text-[#4B534E]">
                Adicione o Ex Libris à tela inicial para abrir mais rápido e acessar suas estantes com praticidade.
              </p>
            )}
          </div>
        </div>

        <div className="mt-4 space-y-3">
          <button
            type="button"
            onClick={handleInstallClick}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#24473A] px-4 py-3 text-sm font-semibold text-[#FAF6EE] shadow-sm transition hover:bg-[#1B362C] cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Instalar
          </button>

          {!deferredPrompt && (
            isIos ? (
              <div className="rounded-xl bg-white p-3 text-xs leading-relaxed text-[#4B534E] border border-[#E2D9C9]">
                <p className="font-semibold text-[#1E3A2F]">Como instalar no iPhone / iPad:</p>
                <ol className="mt-1 list-decimal space-y-1 pl-4">
                  <li className="flex items-center gap-1">
                    Toque em <strong>Compartilhar</strong> <Share className="inline h-3.5 w-3.5" /> no Safari.
                  </li>
                  <li>
                    Selecione <strong>Adicionar à Tela de Início</strong>.
                  </li>
                </ol>
              </div>
            ) : (
              <div className="flex items-start gap-2 rounded-xl bg-white p-3 text-xs text-[#4B534E] border border-[#E2D9C9]">
                <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-[#24473A]" />
                <span>
                  Se o diálogo não abrir automaticamente, toque no menu do navegador (<strong>⋮</strong>) e escolha <strong>Instalar app</strong> ou <strong>Adicionar à tela inicial</strong>.
                </span>
              </div>
            )
          )}

          {statusMessage && (
            <p className="text-xs text-[#24473A] bg-[#E3ECE7] border border-[#24473A]/20 rounded-xl px-3 py-2">
              {statusMessage}
            </p>
          )}

          <label className="flex cursor-pointer items-center gap-2 text-xs text-[#4B534E] select-none">
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(e) => setDontShowAgain(e.target.checked)}
              className="h-4 w-4 rounded border-[#D8CEBC] accent-[#24473A]"
            />
            Não mostrar novamente esta tela
          </label>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg px-4 py-2 text-xs font-medium text-[#4B534E] hover:bg-[#EFE9DE] cursor-pointer"
          >
            Agora não
          </button>
        </div>
      </div>
    </div>
  );
};

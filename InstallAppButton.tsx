import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

/**
 * Botão de instalação PWA para rodapé.
 * - Aparece no celular (Android/iOS) e no computador quando o app ainda não está instalado.
 * - Oculta-se automaticamente se o app já estiver aberto em modo standalone (instalado)
 *   ou após o usuário aceitar a instalação.
 */
export const InstallAppButton: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showIosTip, setShowIosTip] = useState(false);

  useEffect(() => {
    const checkInstalled = () => {
      const standaloneMedia = window.matchMedia?.('(display-mode: standalone)').matches;
      const iosStandalone = (window.navigator as { standalone?: boolean }).standalone === true;
      return Boolean(standaloneMedia || iosStandalone);
    };

    if (checkInstalled()) {
      setIsInstalled(true);
      return;
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowIosTip(false);
    };

    const mediaQuery = window.matchMedia?.('(display-mode: standalone)');
    const handleDisplayModeChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        setIsInstalled(true);
        setDeferredPrompt(null);
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    mediaQuery?.addEventListener?.('change', handleDisplayModeChange);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      mediaQuery?.removeEventListener?.('change', handleDisplayModeChange);
    };
  }, []);

  if (isInstalled) {
    return null;
  }

  const isIos =
    /iphone|ipad|ipod/i.test(window.navigator.userAgent) &&
    !(window as unknown as { MSStream?: unknown }).MSStream;

  if (!deferredPrompt && !isIos) {
    return null;
  }

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
      return;
    }

    if (isIos) {
      setShowIosTip((prev) => !prev);
    }
  };

  return (
    <div className="flex flex-col items-center gap-2 max-w-full">
      <button
        type="button"
        onClick={handleInstallClick}
        className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border border-[#D8CEBC] bg-white hover:bg-[#EFE9DE] text-[#24473A] active:scale-[0.98] transition-all max-w-full cursor-pointer shadow-xs"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Instalar aplicativo</span>
      </button>

      {showIosTip && isIos && (
        <p className="text-[11px] text-center text-[#4B534E] max-w-xs px-2">
          No Safari, toque em <strong>Compartilhar</strong> e depois em{' '}
          <strong>Adicionar à Tela de Início</strong>.
        </p>
      )}
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import { Download, Share, Smartphone, SquarePlus, X } from 'lucide-react';
import {
  BeforeInstallPromptEvent,
  initPwaInstallListener,
  isAppAlreadyInstalled,
  isInstallDismissed,
  isIosDevice,
  isSafariBrowser,
  setInstallDismissed,
  subscribeInstallPrompt,
  triggerNativeInstallPrompt,
} from '../utils/pwaInstall';

interface InstallAppBannerProps {
  delayMs?: number;
}

export const InstallAppBanner: React.FC<InstallAppBannerProps> = ({
  delayMs = 1200,
}) => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const [installed, setInstalled] = useState<boolean>(() => isAppAlreadyInstalled());
  const [dontShowAgain, setDontShowAgain] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showIosGuide, setShowIosGuide] = useState<boolean>(() => isIosDevice());

  const ios = isIosDevice();
  const safari = isSafariBrowser();

  useEffect(() => {
    initPwaInstallListener();

    if (isAppAlreadyInstalled() || isInstallDismissed()) {
      setInstalled(isAppAlreadyInstalled());
      setVisible(false);
      return;
    }

    const unsubscribe = subscribeInstallPrompt((prompt) => {
      setDeferredPrompt(prompt);
      if (prompt && !isAppAlreadyInstalled() && !isInstallDismissed()) {
        setVisible(true);
      }
    });

    const timer = window.setTimeout(() => {
      if (!isAppAlreadyInstalled() && !isInstallDismissed()) {
        setVisible(true);
      }
    }, delayMs);

    const onAppInstalled = () => {
      setInstalled(true);
      setVisible(false);
      setDeferredPrompt(null);
    };

    window.addEventListener('appinstalled', onAppInstalled);

    return () => {
      window.clearTimeout(timer);
      unsubscribe();
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, [delayMs]);

  if (installed || !visible) return null;

  const handleDismiss = () => {
    if (dontShowAgain) {
      setInstallDismissed(true);
    }
    setVisible(false);
  };

  const handleInstallClick = async () => {
    setFeedback(null);

    if (ios) {
      setShowIosGuide(true);
      setFeedback(
        safari
          ? 'No iPhone/iPad, siga os 2 passos abaixo pelo botão Compartilhar do Safari.'
          : 'No iPhone/iPad, abra este site no Safari (ou toque em Compartilhar) e escolha "Adicionar à Tela de Início".'
      );
      return;
    }

    if (!deferredPrompt) {
      setFeedback(
        'No Android/Chrome, toque no menu (⋮) e escolha "Instalar aplicativo" ou "Adicionar à tela inicial".'
      );
      return;
    }

    setInstalling(true);
    try {
      const outcome = await triggerNativeInstallPrompt();
      if (outcome === 'accepted') {
        setInstalled(true);
        setVisible(false);
      } else if (outcome === 'dismissed') {
        setFeedback('Instalação cancelada. Você pode instalar depois pelo menu do navegador.');
      }
    } finally {
      setInstalling(false);
    }
  };

  return (
    <div
      className="fixed max-w-[calc(100vw-1.5rem)] overflow-x-clip bottom-4 left-4 right-4 z-[90] mx-auto max-w-md rounded-2xl border border-[#D8CEBC] bg-[#FAF6F1] p-4 text-[#1D221F] shadow-xl no-print"
      role="dialog"
      aria-modal="false"
      aria-labelledby="install-banner-title"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2
            id="install-banner-title"
            className="font-display text-lg font-semibold leading-snug text-[#1E3A2F]"
          >
            Instale o Ex Libris
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-[#4B534E]">
            {ios
              ? 'Adicione o Ex Libris à Tela de Início do seu iPhone para abrir em tela cheia como um app.'
              : 'Adicione o Ex Libris à tela inicial para abrir mais rápido e acessar suas estantes com praticidade.'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          className="rounded-lg p-1.5 text-[#5A625C] hover:bg-[#EDE5D8] hover:text-[#1D221F] cursor-pointer"
          aria-label="Fechar aviso de instalação"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={installing}
          onClick={() => void handleInstallClick()}
          className="inline-flex flex-wrap items-center gap-2 min-w-0 rounded-xl bg-[#24473A] px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-[#1B352B] disabled:opacity-60 cursor-pointer"
        >
          {ios ? <Share className="h-4 w-4" /> : <Download className="h-4 w-4" />}
          {ios ? 'Como instalar no iPhone' : installing ? 'Instalando...' : 'Instalar'}
        </button>

        <button
          type="button"
          onClick={handleDismiss}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8CEBC] bg-white px-3.5 py-2 text-sm font-medium text-[#4B534E] hover:bg-[#EFE9DE] cursor-pointer"
        >
          Agora não
        </button>
      </div>

      {showIosGuide ? (
        <div className="mt-3 space-y-2 rounded-xl bg-[#F2ECE2] p-3 text-xs leading-relaxed text-[#4B534E]">
          <p className="font-semibold text-[#1E3A2F]">Passo a passo no iPhone / iPad:</p>
          <div className="flex items-start gap-2">
            <Share className="mt-0.5 h-4 w-4 shrink-0 text-[#24473A]" />
            <span>
              1. Toque no ícone <strong className="font-semibold text-[#1D221F]">Compartilhar</strong> na barra inferior do{' '}
              {safari ? 'Safari' : 'navegador (preferencialmente Safari)'}.
            </span>
          </div>
          <div className="flex items-start gap-2">
            <SquarePlus className="mt-0.5 h-4 w-4 shrink-0 text-[#24473A]" />
            <span>
              2. Role para baixo e toque em{' '}
              <strong className="font-semibold text-[#1D221F]">Adicionar à Tela de Início</strong> e depois em{' '}
              <strong className="font-semibold text-[#1D221F]">Adicionar</strong>.
            </span>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex items-start gap-2 rounded-xl bg-[#F2ECE2] px-3 py-2 text-xs leading-relaxed text-[#4B534E]">
          <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-[#24473A]" />
          <span>
            Se o diálogo não abrir automaticamente, toque no menu do navegador (⋮) e escolha{' '}
            <strong className="font-semibold text-[#1D221F]">Instalar app</strong> ou{' '}
            <strong className="font-semibold text-[#1D221F]">Adicionar à tela inicial</strong>.
          </span>
        </div>
      )}

      {feedback && (
        <p className="mt-2 text-xs font-medium text-[#9E3F1B]" role="status">
          {feedback}
        </p>
      )}

      <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-[#4B534E] select-none">
        <input
          type="checkbox"
          checked={dontShowAgain}
          onChange={(e) => setDontShowAgain(e.target.checked)}
          className="h-4 w-4 rounded border-[#CFC4B0] accent-[#24473A]"
        />
        <span>Não mostrar novamente esta tela</span>
      </label>
    </div>
  );
};

export { isAppAlreadyInstalled } from '../utils/pwaInstall';

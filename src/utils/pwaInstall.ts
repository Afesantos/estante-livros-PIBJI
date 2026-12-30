export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const INSTALLED_KEY = 'exlibris:app-installed';
const DISMISS_KEY = 'exlibris:install-prompt-dismissed';

type Listener = (prompt: BeforeInstallPromptEvent | null) => void;

let deferredPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<Listener>();
let initialized = false;

function notify() {
  listeners.forEach((fn) => fn(deferredPrompt));
}

export function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const standaloneMedia = window.matchMedia?.('(display-mode: standalone)').matches;
  const iosStandalone = (window.navigator as { standalone?: boolean }).standalone === true;
  return Boolean(standaloneMedia || iosStandalone);
}

export function initPwaInstallListener(): void {
  if (typeof window === 'undefined' || initialized) return;
  initialized = true;

  // Se estiver aberto em aba normal do navegador, limpa marca antiga de instalação
  // caso o usuário tenha desinstalado o atalho no Android.
  if (!isRunningStandalone()) {
    try {
      localStorage.removeItem(INSTALLED_KEY);
    } catch {
      // ignora erro de storage
    }
  }

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    notify();
  });

  window.addEventListener('appinstalled', () => {
    try {
      localStorage.setItem(INSTALLED_KEY, 'true');
    } catch {
      // ignora erro de storage
    }
    deferredPrompt = null;
    notify();
  });

  // Registra um Service Worker mínimo para liberar o prompt nativo no Android/Chrome
  if ('serviceWorker' in navigator && !import.meta.env.DEV) {
    const base = (import.meta.env.BASE_URL || '/estante-livros-PIBJI/').replace(/\/?$/, '/');
    window.addEventListener('load', () => {
      navigator.serviceWorker.register(`${base}sw.js`, { scope: base }).catch(() => {
        // ignora falha de registro em ambiente local/dev
      });
    });
  }
}

export function getDeferredInstallPrompt(): BeforeInstallPromptEvent | null {
  return deferredPrompt;
}

export function subscribeInstallPrompt(listener: Listener): () => void {
  initPwaInstallListener();
  listeners.add(listener);
  listener(deferredPrompt);
  return () => {
    listeners.delete(listener);
  };
}

export function isAppAlreadyInstalled(): boolean {
  if (typeof window === 'undefined') return false;
  if (isRunningStandalone()) return true;
  let savedInstalled = false;
  try {
    savedInstalled = localStorage.getItem(INSTALLED_KEY) === 'true';
  } catch {
    savedInstalled = false;
  }
  return savedInstalled;
}

export function setInstallDismissed(dismissed: boolean): void {
  try {
    if (dismissed) {
      localStorage.setItem(DISMISS_KEY, 'true');
    } else {
      localStorage.removeItem(DISMISS_KEY);
    }
  } catch {
    // ignora
  }
}

export function isInstallDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) === 'true';
  } catch {
    return false;
  }
}

export async function triggerNativeInstallPrompt(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!deferredPrompt) return 'unavailable';
  try {
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      try {
        localStorage.setItem(INSTALLED_KEY, 'true');
      } catch {
        // ignora
      }
    }
    deferredPrompt = null;
    notify();
    return outcome;
  } catch {
    deferredPrompt = null;
    notify();
    return 'unavailable';
  }
}

export function isIosDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isTouchMac = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return /iPhone|iPad|iPod/i.test(ua) || isTouchMac;
}

export function isSafariBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|Android/i.test(ua);
}

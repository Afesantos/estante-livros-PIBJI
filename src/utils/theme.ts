export type ThemeMode = 'light' | 'dark' | 'system';

const THEME_STORAGE_KEY = 'ex_libris_theme_mode';

export function getSavedTheme(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') {
      return saved;
    }
  } catch {
    // Ignora erro de acesso ao localStorage
  }
  return 'light';
}

export function applyTheme(mode: ThemeMode): void {
  const root = document.documentElement;
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const shouldUseDark = mode === 'dark' || (mode === 'system' && prefersDark);

  root.classList.toggle('dark', shouldUseDark);
  root.dataset.theme = shouldUseDark ? 'dark' : 'light';

  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    // Ignora erro de acesso ao localStorage
  }
}

import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';

const THEME_KEY = 'app_theme';
const STORAGE_EVENT = 'debter-theme-change';

interface ThemeContextValue {
  theme: ThemeMode;
  resolved: 'light' | 'dark';
  setTheme: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'light',
  resolved: 'light',
  setTheme: () => {},
});

function systemPrefersDark(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
}

function telegramPrefersDark(): boolean | null {
  try {
    const tg = window.Telegram?.WebApp;
    if (!tg) return null;
    return tg.colorScheme === 'dark';
  } catch {
    return null;
  }
}

function applyTheme(mode: ThemeMode): 'light' | 'dark' {
  let resolved: 'light' | 'dark';
  if (mode === 'system') {
    const tgDark = telegramPrefersDark();
    resolved = tgDark !== null ? (tgDark ? 'dark' : 'light') : systemPrefersDark() ? 'dark' : 'light';
  } else {
    resolved = mode;
  }
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', resolved === 'dark');
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) {
      themeColor.setAttribute('content', resolved === 'dark' ? '#1A1A2E' : '#FFFFFF');
    }
  }
  return resolved;
}

function getInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
  } catch { /* ignore */ }
  // Default to light (white) theme so the app always opens clean unless the
  // user explicitly picks dark/system in Settings.
  return 'light';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(getInitialTheme);
  const [resolved, setResolved] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    const initial = getInitialTheme();
    setResolved(applyTheme(initial));

    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    const onSystemChange = () => {
      const current = getInitialTheme();
      if (current === 'system') setResolved(applyTheme('system'));
    };
    media?.addEventListener?.('change', onSystemChange);

    const tg = window.Telegram?.WebApp;
    const onTelegramThemeChange = () => {
      const current = getInitialTheme();
      if (current === 'system') setResolved(applyTheme('system'));
    };
    tg?.onEvent?.('themeChanged', onTelegramThemeChange);

    return () => {
      media?.removeEventListener?.('change', onSystemChange);
      tg?.offEvent?.('themeChanged', onTelegramThemeChange);
    };
  }, []);

  const setTheme = useCallback((mode: ThemeMode) => {
    try {
      localStorage.setItem(THEME_KEY, mode);
    } catch { /* ignore */ }
    setThemeState(mode);
    setResolved(applyTheme(mode));
    window.dispatchEvent(new CustomEvent(STORAGE_EVENT, { detail: mode }));
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, resolved, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}

export default ThemeProvider;

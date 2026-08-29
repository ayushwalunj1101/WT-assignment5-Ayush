import { useCallback, useEffect, useState } from 'react';

import { DEFAULT_THEME, THEME_STORAGE_KEY, THEMES } from '../lib/constants.js';

const DARK_QUERY = '(prefers-color-scheme: dark)';

/**
 * Reads the persisted choice. Every storage access is guarded: private windows and
 * hardened browsers throw on localStorage rather than returning null.
 *
 * The same key is read by the inline script in index.html, which stamps the theme
 * before the first paint so a stored dark theme never flashes light.
 */
export function readStoredTheme() {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return THEMES.includes(stored) ? stored : DEFAULT_THEME;
  } catch (error) {
    return DEFAULT_THEME;
  }
}

function storeTheme(theme) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch (error) {
    /* Nothing to do: the theme still applies for this session. */
  }
}

/**
 * Stamps document.documentElement.dataset.theme. 'system' *removes* the attribute so
 * the guarded prefers-color-scheme block in tokens.css takes over; writing
 * data-theme="system" would match neither dark selector and pin the page to light.
 */
export function applyTheme(theme) {
  const root = document.documentElement;
  if (theme === 'light' || theme === 'dark') {
    root.dataset.theme = theme;
  } else {
    delete root.dataset.theme;
  }
}

function prefersDark() {
  try {
    return window.matchMedia(DARK_QUERY).matches;
  } catch (error) {
    return false;
  }
}

/**
 * The application's only piece of persisted client state.
 *
 * @returns {{ theme: string, resolvedTheme: 'light'|'dark', setTheme: (t: string) => void, cycleTheme: () => void }}
 *          `theme` is the setting (light / dark / system); `resolvedTheme` is what is
 *          actually on screen, which is what a control should report.
 */
export function useTheme() {
  const [theme, setThemeState] = useState(readStoredTheme);
  const [systemDark, setSystemDark] = useState(prefersDark);

  useEffect(() => {
    applyTheme(theme);
    storeTheme(theme);
  }, [theme]);

  useEffect(() => {
    const query = window.matchMedia(DARK_QUERY);
    const handleChange = (event) => setSystemDark(event.matches);
    query.addEventListener('change', handleChange);
    return () => query.removeEventListener('change', handleChange);
  }, []);

  // Another tab changing the theme should not leave this one out of step.
  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key === THEME_STORAGE_KEY) {
        setThemeState(readStoredTheme());
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const setTheme = useCallback((next) => {
    if (THEMES.includes(next)) {
      setThemeState(next);
    }
  }, []);

  const cycleTheme = useCallback(() => {
    setThemeState((current) => {
      const index = THEMES.indexOf(current);
      return THEMES[(index + 1) % THEMES.length];
    });
  }, []);

  const resolvedTheme = theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;

  return { theme, resolvedTheme, setTheme, cycleTheme };
}

export default useTheme;

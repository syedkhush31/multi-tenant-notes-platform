// Light / dark theme.
// - Default = the user's system preference (prefers-color-scheme).
// - The toggle saves the choice in localStorage.
// - We set data-theme="light|dark" on <html>; all colours are CSS variables that
//   depend on it (see styles.css). index.html applies the saved theme before
//   React loads, so there is no flash of the wrong theme.
import { createContext, useCallback, useContext, useEffect, useState } from 'react';

const KEY = 'theme';
const ThemeContext = createContext(null);
export const useTheme = () => useContext(ThemeContext);

function readSaved() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}
function systemTheme() {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => readSaved() || systemTheme());

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const toggle = useCallback(() => {
    setTheme((current) => {
      const next = current === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(KEY, next); } catch { /* private mode: just don't save */ }
      return next;
    });
  }, []);

  return <ThemeContext.Provider value={{ theme, toggle }}>{children}</ThemeContext.Provider>;
}

"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useSyncExternalStore,
} from "react";

type ThemeContextValue = {
  dark: boolean;
  setDark: (dark: boolean) => void;
  toggleDark: () => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  dark: false,
  setDark: () => {},
  toggleDark: () => {},
});

const STORAGE_KEY = "psy-e4-theme-dark";
// Pre-rename key: read once as a fallback so existing users keep their theme.
const LEGACY_STORAGE_KEY = "psychquest-theme-dark";
const THEME_EVENT = "psy-e4-theme-change";

function subscribeTheme(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(THEME_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(THEME_EVENT, callback);
  };
}

function getThemeSnapshot(): boolean {
  try {
    const saved =
      window.localStorage.getItem(STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    return saved !== null ? JSON.parse(saved) === true : false;
  } catch {
    return false;
  }
}

function getServerThemeSnapshot(): boolean {
  return false;
}

type DocumentWithViewTransition = Document & {
  startViewTransition?: (updateCallback: () => void) => {
    finished: Promise<void>;
  };
};

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const dark = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot,
  );

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", dark);
    root.style.colorScheme = dark ? "dark" : "light";
  }, [dark]);

  const setDark = useCallback((next: boolean) => {
    const root = document.documentElement;
    if (
      root.classList.contains("dark") === next &&
      getThemeSnapshot() === next
    ) {
      return;
    }

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const commitTheme = () => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      root.classList.toggle("dark", next);
      root.style.colorScheme = next ? "dark" : "light";
      window.dispatchEvent(new Event(THEME_EVENT));
    };

    const docWithVt = document as DocumentWithViewTransition;
    if (!reduceMotion && typeof docWithVt.startViewTransition === "function") {
      try {
        const transition = docWithVt.startViewTransition(commitTheme);
        void transition.finished.catch(() => {});
        return;
      } catch {
        // If view-transition capture is unavailable, apply the theme immediately.
      }
    }

    // Avoid per-element CSS color transitions on large pages and unsupported browsers.
    commitTheme();
  }, []);

  const toggleDark = useCallback(() => {
    setDark(!document.documentElement.classList.contains("dark"));
  }, [setDark]);

  return (
    <ThemeContext.Provider value={{ dark, setDark, toggleDark }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}

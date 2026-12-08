"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import {
  DEFAULT_SITE_THEME,
  normalizeThemePalette,
  siteThemeCssVariables,
  type SiteThemeRecord,
} from "@/lib/site-theme";
import {
  getPreviewActiveSiteThemeJson,
  SITE_THEME_CHANGE_EVENT,
} from "@/lib/site-theme-storage";

type ThemeContextValue = {
  dark: boolean;
  isChangingTheme: boolean;
  setDark: (dark: boolean) => void;
  toggleDark: () => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  dark: false,
  isChangingTheme: false,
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
  window.addEventListener(SITE_THEME_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(THEME_EVENT, callback);
    window.removeEventListener(SITE_THEME_CHANGE_EVENT, callback);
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

function parseActiveSiteTheme(
  json: string,
  fallback: SiteThemeRecord,
): SiteThemeRecord {
  try {
    const value = JSON.parse(json) as Partial<SiteThemeRecord>;
    if (!value || typeof value !== "object") return fallback;
    return {
      ...fallback,
      ...value,
      id: typeof value.id === "string" ? value.id : fallback.id,
      name: typeof value.name === "string" ? value.name : fallback.name,
      light: normalizeThemePalette(value.light, fallback.light),
      dark: normalizeThemePalette(value.dark, fallback.dark),
    };
  } catch {
    return fallback;
  }
}

type DocumentWithViewTransition = Document & {
  startViewTransition?: (updateCallback: () => void) => {
    finished: Promise<void>;
  };
};

export function ThemeProvider({
  children,
  initialSiteTheme = DEFAULT_SITE_THEME,
  allowLocalThemeOverride = false,
}: {
  children: React.ReactNode;
  initialSiteTheme?: SiteThemeRecord;
  allowLocalThemeOverride?: boolean;
}) {
  const [isChangingTheme, setIsChangingTheme] = useState(false);
  const dark = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot,
  );

  const getSiteThemeSnapshot = useCallback(() => {
    if (allowLocalThemeOverride) {
      const previewTheme = getPreviewActiveSiteThemeJson();
      if (previewTheme) return previewTheme;
    }
    return JSON.stringify(initialSiteTheme);
  }, [allowLocalThemeOverride, initialSiteTheme]);
  const getServerSiteThemeSnapshot = useCallback(
    () => JSON.stringify(initialSiteTheme),
    [initialSiteTheme],
  );
  const activeSiteThemeJson = useSyncExternalStore(
    subscribeTheme,
    getSiteThemeSnapshot,
    getServerSiteThemeSnapshot,
  );
  const activeSiteTheme = useMemo(
    () => parseActiveSiteTheme(activeSiteThemeJson, initialSiteTheme),
    [activeSiteThemeJson, initialSiteTheme],
  );

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", dark);
    root.style.colorScheme = dark ? "dark" : "light";
  }, [dark]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.pqSiteTheme = "active";
    for (const [property, value] of Object.entries(siteThemeCssVariables(activeSiteTheme))) {
      root.style.setProperty(property, value as string);
    }
  }, [activeSiteTheme]);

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
        setIsChangingTheme(true);
        const transition = docWithVt.startViewTransition(commitTheme);
        void transition.finished.then(
          () => setIsChangingTheme(false),
          () => setIsChangingTheme(false),
        );
        return;
      } catch {
        setIsChangingTheme(false);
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
    <ThemeContext.Provider value={{ dark, isChangingTheme, setDark, toggleDark }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}

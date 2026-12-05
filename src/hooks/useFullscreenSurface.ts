"use client";

import { useCallback, useEffect, useState, type RefObject } from "react";

type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};

type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

function getActiveFullscreenElement() {
  const fullscreenDocument = document as FullscreenDocument;
  return (
    fullscreenDocument.fullscreenElement ??
    fullscreenDocument.webkitFullscreenElement ??
    null
  );
}

/** Native fullscreen where available, with an immersive fixed-viewport fallback for mobile browsers. */
export function useFullscreenSurface<T extends HTMLElement>(
  surfaceRef: RefObject<T | null>,
) {
  const [nativeFullscreen, setNativeFullscreen] = useState(false);
  const [fallbackFullscreen, setFallbackFullscreen] = useState(false);

  useEffect(() => {
    const syncFullscreenState = () => {
      setNativeFullscreen(getActiveFullscreenElement() === surfaceRef.current);
    };

    document.addEventListener("fullscreenchange", syncFullscreenState);
    document.addEventListener("webkitfullscreenchange", syncFullscreenState);
    syncFullscreenState();

    return () => {
      document.removeEventListener("fullscreenchange", syncFullscreenState);
      document.removeEventListener("webkitfullscreenchange", syncFullscreenState);
    };
  }, [surfaceRef]);

  useEffect(() => {
    if (!fallbackFullscreen) return;

    const root = document.documentElement;
    const body = document.body;
    const previousRootOverflow = root.style.overflow;
    const previousBodyOverflow = body.style.overflow;
    root.style.overflow = "hidden";
    body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setFallbackFullscreen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      root.style.overflow = previousRootOverflow;
      body.style.overflow = previousBodyOverflow;
    };
  }, [fallbackFullscreen]);

  const toggleFullscreen = useCallback(async () => {
    const surface = surfaceRef.current;
    if (!surface) return;

    if (fallbackFullscreen) {
      setFallbackFullscreen(false);
      return;
    }

    if (getActiveFullscreenElement() === surface) {
      const fullscreenDocument = document as FullscreenDocument;
      const exitNativeFullscreen =
        fullscreenDocument.exitFullscreen?.bind(fullscreenDocument) ??
        fullscreenDocument.webkitExitFullscreen?.bind(fullscreenDocument);
      if (exitNativeFullscreen) {
        try {
          await exitNativeFullscreen();
        } catch {
          // Keep the native fullscreen state in place if the browser rejects exit.
        }
      }
      return;
    }

    const fullscreenSurface = surface as FullscreenElement;
    const enterNativeFullscreen =
      fullscreenSurface.requestFullscreen?.bind(fullscreenSurface) ??
      fullscreenSurface.webkitRequestFullscreen?.bind(fullscreenSurface);

    if (!enterNativeFullscreen) {
      setFallbackFullscreen(true);
      return;
    }

    try {
      await enterNativeFullscreen();
    } catch {
      // iOS and embedded browsers often expose but reject the Fullscreen API.
      setFallbackFullscreen(true);
    }
  }, [fallbackFullscreen, surfaceRef]);

  return {
    isFullscreen: nativeFullscreen || fallbackFullscreen,
    isFallbackFullscreen: fallbackFullscreen,
    toggleFullscreen,
  };
}

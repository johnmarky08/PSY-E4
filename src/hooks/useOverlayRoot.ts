"use client";

import { useSyncExternalStore } from "react";

type FullscreenDocument = Document & { webkitFullscreenElement?: Element | null };

function subscribe(onChange: () => void) {
  document.addEventListener("fullscreenchange", onChange);
  document.addEventListener("webkitfullscreenchange", onChange);
  return () => {
    document.removeEventListener("fullscreenchange", onChange);
    document.removeEventListener("webkitfullscreenchange", onChange);
  };
}

function getSnapshot(): HTMLElement {
  const doc = document as FullscreenDocument;
  return ((doc.fullscreenElement ?? doc.webkitFullscreenElement) as HTMLElement | null) ?? document.body;
}

const getServerSnapshot = () => null;

/**
 * Where overlays (dialogs, popovers, toasts, modals) must be portaled. In native
 * fullscreen the browser paints only the fullscreen element and its descendants, so
 * anything portaled to document.body would open invisibly behind it. Returns the
 * fullscreen element while one is active, otherwise document.body (null on the server).
 *
 * Overlays also need a z-index above the reader's fullscreen fallback (10000).
 */
export function useOverlayRoot(): HTMLElement | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

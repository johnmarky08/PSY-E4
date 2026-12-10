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

// Elements whose children are never rendered: an overlay portaled into one would vanish.
const NON_CONTAINER_TAGS = new Set(["IFRAME", "VIDEO", "AUDIO", "IMG", "CANVAS", "EMBED", "OBJECT"]);

let lastRoot: HTMLElement | null = null;

function getSnapshot(): HTMLElement {
  const doc = document as FullscreenDocument;
  const fullscreen = (doc.fullscreenElement ?? doc.webkitFullscreenElement) as HTMLElement | null;

  // A media element went fullscreen (e.g. the YouTube player inside the tutorial modal).
  // It usually lives inside an overlay, so moving the portal would unmount that overlay,
  // destroy the fullscreen element and immediately exit fullscreen. Keep the current root.
  if (fullscreen && NON_CONTAINER_TAGS.has(fullscreen.tagName)) {
    return lastRoot && lastRoot.isConnected ? lastRoot : document.body;
  }

  lastRoot = fullscreen ?? document.body;
  return lastRoot;
}

const getServerSnapshot = () => null;

/**
 * Where overlays (dialogs, popovers, toasts, modals) must be portaled. In native
 * fullscreen the browser paints only the fullscreen element and its descendants, so
 * anything portaled to document.body would open invisibly behind it. Returns the
 * fullscreen element while one is active, otherwise document.body (null on the server).
 * A fullscreen iframe/video is ignored: overlays stay where they were.
 *
 * Overlays also need a z-index above the reader's fullscreen fallback (10000).
 */
export function useOverlayRoot(): HTMLElement | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useOverlayRoot } from "@/hooks/useOverlayRoot";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

export type ToastKind = "success" | "error" | "info";

export type ToastItem = {
  id: string;
  kind: ToastKind;
  message: string;
};

type Listener = (items: ToastItem[]) => void;

let toastsState: ToastItem[] = [];
const listeners = new Set<Listener>();

function emit() {
  for (const listener of listeners) {
    listener(toastsState);
  }
}

function pushToast(kind: ToastKind, message: string, durationMs = 4500) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  toastsState = [...toastsState.slice(-2), { id, kind, message }];
  emit();

  if (typeof window !== "undefined" && durationMs > 0) {
    window.setTimeout(() => {
      dismissToast(id);
    }, durationMs);
  }
}

export function dismissToast(id: string) {
  toastsState = toastsState.filter((item) => item.id !== id);
  emit();
}

export const toast = {
  success: (message: string) => pushToast("success", message),
  error: (message: string) => pushToast("error", message, 5500),
  info: (message: string) => pushToast("info", message),
};

export function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => {
    listeners.add(setItems);
    return () => {
      listeners.delete(setItems);
    };
  }, []);

  // Toasts must render inside the fullscreen element while one is active.
  const overlayRoot = useOverlayRoot();
  if (!overlayRoot) return null;

  if (items.length === 0) {
    return createPortal(
      <div
        id="pq-toaster"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-3 top-[calc(3.75rem+env(safe-area-inset-top))] z-[10080] md:inset-x-auto md:bottom-6 md:right-6 md:top-auto"
      />,
      overlayRoot,
    );
  }

  return createPortal(
    <div
      id="pq-toaster"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-3 top-[calc(3.75rem+env(safe-area-inset-top))] z-[10080] flex flex-col gap-2 md:inset-x-auto md:bottom-6 md:right-6 md:top-auto md:w-96"
    >
      {items.map((item) => {
        const tone =
          item.kind === "error"
            ? "border-red-500/35 bg-red-950/95 text-red-50"
            : item.kind === "success"
              ? "border-white/12 bg-[#0F2E12]/96 text-[#DCEBCA]"
              : "border-white/12 bg-[#163B19]/96 text-white";

        return (
          <div
            key={item.id}
            role="status"
            className={`pq-micro-chip pointer-events-auto flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm shadow-overlay backdrop-blur-md ${tone}`}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              {item.kind === "error" ? (
                <AlertCircle
                  aria-hidden="true"
                  className="h-4 w-4 shrink-0 text-red-300"
                  strokeWidth={2}
                />
              ) : item.kind === "success" ? (
                <CheckCircle2
                  aria-hidden="true"
                  className="h-4 w-4 shrink-0 text-[#A9C78B]"
                  strokeWidth={2}
                />
              ) : (
                <Info
                  aria-hidden="true"
                  className="h-4 w-4 shrink-0 text-[#CFE1B9]"
                  strokeWidth={2}
                />
              )}
              <p className="leading-snug font-medium">{item.message}</p>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(item.id)}
              aria-label="Dismiss notification"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-current opacity-75 transition-opacity hover:bg-white/10 hover:opacity-100 cursor-pointer"
            >
              <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>,
    overlayRoot,
  );
}

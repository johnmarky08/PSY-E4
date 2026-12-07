"use client";

/**
 * App-styled replacement for window.alert / confirm / prompt.
 *
 *   const ok = await dialog.confirm({ title: "Leave page?", message: "…" });
 *   const alt = await dialog.prompt({ title: "Describe this image", label: "Alt text" });
 *   await dialog.alert({ title: "Heads up", message: "…" });
 *
 * <DialogHost /> is mounted once in the root layout. Dialogs animate in and out
 * (scale + fade, spring easing; instant with prefers-reduced-motion), trap
 * focus, close on Escape / backdrop click, and restore focus afterwards.
 */
import React, { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useOverlayRoot } from "@/hooks/useOverlayRoot";
import { AlertTriangle, Info, X } from "lucide-react";

type Tone = "default" | "danger" | "warning";

type BaseOptions = {
  title: string;
  message?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: Tone;
};

export type ConfirmOptions = BaseOptions;
export type AlertOptions = Omit<BaseOptions, "cancelLabel">;
export type PromptOptions = BaseOptions & {
  label?: string;
  placeholder?: string;
  defaultValue?: string;
  required?: boolean;
  maxLength?: number;
  multiline?: boolean;
};

type Request =
  | { id: number; kind: "confirm"; options: ConfirmOptions; resolve: (v: boolean) => void }
  | { id: number; kind: "alert"; options: AlertOptions; resolve: (v: void) => void }
  | { id: number; kind: "prompt"; options: PromptOptions; resolve: (v: string | null) => void };

let queue: Request[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const getSnapshot = () => queue;
// Must be a stable reference: a new [] on every call makes React loop.
const EMPTY: Request[] = [];
const getServerSnapshot = () => EMPTY;

function enqueue<R extends Request>(req: Omit<R, "id">) {
  queue = [...queue, { ...req, id: nextId++ } as Request];
  emit();
}

function settle(id: number) {
  queue = queue.filter((r) => r.id !== id);
  emit();
}

export const dialog = {
  confirm(options: ConfirmOptions): Promise<boolean> {
    return new Promise((resolve) => enqueue({ kind: "confirm", options, resolve }));
  },
  alert(options: AlertOptions): Promise<void> {
    return new Promise((resolve) => enqueue({ kind: "alert", options, resolve }));
  },
  prompt(options: PromptOptions): Promise<string | null> {
    return new Promise((resolve) => enqueue({ kind: "prompt", options, resolve }));
  },
};

const EXIT_MS = 200;

export function DialogHost() {
  const items = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  // In fullscreen (e.g. the module reader) dialogs must render inside the fullscreen element.
  const overlayRoot = useOverlayRoot();
  const current = items[0];
  if (!current || !overlayRoot) return null;
  // key: each request gets a fresh panel (and its own enter animation)
  return createPortal(<DialogPanel key={current.id} request={current} />, overlayRoot);
}

function DialogPanel({ request }: { request: Request }) {
  const { options } = request;
  const tone: Tone = options.tone ?? "default";
  const titleId = useId();
  const descId = useId();
  const inputId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const confirmRef = useRef<HTMLButtonElement | null>(null);
  const restoreFocusRef = useRef<Element | null>(null);
  const [visible, setVisible] = useState(false);
  const [closing, setClosing] = useState(false);
  const [value, setValue] = useState(request.kind === "prompt" ? (request.options.defaultValue ?? "") : "");
  const [error, setError] = useState<string | null>(null);

  // enter: mount hidden, flip to visible next frame so the transition runs
  useEffect(() => {
    restoreFocusRef.current = document.activeElement;
    const raf = requestAnimationFrame(() => setVisible(true));
    const focusTimer = setTimeout(() => {
      (request.kind === "prompt" ? inputRef.current : confirmRef.current)?.focus();
    }, 30);
    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(focusTimer);
      html.style.overflow = prevOverflow;
      const el = restoreFocusRef.current as HTMLElement | null;
      if (el && typeof el.focus === "function" && document.contains(el)) el.focus();
    };
  }, [request.kind]);

  const finish = (result: "confirm" | "cancel") => {
    if (closing) return;
    if (result === "confirm" && request.kind === "prompt") {
      const trimmed = value.trim();
      if (request.options.required && !trimmed) {
        setError("This field is required.");
        inputRef.current?.focus();
        return;
      }
    }
    setClosing(true);
    setVisible(false);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.setTimeout(() => {
      if (request.kind === "confirm") request.resolve(result === "confirm");
      else if (request.kind === "alert") request.resolve();
      else request.resolve(result === "confirm" ? value.trim() : null);
      settle(request.id);
    }, reduce ? 0 : EXIT_MS);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      finish("cancel");
      return;
    }
    if (e.key === "Tab" && panelRef.current) {
      const focusables = panelRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };

  const confirmLabel = options.confirmLabel ?? (request.kind === "alert" ? "OK" : request.kind === "prompt" ? "Save" : "Confirm");
  const cancelLabel = request.kind === "alert" ? null : ((options as ConfirmOptions).cancelLabel ?? "Cancel");

  const Icon = tone === "default" ? Info : AlertTriangle;
  // One palette for every dialog, matching the key-term modal; tone only picks the icon.
  const iconTint = "bg-[#EEF3E9] text-[#245A1F] dark:bg-[#204225] dark:text-[#9BE086]";
  const confirmTint = "bg-[#245A1F] hover:bg-[#3F7A2E] focus-visible:ring-[#A9C78B]";

  return (
    <div
      role={request.kind === "alert" || tone !== "default" ? "alertdialog" : "dialog"}
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={options.message ? descId : undefined}
      onKeyDown={onKeyDown}
      className="fixed inset-0 z-[10050] flex items-end justify-center p-3 sm:items-center sm:p-6"
    >
      {/* Scrim */}
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close dialog"
        onClick={() => finish("cancel")}
        className={`pq-overlay-scrim fixed inset-0 cursor-default bg-[#071808]/65 transition-opacity duration-200 ease-[var(--pq-ease-out)] motion-reduce:transition-none ${
          visible ? "opacity-100" : "opacity-0"
        }`}
      />

      {/* Panel */}
      <div
        ref={panelRef}
        className={`relative z-10 w-full max-w-md overflow-hidden rounded-3xl border border-[#b3cf99] bg-white text-[#0F2E12] shadow-overlay transition-all motion-reduce:transition-none dark:border-[#8BD97C]/30 dark:bg-[#132616] dark:text-[#ECF6E5] ${
          visible
            ? "translate-y-0 scale-100 opacity-100 duration-260 ease-[var(--pq-ease-spring)]"
            : "translate-y-4 scale-[0.95] opacity-0 duration-200 ease-[var(--pq-ease-out)]"
        }`}
      >
        {/* Botanical accent bar (matches the key-term modal) */}
        <div className="h-1.5 w-full bg-gradient-to-r from-[#245A1F] via-[#59B04E] to-[#A9C78B]" />

        <form
          className="p-5 sm:p-6"
          onSubmit={(e) => {
            e.preventDefault();
            finish("confirm");
          }}
        >
          <div className="flex items-start gap-3">
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${iconTint}`}>
              <Icon className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <h2 id={titleId} className="text-base font-bold leading-snug sm:text-lg">
                {options.title}
              </h2>
              {options.message && (
                <div id={descId} className="mt-1.5 text-sm leading-relaxed text-[#4b6043] dark:text-[#CFE1B9]">
                  {options.message}
                </div>
              )}
            </div>
            <button
              type="button"
              aria-label="Close"
              onClick={() => finish("cancel")}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#c7ddb5] bg-[#F8FAF6] text-[#4b6043] transition-all duration-150 hover:bg-[#EEF3E9] hover:text-[#0F2E12] active:scale-95 dark:border-white/12 dark:bg-[#1B331F] dark:text-[#CFE1B9] dark:hover:bg-[#25452A] dark:hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            </button>
          </div>

          {request.kind === "prompt" && (
            <div className="mt-4">
              {request.options.label && (
                <label htmlFor={inputId} className="block text-xs font-semibold text-[#4b6043] dark:text-[#CFE1B9] sm:text-sm">
                  {request.options.label}
                  {request.options.required ? " *" : ""}
                </label>
              )}
              {request.options.multiline ? (
                <textarea
                  id={inputId}
                  ref={inputRef}
                  rows={3}
                  value={value}
                  maxLength={request.options.maxLength}
                  placeholder={request.options.placeholder}
                  onChange={(e) => {
                    setValue(e.target.value);
                    if (error) setError(null);
                  }}
                  aria-invalid={Boolean(error)}
                  className="mt-1.5 w-full rounded-xl border border-[#c7ddb5] bg-[#FAFDF8] px-3.5 py-2.5 text-sm text-[#0F2E12] placeholder:text-[#606F49] focus:border-[#245A1F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245A1F]/15"
                />
              ) : (
                <input
                  id={inputId}
                  ref={inputRef}
                  type="text"
                  value={value}
                  maxLength={request.options.maxLength}
                  placeholder={request.options.placeholder}
                  onChange={(e) => {
                    setValue(e.target.value);
                    if (error) setError(null);
                  }}
                  aria-invalid={Boolean(error)}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-[#c7ddb5] bg-[#FAFDF8] px-3.5 py-2.5 text-sm text-[#0F2E12] placeholder:text-[#606F49] focus:border-[#245A1F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245A1F]/15"
                />
              )}
              {error && <p className="mt-1.5 text-xs font-medium text-red-700">{error}</p>}
            </div>
          )}

          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            {cancelLabel && (
              <button
                type="button"
                onClick={() => finish("cancel")}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#c7ddb5] bg-[#F8FAF6] px-4 py-2.5 text-sm font-semibold text-[#0F2E12] transition-all active:scale-[0.98] hover:bg-[#EEF3E9] dark:border-white/15 dark:bg-[#1A331E] dark:text-[#ECF6E5] dark:hover:bg-[#204225] cursor-pointer"
              >
                {cancelLabel}
              </button>
            )}
            <button
              ref={confirmRef}
              type="submit"
              className={`inline-flex min-h-11 items-center justify-center rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 cursor-pointer ${confirmTint}`}
            >
              {confirmLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { useOverlayRoot } from "@/hooks/useOverlayRoot";
import {
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  CircleHelp,
  Info,
  Loader2,
  X,
} from "lucide-react";
import { completeTutorialOnboarding } from "@/actions/account";
import { POST_LOGIN_LOGO_GATE_FINISHED_EVENT } from "@/components/ui/PsyE4Logo";
import type { AppRole } from "@/types/db";
import {
  DEFAULT_DARK_PALETTE,
  DEFAULT_LIGHT_PALETTE,
  isThemeHexColor,
  siteThemeAccentForeground,
  siteThemeAccentText,
  type SiteThemePalette,
  type ThemeModeKey,
} from "@/lib/site-theme";

type TutorialStep = "invite" | "video" | "thanks";
type TutorialMode = "first-login" | "profile";

const noopSubscribe = () => () => {};
const TUTORIAL_PROMPT_DISMISSED_SESSION_PREFIX = "pq_tutorial_prompt_dismissed_session";

function tutorialPromptDismissedSessionKey(userId: string): string {
  return `${TUTORIAL_PROMPT_DISMISSED_SESSION_PREFIX}:${userId}`;
}

type TutorialTheme = Pick<
  SiteThemePalette,
  "page" | "surface" | "softSurface" | "text" | "muted" | "accent" | "accentText" | "border"
> & {
  mode: ThemeModeKey;
  accentForeground: string;
};

type TutorialThemeColor = Exclude<keyof TutorialTheme, "mode">;

const TUTORIAL_THEME_VARIABLES: Record<TutorialThemeColor, string> = {
  page: "page",
  surface: "surface",
  softSurface: "soft-surface",
  text: "text",
  muted: "muted",
  accent: "accent",
  accentText: "accent-text",
  accentForeground: "accent-foreground",
  border: "border",
};

function defaultTutorialTheme(mode: ThemeModeKey): TutorialTheme {
  const palette = mode === "dark" ? DEFAULT_DARK_PALETTE : DEFAULT_LIGHT_PALETTE;
  return {
    mode,
    page: palette.page,
    surface: palette.surface,
    softSurface: palette.softSurface,
    text: palette.text,
    muted: palette.muted,
    accent: palette.accent,
    accentText: siteThemeAccentText(palette),
    accentForeground: siteThemeAccentForeground(palette),
    border: palette.border,
  };
}

const SERVER_TUTORIAL_THEME_SNAPSHOT = JSON.stringify(defaultTutorialTheme("light"));

function subscribeTutorialTheme(callback: () => void) {
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class", "style", "data-pq-site-theme"],
  });
  return () => observer.disconnect();
}

function getTutorialThemeSnapshot(): string {
  if (typeof document === "undefined") return SERVER_TUTORIAL_THEME_SNAPSHOT;

  const root = document.documentElement;
  const mode: ThemeModeKey = root.classList.contains("dark") ? "dark" : "light";
  const theme = defaultTutorialTheme(mode);
  const rootStyles = window.getComputedStyle(root);

  for (const key of Object.keys(TUTORIAL_THEME_VARIABLES) as TutorialThemeColor[]) {
    const variable = TUTORIAL_THEME_VARIABLES[key];
    const value = rootStyles.getPropertyValue(`--pq-site-${variable}-${mode}`).trim();
    if (isThemeHexColor(value)) theme[key] = value;
  }

  return JSON.stringify(theme);
}

function useTutorialTheme(): TutorialTheme {
  const serializedTheme = useSyncExternalStore(
    subscribeTutorialTheme,
    getTutorialThemeSnapshot,
    () => SERVER_TUTORIAL_THEME_SNAPSHOT,
  );
  return useMemo(() => JSON.parse(serializedTheme) as TutorialTheme, [serializedTheme]);
}

/**
 * The role-specific tutorial links.
 * YouTube watch/share/embed links and Vimeo links are converted to safe embeds.
 */
export const ADMIN_TUTORIAL_VIDEO_URL = "https://youtu.be/ItVirFeCvOU";
export const REGULAR_USER_TUTORIAL_VIDEO_URL = "https://youtu.be/90LF30Y7w0I";

function tutorialEmbedUrl(role: AppRole): string | null {
  const raw = (role === "admin"
    ? ADMIN_TUTORIAL_VIDEO_URL
    : REGULAR_USER_TUTORIAL_VIDEO_URL
  ).trim();
  if (!raw) return null;

  try {
    const url = new URL(raw);
    if (url.protocol !== "https:") return null;

    const host = url.hostname.toLowerCase();
    if (host === "youtu.be") {
      const id = url.pathname.split("/").filter(Boolean)[0];
      return id ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}` : null;
    }

    if (["youtube.com", "www.youtube.com", "m.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com"].includes(host)) {
      const segments = url.pathname.split("/").filter(Boolean);
      const id =
        url.searchParams.get("v") ??
        (segments[0] === "embed" || segments[0] === "shorts" || segments[0] === "live"
          ? segments[1]
          : null);
      return id ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}` : null;
    }

    if (["vimeo.com", "www.vimeo.com", "player.vimeo.com"].includes(host)) {
      const segments = url.pathname.split("/").filter(Boolean);
      const id = host === "player.vimeo.com" ? segments[1] : segments[0];
      return id && /^\d+$/.test(id)
        ? `https://player.vimeo.com/video/${id}`
        : null;
    }
  } catch {
    return null;
  }

  return null;
}

function escapeTutorialText(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function VideoPlaceholderDocument({
  role,
  theme,
}: {
  role: AppRole;
  theme: TutorialTheme;
}) {
  const title = role === "admin" ? "Admin tutorial" : "Regular user tutorial";
  const description = "A quick guide to using PSY E4.";
  const cssVariables = [
    `--pq-page:${theme.page}`,
    `--pq-surface:${theme.surface}`,
    `--pq-soft-surface:${theme.softSurface}`,
    `--pq-text:${theme.text}`,
    `--pq-muted:${theme.muted}`,
    `--pq-accent:${theme.accent}`,
    `--pq-accent-text:${theme.accentText}`,
    `--pq-accent-foreground:${theme.accentForeground}`,
    `--pq-border:${theme.border}`,
  ].join(";");

  const srcDoc = `<!doctype html>
    <html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <style>
      :root{color-scheme:${theme.mode};${cssVariables}}
      *{box-sizing:border-box}
      html,body{margin:0;min-height:100%;font-family:Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:var(--pq-text)}
      body{display:grid;min-height:100vh;place-items:center;padding:24px;background:radial-gradient(circle at 10% 0%,color-mix(in srgb,var(--pq-accent) 15%,transparent),transparent 48%),linear-gradient(145deg,var(--pq-soft-surface),var(--pq-page))}
      main{width:min(100%,560px);text-align:center}
      .mark{display:grid;width:58px;height:58px;margin:0 auto 16px;place-items:center;border:1px solid var(--pq-border);border-radius:20px;background:var(--pq-surface);color:var(--pq-accent-foreground);box-shadow:0 8px 24px color-mix(in srgb,var(--pq-accent) 12%,transparent)}
      .mark svg{width:28px;height:28px}
      .eyebrow{margin:0;color:var(--pq-accent-foreground);font-size:11px;font-weight:800;letter-spacing:.16em;text-transform:uppercase}
      h1{margin:8px 0 7px;font-size:clamp(20px,4vw,28px);line-height:1.2}
      p{max-width:420px;margin:0 auto;color:var(--pq-muted);font-size:14px;line-height:1.6}
      .badge{display:inline-flex;margin-top:20px;align-items:center;gap:7px;border:1px solid var(--pq-accent);border-radius:999px;background:var(--pq-accent);padding:7px 12px;color:var(--pq-accent-text);font-size:11px;font-weight:700}
    </style></head><body><main>
      <span class="mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21z"/><path d="M4 5.5v15.5M8 7h8M8 11h7"/></svg></span>
      <p class="eyebrow">Video link coming soon</p><h1>${escapeTutorialText(title)}</h1>
      <p>${escapeTutorialText(description)}</p><span class="badge">PSY E4 · Tutorial placeholder</span>
    </main></body></html>`;

  return <iframe title={`${title} video placeholder`} srcDoc={srcDoc} sandbox="" className="h-full w-full border-0" />;
}

function TutorialVideoFrame({ role }: { role: AppRole }) {
  const theme = useTutorialTheme();
  const src = tutorialEmbedUrl(role);
  const title = role === "admin" ? "Admin tutorial video" : "Regular user tutorial video";

  return (
    <div
      className="pq-tutorial-video-frame mt-4 aspect-video w-full overflow-hidden rounded-2xl border shadow-inner"
      style={{ borderColor: theme.border, backgroundColor: theme.softSurface }}
    >
      {src ? (
        <iframe
          title={title}
          src={src}
          referrerPolicy="strict-origin-when-cross-origin"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          className="h-full w-full border-0"
        />
      ) : (
        <VideoPlaceholderDocument role={role} theme={theme} />
      )}
    </div>
  );
}

function TutorialExperience({
  mode,
  onClose,
  role,
}: {
  mode: TutorialMode;
  onClose: () => void;
  role: AppRole;
}) {
  const isFirstLogin = mode === "first-login";
  const [step, setStep] = useState<TutorialStep>(isFirstLogin ? "invite" : "video");
  const [saving, setSaving] = useState(false);
  const [dontShowAgain, setDontShowAgain] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const portalReady = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const panelRef = useRef<HTMLDivElement | null>(null);
  const initialFocusRef = useRef<HTMLButtonElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const closeStartedRef = useRef(false);
  const [isVisible, setIsVisible] = useState(false);
  // Opened from the profile menu it may sit over a fullscreen reader: render inside it.
  const overlayRoot = useOverlayRoot();
  const titleId = useId();
  const descriptionId = useId();
  const tutorialInfoId = useId();
  const [showTutorialInfo, setShowTutorialInfo] = useState(false);

  useEffect(() => {
    if (!portalReady) return;
    const raf = window.requestAnimationFrame(() => setIsVisible(true));
    return () => window.cancelAnimationFrame(raf);
  }, [portalReady]);

  useEffect(() => () => {
    if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
  }, []);

  useEffect(() => {
    if (!portalReady) return;
    const previousActive = document.activeElement as HTMLElement | null;
    const root = document.documentElement;
    const body = document.body;
    const oldRootOverflow = root.style.overflow;
    const oldBodyOverflow = body.style.overflow;
    root.style.overflow = "hidden";
    body.style.overflow = "hidden";

    return () => {
      root.style.overflow = oldRootOverflow;
      body.style.overflow = oldBodyOverflow;
      if (previousActive && document.contains(previousActive)) previousActive.focus();
    };
  }, [portalReady]);

  useEffect(() => {
    if (!portalReady || !isVisible) return;
    const raf = window.requestAnimationFrame(() => initialFocusRef.current?.focus());
    return () => window.cancelAnimationFrame(raf);
  }, [isVisible, portalReady, step]);

  const finishFirstLogin = useCallback(async () => {
    if (!isFirstLogin || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      const result = await completeTutorialOnboarding();
      if (!result.ok) {
        setSaveError(result.message);
        return;
      }
      setStep("thanks");
    } catch {
      setSaveError("We could not reach the server just now.");
    } finally {
      setSaving(false);
    }
  }, [isFirstLogin, saving]);

  const requestClose = useCallback(() => {
    if (closeStartedRef.current) return;
    closeStartedRef.current = true;
    setIsVisible(false);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    closeTimerRef.current = window.setTimeout(onClose, reducedMotion ? 0 : 320);
  }, [onClose]);

  const onPanelKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      if (!isFirstLogin) {
        event.preventDefault();
        requestClose();
      }
      return;
    }
    if (event.key !== "Tab" || !panelRef.current) return;
    const focusables = panelRef.current.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), iframe, a[href], [tabindex]:not([tabindex="-1"])',
    );
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  if (!portalReady) return null;

  const isProfileModal = !isFirstLogin;
  const title = step === "invite"
    ? "Welcome to PSY E4"
    : step === "video"
      ? role === "admin" ? "Admin Tutorial" : "Regular User Tutorial"
      : "Thanks for Joining Us";
  const subtitle = step === "invite"
    ? "Your psychology study workspace is ready. We’ll help you find your way around."
    : step === "video"
      ? "Follow along at your own pace. Select Done whenever you’re ready to continue."
      : "You’re all set to explore your study workspace.";

  if (!overlayRoot) return null;

  return createPortal(
    <div
      className={`${
        isFirstLogin
          ? "pq-tutorial-gate fixed inset-0 z-[10020] flex items-center justify-center overflow-y-auto bg-[#F3F6F0] px-4 py-6 dark:bg-[#0B170D] sm:px-6"
          : "pq-tutorial-modal fixed inset-0 z-[10030] flex items-end justify-center overflow-y-auto p-3 sm:items-center sm:p-6"
      } transition-opacity duration-300 ease-out motion-reduce:transition-none ${
        isVisible ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
      onKeyDown={onPanelKeyDown}
      aria-hidden={!isVisible}
      inert={!isVisible}
      data-state={isVisible ? "open" : "closed"}
    >
      {isProfileModal && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Close tutorial"
          onClick={requestClose}
          className={`pq-overlay-scrim fixed inset-0 cursor-default bg-[#071808]/65 transition-opacity duration-300 ease-out motion-reduce:transition-none ${
            isVisible ? "opacity-100" : "opacity-0"
          }`}
        />
      )}

      <section
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className={`pq-tutorial-panel relative z-10 flex max-h-[min(94dvh,960px)] w-full flex-col overflow-hidden rounded-[28px] border border-[#c7ddb5] bg-white text-[#0F2E12] shadow-overlay transition-[transform,opacity] duration-300 ease-[var(--pq-ease-out)] motion-reduce:transition-none dark:border-white/12 dark:bg-[#132516] dark:text-[#ECF6E5] ${
          isFirstLogin ? "max-w-2xl" : "max-w-3xl"
        } ${isVisible ? "translate-y-0 scale-100 opacity-100" : "translate-y-5 scale-[0.985] opacity-0"}`}
      >
        <div className="h-1.5 w-full shrink-0 bg-gradient-to-r from-[#245A1F] via-[#59B04E] to-[#A9C78B] dark:from-[#3F7A2E] dark:via-[#65B85A] dark:to-[#9BE086]" />

        <div className="flex items-start gap-3 border-b border-[#EEF3E9] px-5 py-4 dark:border-white/10 sm:px-7 sm:py-5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#d5e4ca] bg-[#F4F7F1] text-[#245A1F] dark:border-white/10 dark:bg-[#1C3421] dark:text-[#9BE086]">
            {step === "thanks" ? (
              <CheckCircle2 className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
            ) : step === "invite" ? (
              <CircleHelp className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
            ) : (
              <BookOpenCheck className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
            )}
          </span>
          <div className="min-w-0 flex-1 pt-0.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#3F7A2E] dark:text-[#9BE086]">
              {isFirstLogin ? "Your first visit" : "PSY E4 help"}
            </p>
            <h2 id={titleId} className="mt-1 text-lg font-bold leading-tight sm:text-xl">
              {title}
            </h2>
            <p id={descriptionId} className="mt-1 text-xs leading-relaxed text-[#606F49] dark:text-[#B7CCA6] sm:text-sm">
              {subtitle}
            </p>
          </div>
          {isProfileModal && (
            <button
              type="button"
              aria-label="Close tutorial"
              onClick={requestClose}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#ddead1] bg-[#F8FAF6] text-[#4b6043] transition-colors hover:bg-[#EEF3E9] hover:text-[#0F2E12] dark:border-white/12 dark:bg-[#1B311F] dark:text-[#DCEBCA] dark:hover:bg-[#25452A] cursor-pointer"
            >
              <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="pq-scroll-y min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
          {step === "invite" && (
            <div className="mx-auto max-w-lg text-center">
              <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-[22px] bg-[#EEF3E9] text-[#245A1F] dark:bg-[#204225] dark:text-[#9BE086]">
                <BookOpenCheck className="h-7 w-7" strokeWidth={1.7} aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-xl font-bold text-[#0F2E12] dark:text-[#F1F8EB] sm:text-2xl">
                Would you like a quick tour?
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#606F49] dark:text-[#B7CCA6]">
                Learn where to find modules, track your reading, review flashcards, and join weekly challenges.
              </p>
              <label className="mx-auto mt-5 inline-flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-semibold text-[#4b6043] transition-colors hover:bg-[#F8FAF6] dark:text-[#DCEBCA] dark:hover:bg-white/5">
                <input
                  type="checkbox"
                  checked={dontShowAgain}
                  onChange={(event) => setDontShowAgain(event.currentTarget.checked)}
                  disabled={saving}
                  className="h-4 w-4 shrink-0 cursor-pointer accent-[#245A1F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F7A2E] dark:accent-[#9BE086]"
                />
                <span>Don’t Show This Again</span>
              </label>
              <div className="mt-5 flex flex-col justify-center gap-2.5 sm:flex-row">
                <button
                  ref={initialFocusRef}
                  type="button"
                  onClick={() => setStep("video")}
                  disabled={saving}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#245A1F] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#3F7A2E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#78A95B] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70 dark:bg-[#3F7A2E] dark:hover:bg-[#4C8B37] cursor-pointer"
                >
                  <span>Yes, show me</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (dontShowAgain) void finishFirstLogin();
                    else requestClose();
                  }}
                  disabled={saving}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[#c7ddb5] bg-white px-5 py-3 text-sm font-semibold text-[#245A1F] transition-colors hover:bg-[#F4F7F1] disabled:cursor-not-allowed disabled:opacity-70 dark:border-white/15 dark:bg-[#172B1A] dark:text-[#DCEBCA] dark:hover:bg-[#203A24] cursor-pointer"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                  {saving ? "Saving…" : "No, thanks"}
                </button>
              </div>
            </div>
          )}

          {step === "video" && (
            <div className="mx-auto max-w-2xl">
              {/* The info panel floats over the video at every size and stays mounted
                  so it can fade in and out; `invisible` keeps it out of tab order when closed. */}
              <div className="relative mb-3 flex flex-col items-end">
                <button
                  type="button"
                  aria-label={showTutorialInfo ? "Hide tutorial information" : "Show tutorial information"}
                  aria-expanded={showTutorialInfo}
                  aria-controls={tutorialInfoId}
                  onClick={() => setShowTutorialInfo((open) => !open)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#ddead1] bg-[#F8FAF6] text-[#3F7A2E] transition-colors hover:bg-[#EEF3E9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F7A2E] dark:border-white/12 dark:bg-[#1B311F] dark:text-[#9BE086] dark:hover:bg-[#25452A] cursor-pointer"
                >
                  <Info className="h-4 w-4" aria-hidden="true" />
                </button>
                <div
                    id={tutorialInfoId}
                    role="region"
                    aria-label="Tutorial information"
                    aria-hidden={!showTutorialInfo}
                    className={`absolute right-0 top-full z-20 mt-2 w-[min(18rem,100%)] origin-top-right rounded-xl border border-[#ddead1] bg-white p-3 text-xs text-[#0F2E12] shadow-overlay transition-[opacity,transform,visibility] duration-200 ease-out motion-reduce:transition-none dark:border-white/12 dark:bg-[#132516] dark:text-[#ECF6E5] ${
                      showTutorialInfo
                        ? "visible translate-y-0 scale-100 opacity-100"
                        : "pointer-events-none invisible -translate-y-1 scale-[0.98] opacity-0"
                    }`}
                  >
                    {role === "admin" && (
                      <>
                        <p className="mb-2 font-bold">Video sections</p>
                        <ul className="space-y-2">
                          <li className="flex justify-between gap-3">
                            <span>Regular Interface</span>
                            <span className="shrink-0 font-semibold">00:00 - 07:26</span>
                          </li>
                          <li className="flex justify-between gap-3">
                            <span>Admin Console</span>
                            <span className="shrink-0 font-semibold">07:27 - 21:11</span>
                          </li>
                        </ul>
                      </>
                    )}
                    <a
                      href={role === "admin" ? ADMIN_TUTORIAL_VIDEO_URL : REGULAR_USER_TUTORIAL_VIDEO_URL}
                      target="_blank"
                      rel="noreferrer"
                      className={`${role === "admin" ? "mt-3 border-t border-[#EEF3E9] pt-3 dark:border-white/10 " : ""}block font-semibold text-[#245A1F] underline underline-offset-2 dark:text-[#9BE086]`}
                    >
                      Open in YouTube for more precise chapters and timestamps
                    </a>
                </div>
              </div>
              <TutorialVideoFrame role={role} />
              <p className="mt-3 text-center text-xs leading-relaxed text-[#606F49] dark:text-[#B7CCA6]">
                Take your time. Select Done whenever you’re ready to continue.
              </p>
            </div>
          )}

          {step === "thanks" && (
            <div className="mx-auto max-w-lg py-2 text-center">
              <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-[22px] bg-[#EEF3E9] text-[#245A1F] dark:bg-[#204225] dark:text-[#9BE086]">
                <CheckCircle2 className="h-8 w-8" strokeWidth={1.8} aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-xl font-bold text-[#0F2E12] dark:text-[#F1F8EB] sm:text-2xl">Thanks for taking a look!</h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#606F49] dark:text-[#B7CCA6]">
                You can revisit the Tutorial any time from the Tutorial option in your profile dropdown.
              </p>
              <button
                ref={initialFocusRef}
                type="button"
                onClick={requestClose}
                className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#245A1F] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#3F7A2E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#78A95B] focus-visible:ring-offset-2 dark:bg-[#3F7A2E] dark:hover:bg-[#4C8B37] cursor-pointer"
              >
                <span>Continue to PSY E4</span>
                <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          )}

          {saveError && (
            <div className="mx-auto mt-4 flex max-w-xl flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-3 text-xs text-amber-950 dark:border-amber-200/20 dark:bg-amber-950/25 dark:text-amber-100">
              <p role="alert" className="min-w-0 flex-1">{saveError} Your tutorial progress could not be saved.</p>
              <button
                type="button"
                onClick={() => setStep("thanks")}
                className="shrink-0 rounded-lg px-2.5 py-1.5 font-semibold underline underline-offset-2 cursor-pointer"
              >
                Continue Anyway
              </button>
            </div>
          )}
        </div>

        {step !== "thanks" && step !== "invite" && (
          <div className="flex shrink-0 justify-end gap-2 border-t border-[#EEF3E9] bg-[#FCFDFB] px-5 py-3 dark:border-white/10 dark:bg-[#102013] sm:px-7">
            {isFirstLogin ? (
              <button
                ref={initialFocusRef}
                type="button"
                onClick={() => void finishFirstLogin()}
                disabled={saving}
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#245A1F] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#3F7A2E] disabled:cursor-not-allowed disabled:opacity-65 dark:bg-[#3F7A2E] dark:hover:bg-[#4C8B37] cursor-pointer"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
                Done
              </button>
            ) : (
              <button
                ref={initialFocusRef}
                type="button"
                onClick={requestClose}
                className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[#245A1F] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#3F7A2E] dark:bg-[#3F7A2E] dark:hover:bg-[#4C8B37] cursor-pointer"
              >
                {step === "video" ? "Done" : "Close"}
              </button>
            )}
          </div>
        )}

      </section>
    </div>,
    overlayRoot,
  );
}

/** Blocks the first app visit until the user chooses or skips the introduction. */
export function TutorialOnboardingGate({
  shouldPrompt,
  userId,
  role,
}: {
  shouldPrompt: boolean;
  userId: string;
  role: AppRole;
}) {
  const [ready, setReady] = useState(false);
  const sessionDismissalKey = tutorialPromptDismissedSessionKey(userId);

  useEffect(() => {
    if (!shouldPrompt) return;
    try {
      if (window.sessionStorage.getItem(sessionDismissalKey) === "1") return;
    } catch {
      // Continue to the prompt when browser storage is unavailable.
    }

    let active = true;
    let gateFallbackTimer: number | null = null;
    let gateRecheckFrame: number | null = null;
    const reveal = () => {
      if (active) setReady(true);
    };
    const onGateFinished = () => {
      if (gateFallbackTimer !== null) window.clearTimeout(gateFallbackTimer);
      reveal();
    };

    const root = document.documentElement;
    if (root.dataset.pqLogoGateFinished === "1") {
      reveal();
      return () => {
        active = false;
      };
    }

    if (root.dataset.pqLogoGate === "1") {
      window.addEventListener(POST_LOGIN_LOGO_GATE_FINISHED_EVENT, onGateFinished, { once: true });
      // Recheck after subscribing in case the gate changed between the first
      // attribute read and listener registration; fail open if its animation stalls.
      gateRecheckFrame = window.requestAnimationFrame(() => {
        if (root.dataset.pqLogoGateFinished === "1" || root.dataset.pqLogoGate !== "1") {
          onGateFinished();
        }
      });
      gateFallbackTimer = window.setTimeout(onGateFinished, 4_000);
      return () => {
        active = false;
        window.removeEventListener(POST_LOGIN_LOGO_GATE_FINISHED_EVENT, onGateFinished);
        if (gateFallbackTimer !== null) window.clearTimeout(gateFallbackTimer);
        if (gateRecheckFrame !== null) window.cancelAnimationFrame(gateRecheckFrame);
      };
    }

    // No logo gate is active (e.g. reduced motion or the invitation was resumed).
    reveal();
    return () => {
      active = false;
    };
  }, [sessionDismissalKey, shouldPrompt]);

  const close = useCallback(() => {
    try {
      window.sessionStorage.setItem(sessionDismissalKey, "1");
    } catch {
      // The gate still closes for this mounted layout if storage is unavailable.
    }
    setReady(false);
  }, [sessionDismissalKey]);
  if (!shouldPrompt || !ready) return null;
  return <TutorialExperience mode="first-login" onClose={close} role={role} />;
}

/** Modal entry point used by the profile dropdown on every later visit. */
export function TutorialAccessModal({
  open,
  onClose,
  role,
}: {
  open: boolean;
  onClose: () => void;
  role: AppRole;
}) {
  if (!open) return null;
  return <TutorialExperience mode="profile" onClose={onClose} role={role} />;
}

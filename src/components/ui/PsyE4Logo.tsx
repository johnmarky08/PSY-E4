"use client";

import React, {
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import {
  type LogoBuildStage,
  OFFICIAL_LOGO_PATHS,
  OFFICIAL_LOGO_VIEWBOX,
} from "./psy-e4-logo-paths";

type LogoSize = "xs" | "sm" | "md" | "lg" | "xl" | "2xl";

const SIZE_MAP: Record<LogoSize, string> = {
  xs: "h-6 w-6",
  sm: "h-8.5 w-8.5 sm:h-9.5 sm:w-9.5",
  md: "h-11 w-11",
  lg: "h-16 w-16",
  xl: "h-22 w-22",
  "2xl": "h-28 w-28 sm:h-32 sm:w-32",
};

function logoThemeTone(color?: string): "deep" | "accent" | "light" | "sage" | "ink" {
  const normalized = color?.toUpperCase();
  if (["#143D17", "#163418", "#1C471E"].includes(normalized ?? "")) return "deep";
  if (["#407737", "#437939", "#58883C", "#5E9545"].includes(normalized ?? "")) return "accent";
  if (["#7FAA4D", "#AAD569"].includes(normalized ?? "")) return "light";
  if (normalized === "#909A72") return "sage";
  return "ink";
}

export const POST_LOGIN_LOGO_GATE_FINISHED_EVENT = "pq:logo-gate-finished";
export const SIGN_OUT_LOGO_START_EVENT = "pq:sign-out-logo-start";
export const SIGN_OUT_LOGO_FINISHED_EVENT = "pq:sign-out-logo-finished";

const POST_LOGIN_SESSION_KEY = "pq_post_login_logo";
const SESSION_ANIMATED_KEY = "pq_login_session_animated";
const POST_LOGIN_COOKIE = "pq_post_login_logo";
const LOGO_ANIMATION_DURATION_MS = 2600;

export function playSignOutLogoTransition(): Promise<void> {
  if (
    typeof window === "undefined" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    let timeoutId = 0;
    const finish = () => {
      window.clearTimeout(timeoutId);
      window.removeEventListener(SIGN_OUT_LOGO_FINISHED_EVENT, finish);
      resolve();
    };

    window.addEventListener(SIGN_OUT_LOGO_FINISHED_EVENT, finish, { once: true });
    timeoutId = window.setTimeout(finish, LOGO_ANIMATION_DURATION_MS + 500);
    window.dispatchEvent(new Event(SIGN_OUT_LOGO_START_EVENT));
  });
}

function readCookieFlag(name: string): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie
    .split(";")
    .some((part) => part.trim().startsWith(`${name}=1`));
}

function clearCookieFlag(name: string) {
  if (typeof document === "undefined") return;
  document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax`;
}

/**
 * Call right when a user initiates or completes login
 * (LoginForm, RegisterForm immediate session, Preview Dashboard entry).
 * Guarantees the logo structural + white-bg build runs on EVERY login.
 */
export function markPostLoginLogoPending() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(POST_LOGIN_SESSION_KEY, "pending");
    window.sessionStorage.removeItem(SESSION_ANIMATED_KEY);
    document.documentElement.removeAttribute("data-pq-logo-gate-finished");
    document.cookie = `${POST_LOGIN_COOKIE}=1; Path=/; Max-Age=120; SameSite=Lax`;
  } catch {
    // ignore storage errors
  }
}

/**
 * Cancel pending post-login flag if credentials fail server validation.
 */
export function clearPostLoginLogoPending() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(POST_LOGIN_SESSION_KEY);
    clearCookieFlag(POST_LOGIN_COOKIE);
  } catch {
    // ignore storage errors
  }
}

/**
 * Call when signing out so the next login always plays the logo animation.
 */
export function markSignedOutForRelogin() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(POST_LOGIN_SESSION_KEY);
    window.sessionStorage.removeItem(SESSION_ANIMATED_KEY);
    document.documentElement.removeAttribute("data-pq-logo-gate-finished");
    clearCookieFlag(POST_LOGIN_COOKIE);
  } catch {
    // ignore storage errors
  }
}

/**
 * Official PSY E4 vector logo mark with its crisp white rounded-square background:
 * Renders `public/psy-e4-logo-source.svg` (`viewBox="0 0 40 40"`, `<rect rx="10" fill="white" />`
 * + all 49 official vector `<path>` elements) so the white background is visible everywhere.
 */
export function PsyE4LogoMark({
  size = "sm",
  className = "",
}: {
  size?: LogoSize;
  tone?: "auto" | "on-dark" | "on-light";
  mode?: "idle" | "reveal" | "loop";
  priority?: boolean;
  className?: string;
}) {
  return (
    <span
      data-pq-logo-mark=""
      className={`relative inline-flex shrink-0 items-center justify-center select-none drop-shadow-[0_2px_6px_rgba(15,46,18,0.16)] transition-transform duration-300 ease-[var(--pq-ease-out)] group-hover:scale-[1.04] ${SIZE_MAP[size]} ${className}`}
    >
      <svg
        viewBox={OFFICIAL_LOGO_VIEWBOX}
        fill="none"
        role="img"
        aria-label="PSY E4 logo"
        className="h-full w-full overflow-visible"
      >
        <rect
          data-pq-logo-bg=""
          width="40"
          height="40"
          rx="10"
          fill="#FFFFFF"
        />
        <rect
          x="0.5"
          y="0.5"
          width="39"
          height="39"
          rx="9.5"
          stroke="rgba(15, 46, 18, 0.12)"
          strokeWidth="1"
        />
        {OFFICIAL_LOGO_PATHS.map((p) => (
          <path
            key={p.index}
            d={p.d}
            data-pq-logo-fill={p.fill ? logoThemeTone(p.fill) : undefined}
            data-pq-logo-stroke={p.stroke ? logoThemeTone(p.stroke) : undefined}
            fill={p.fill}
            stroke={p.stroke}
            strokeWidth={p.strokeWidth}
            strokeLinecap={p.strokeLinecap}
            strokeLinejoin={p.strokeLinejoin}
          />
        ))}
      </svg>
    </span>
  );
}

const STAGE_LAYERS: readonly {
  stage: LogoBuildStage;
  animClass: "pq-svg-wipe-out" | "pq-svg-wipe-up";
  delayMs: number;
  durMs: number;
}[] = [
  { stage: "book", animClass: "pq-svg-wipe-out", delayMs: 110, durMs: 580 },
  { stage: "psi", animClass: "pq-svg-wipe-up", delayMs: 560, durMs: 660 },
  {
    stage: "lower-arrows",
    animClass: "pq-svg-wipe-out",
    delayMs: 1100,
    durMs: 560,
  },
  {
    stage: "upper-arrows",
    animClass: "pq-svg-wipe-out",
    delayMs: 1480,
    durMs: 520,
  },
  { stage: "flame", animClass: "pq-svg-wipe-up", delayMs: 1800, durMs: 480 },
];

const TRACE_OUTLINES: readonly {
  index: number;
  stroke: string;
  strokeWidth: number;
  delayMs: number;
  durMs: number;
}[] = [
  // Stage 1: Open Book Right & Left Covers + Mid Pages
  { index: 3, stroke: "#143D17", strokeWidth: 0.24, delayMs: 20, durMs: 760 },
  { index: 6, stroke: "#163418", strokeWidth: 0.24, delayMs: 20, durMs: 760 },
  { index: 4, stroke: "#407737", strokeWidth: 0.2, delayMs: 100, durMs: 700 },
  { index: 7, stroke: "#437939", strokeWidth: 0.2, delayMs: 100, durMs: 700 },
  // Stage 2: Sculpted Two-Tone Serif Greek Psi (Ψ)
  { index: 0, stroke: "#1C471E", strokeWidth: 0.26, delayMs: 440, durMs: 840 },
  { index: 1, stroke: "#58883C", strokeWidth: 0.22, delayMs: 540, durMs: 780 },
  // Stage 3: Lower-Outer Wide Diagonal Growth Arrows
  { index: 8, stroke: "#407737", strokeWidth: 0.22, delayMs: 1000, durMs: 720 },
  { index: 9, stroke: "#407737", strokeWidth: 0.22, delayMs: 1000, durMs: 720 },
  // Stage 4: Upper-Inner Two-Tone Diagonal Growth Arrows
  { index: 13, stroke: "#5E9545", strokeWidth: 0.22, delayMs: 1380, durMs: 680 },
  { index: 15, stroke: "#5E9545", strokeWidth: 0.22, delayMs: 1380, durMs: 680 },
  // Stage 5: Top Botanical Flame Crown
  { index: 10, stroke: "#7FAA4D", strokeWidth: 0.22, delayMs: 1700, durMs: 620 },
];

/**
 * Builds the official vector logo in five stages; reverse mode deconstructs that
 * same sequence for sign-out.
 */
export function PsyE4StructuralBuild({
  className = "h-32 w-32 sm:h-36 sm:w-36",
  direction = "build",
}: {
  className?: string;
  direction?: "build" | "reverse";
}) {
  return (
    <div
      data-pq-logo-mark=""
      className={`relative inline-flex items-center justify-center select-none ${className}`}
    >
      {/* The official white rounded-square background appears last on build and first on reverse. */}
      <svg
        viewBox={OFFICIAL_LOGO_VIEWBOX}
        fill="none"
        aria-hidden="true"
        className={`absolute inset-0 h-full w-full overflow-visible ${
          direction === "reverse"
            ? "pq-logo-white-bg-disappear"
            : "pq-logo-white-bg-appear"
        }`}
        style={
        direction === "reverse"
          ? ({
            "--part-dur": "520ms",
            "--part-delay": `${LOGO_ANIMATION_DURATION_MS - 40 - 520}ms`,
            } as React.CSSProperties)
          : undefined
        }
      >
        <rect
          data-pq-logo-bg=""
          width="40"
          height="40"
          rx="10"
          fill="#FFFFFF"
        />
        <rect
          x="0.5"
          y="0.5"
          width="39"
          height="39"
          rx="9.5"
          stroke="rgba(15, 46, 18, 0.14)"
          strokeWidth="0.9"
        />
      </svg>

      {/* Stages 1-5: Progressive structural vector fill layers */}
      {STAGE_LAYERS.map((layer) => {
        const paths = OFFICIAL_LOGO_PATHS.filter(
          (p) => p.stage === layer.stage,
        );
        const reverseDelay =
          LOGO_ANIMATION_DURATION_MS - layer.delayMs - layer.durMs;
        const animationClass =
          direction === "reverse"
            ? layer.animClass === "pq-svg-wipe-out"
              ? "pq-svg-wipe-out-reverse"
              : "pq-svg-wipe-up-reverse"
            : layer.animClass;

        return (
          <svg
            key={layer.stage}
            viewBox={OFFICIAL_LOGO_VIEWBOX}
            fill="none"
            aria-hidden="true"
            className={`absolute inset-0 h-full w-full ${animationClass}`}
            style={
              {
                "--part-dur": `${layer.durMs}ms`,
                "--part-delay": `${direction === "reverse" ? reverseDelay : layer.delayMs}ms`,
              } as React.CSSProperties
            }
          >
            {paths.map((p) => (
              <path
                key={p.index}
                d={p.d}
                data-pq-logo-fill={p.fill ? logoThemeTone(p.fill) : undefined}
                data-pq-logo-stroke={p.stroke ? logoThemeTone(p.stroke) : undefined}
                fill={p.fill}
                stroke={p.stroke}
                strokeWidth={p.strokeWidth}
                strokeLinecap={p.strokeLinecap}
                strokeLinejoin={p.strokeLinejoin}
              />
            ))}
          </svg>
        );
      })}

      {/* Final exact `[00]..[48]` SVG painter's order lock-in */}
      <svg
        viewBox={OFFICIAL_LOGO_VIEWBOX}
        fill="none"
        aria-hidden="true"
        className={`absolute inset-0 h-full w-full ${
          direction === "reverse" ? "pq-svg-lock-out" : "pq-svg-lock-in"
        }`}
      >
        {OFFICIAL_LOGO_PATHS.map((p) => (
          <path
            key={p.index}
            d={p.d}
            data-pq-logo-fill={p.fill ? logoThemeTone(p.fill) : undefined}
            data-pq-logo-stroke={p.stroke ? logoThemeTone(p.stroke) : undefined}
            fill={p.fill}
            stroke={p.stroke}
            strokeWidth={p.strokeWidth}
            strokeLinecap={p.strokeLinecap}
            strokeLinejoin={p.strokeLinejoin}
          />
        ))}
      </svg>

      {/* Progressive Bezier pen-stroke outlines tracing each structural stage ahead of fill */}
      {direction === "build" && (
        <svg
          viewBox={OFFICIAL_LOGO_VIEWBOX}
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
        >
          {TRACE_OUTLINES.map((trace) => {
            const pathDef = OFFICIAL_LOGO_PATHS[trace.index];
            if (!pathDef) return null;
            return (
              <path
                key={`trace-${trace.index}`}
                pathLength={1}
                d={pathDef.d}
                fill="none"
                data-pq-logo-stroke={logoThemeTone(trace.stroke)}
                stroke={trace.stroke}
                strokeWidth={trace.strokeWidth}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="pq-struct-trace"
                style={
                  {
                    "--trace-dur": `${trace.durMs}ms`,
                    "--trace-delay": `${trace.delayMs}ms`,
                  } as React.CSSProperties
                }
              />
            );
          })}
        </svg>
      )}
    </div>
  );
}

const AUTH_ROUTE_RE =
  /^\/(login|signup|forgot-password|reset-password)(\/|$)/;

/**
 * Post-Login Structural + White-BG Logo Gate:
 * Mounted at RootLayout outside Suspense so the logo builds FIRST on a 100% opaque
 * stage before any web landing or skeleton renders underneath.
 * Re-evaluates on pathname transitions so signing out (/login) and logging back in
 * ALWAYS plays the full logo animation again before revealing the landing page.
 */
function PostLoginLogoGateInner() {
  const pathname = usePathname() || "/";
  const isAuthRoute = AUTH_ROUTE_RE.test(pathname);

  const [phase, setPhase] = useState<
    "hidden" | "building" | "complete" | "exiting" | "signing-out"
  >("hidden");
  const [runId, setRunId] = useState(0);
  const wasOnAuthRouteRef = useRef<boolean>(false);
  const activeTimersRef = useRef<number[]>([]);

  const clearGateTimers = useCallback(() => {
    for (const id of activeTimersRef.current) {
      window.clearTimeout(id);
    }
    activeTimersRef.current = [];
  }, []);

  const releaseAppShell = useCallback(() => {
    if (typeof document !== "undefined") {
      document.documentElement.removeAttribute("data-pq-logo-gate");
    }
  }, []);

  const consumeStorageFlags = useCallback(() => {
    try {
      window.sessionStorage.removeItem(POST_LOGIN_SESSION_KEY);
      window.sessionStorage.setItem(SESSION_ANIMATED_KEY, "1");
      clearCookieFlag(POST_LOGIN_COOKIE);
    } catch {
      // ignore storage errors
    }
  }, []);

  const signalGateFinished = useCallback(() => {
    document.documentElement.dataset.pqLogoGateFinished = "1";
    window.dispatchEvent(new Event(POST_LOGIN_LOGO_GATE_FINISHED_EVENT));
  }, []);

  const finishAndDismiss = useCallback(() => {
    clearGateTimers();
    consumeStorageFlags();
    wasOnAuthRouteRef.current = false;
    releaseAppShell();
    setPhase("exiting");
    const hideId = window.setTimeout(() => {
      setPhase("hidden");
      signalGateFinished();
    }, 340);
    activeTimersRef.current.push(hideId);
  }, [clearGateTimers, consumeStorageFlags, releaseAppShell, signalGateFinished]);

  useEffect(() => {
    const startReverseLogo = () => {
      if (isAuthRoute) {
        window.dispatchEvent(new Event(SIGN_OUT_LOGO_FINISHED_EVENT));
        return;
      }

      clearGateTimers();
      document.documentElement.removeAttribute("data-pq-logo-gate-finished");
      setRunId((n) => n + 1);
      setPhase("signing-out");
      const finishId = window.setTimeout(() => {
        activeTimersRef.current = [];
        window.dispatchEvent(new Event(SIGN_OUT_LOGO_FINISHED_EVENT));
      }, LOGO_ANIMATION_DURATION_MS);
      activeTimersRef.current = [finishId];
    };

    window.addEventListener(SIGN_OUT_LOGO_START_EVENT, startReverseLogo);
    return () => window.removeEventListener(SIGN_OUT_LOGO_START_EVENT, startReverseLogo);
  }, [clearGateTimers, isAuthRoute]);

  useLayoutEffect(() => {
    if (typeof window === "undefined") return;

    // Whenever the user is on an auth route (/login, /signup, etc.),
    // clear the session-animated flag so the very next login ALWAYS replays the gate.
    if (isAuthRoute) {
      clearGateTimers();
      wasOnAuthRouteRef.current = true;
      document.documentElement.removeAttribute("data-pq-logo-gate-finished");
      releaseAppShell();
      try {
        window.sessionStorage.removeItem(SESSION_ANIMATED_KEY);
      } catch {
        // ignore storage errors
      }
      const resetId = window.setTimeout(() => setPhase("hidden"), 0);
      activeTimersRef.current = [resetId];
      return;
    }

    // Check whether this landing onto an app/admin route should run the logo gate FIRST
    let shouldAnimate = false;
    try {
      const pendingSession =
        window.sessionStorage.getItem(POST_LOGIN_SESSION_KEY) === "pending" ||
        window.sessionStorage.getItem(POST_LOGIN_SESSION_KEY) === "1";
      const pendingCookie = readCookieFlag(POST_LOGIN_COOKIE);
      const freshLoginSession =
        !window.sessionStorage.getItem(SESSION_ANIMATED_KEY);

      shouldAnimate =
        wasOnAuthRouteRef.current ||
        pendingSession ||
        pendingCookie ||
        freshLoginSession;
    } catch {
      shouldAnimate = wasOnAuthRouteRef.current;
    }

    if (!shouldAnimate) {
      releaseAppShell();
      return;
    }

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    if (reduceMotion) {
      wasOnAuthRouteRef.current = false;
      consumeStorageFlags();
      releaseAppShell();
      signalGateFinished();
      const hideImmediateId = window.setTimeout(() => setPhase("hidden"), 0);
      activeTimersRef.current = [hideImmediateId];
      return;
    }

    // Hide underlying web landing BEFORE browser paint so the logo animation appears FIRST
    document.documentElement.removeAttribute("data-pq-logo-gate-finished");
    document.documentElement.dataset.pqLogoGate = "1";
    clearGateTimers();

    const startId = window.setTimeout(() => {
      setRunId((n) => n + 1);
      setPhase("building");
    }, 0);

    const completeId = window.setTimeout(() => {
      consumeStorageFlags();
      wasOnAuthRouteRef.current = false;
      setPhase("complete");
    }, 2480);

    const exitId = window.setTimeout(() => {
      consumeStorageFlags();
      wasOnAuthRouteRef.current = false;
      // Reveal the hydrated web landing underneath right as the opaque logo stage fades out
      releaseAppShell();
      setPhase("exiting");
    }, 2880);

    const hideId = window.setTimeout(() => {
      releaseAppShell();
      setPhase("hidden");
      signalGateFinished();
    }, 3240);

    activeTimersRef.current = [startId, completeId, exitId, hideId];

    return () => {
      clearGateTimers();
    };
  }, [
    clearGateTimers,
    consumeStorageFlags,
    isAuthRoute,
    pathname,
    releaseAppShell,
    signalGateFinished,
  ]);

  useEffect(() => {
    return () => {
      clearGateTimers();
      releaseAppShell();
    };
  }, [clearGateTimers, releaseAppShell]);

  if (phase === "hidden" || isAuthRoute) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={phase === "signing-out" ? "Signing out of PSY E4" : "Signing in to PSY E4"}
      className={`pq-login-gate-backdrop fixed inset-0 z-[9999] flex flex-col items-center justify-center px-6 text-center transition-opacity duration-350 ease-[var(--pq-ease-out)] ${
        phase === "exiting" ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      {/* Fresh keys restart both the login build and reversed sign-out sequence. */}
      <div key={runId} className="flex flex-col items-center">
        <PsyE4StructuralBuild
          direction={phase === "signing-out" ? "reverse" : "build"}
        />

        <div className="mt-5 space-y-1">
          <p className="text-base font-bold tracking-[0.14em] text-[#0F2E12] dark:text-[#ECF5E6] uppercase sm:text-lg">
            PSY E4
          </p>
          <p className="text-xs font-medium text-[#4b6043] dark:text-[#B5C99A] transition-opacity duration-300">
            {phase === "signing-out"
              ? "Signing out of your academic workspace"
              : phase === "complete"
                ? "Study workspace ready"
                : "Preparing your academic workspace"}
          </p>
        </div>

        {/* Subtle botanical structural progress indicator */}
        <div
          aria-hidden="true"
          className="mt-4 h-1 w-40 overflow-hidden rounded-full bg-[#ddead1] dark:bg-white/12"
        >
          <div
            className={`h-full rounded-full bg-[#245A1F] dark:bg-[#8BD97C] ${
              phase === "signing-out"
                ? "pq-logo-signout-progress"
                : "transition-all duration-[2450ms] ease-[var(--pq-ease-out)]"
            }`}
            style={{
              width:
                phase === "signing-out" || phase === "complete" || phase === "exiting"
                  ? "100%"
                  : "88%",
            }}
          />
        </div>
      </div>

      {phase !== "signing-out" && (
        <button
          type="button"
          onClick={finishAndDismiss}
          className="mt-6 min-h-9 rounded-full border border-[#c7ddb5] bg-white px-4 py-1.5 text-xs font-semibold text-[#245A1F] shadow-2xs transition-colors hover:border-[#9CC481] hover:bg-[#F4F8F0] dark:border-white/15 dark:bg-[#152818] dark:text-[#DCEBCA] dark:hover:bg-[#1D3521] outline-none cursor-pointer"
        >
          Continue to Workspace
        </button>
      )}
    </div>
  );
}

export function PostLoginLogoGate() {
  return (
    <Suspense fallback={null}>
      <PostLoginLogoGateInner />
    </Suspense>
  );
}

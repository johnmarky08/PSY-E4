"use client";

import React, {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Check, Loader2 } from "lucide-react";

type FeedbackState = {
  /** Optimistic pathname for immediate active-tab highlight (even on cached routes). */
  optimisticPath: string | null;
  /** Non-null ONLY when navigating to an unrendered route that actually needs to render. */
  pendingPath: string | null;
  /** Cached route whose page-level fallback may replay while this navigation resolves. */
  pendingRouteKey: string | null;
  workingLabel: string | null;
  doneLabel: string | null;
  active: boolean;
};

let currentState: FeedbackState = {
  optimisticPath: null,
  pendingPath: null,
  pendingRouteKey: null,
  workingLabel: null,
  doneLabel: null,
  active: false,
};

/**
 * Tracks every route (`pathname + search`) that has already been rendered in this session.
 * Cached routes normally skip fallbacks, but a real route navigation may replay that page's
 * own skeleton while it resolves. Navigation bars remain limited to genuinely unrendered routes.
 */
const renderedRoutes = new Set<string>();
const renderedRouteListeners = new Set<() => void>();
let renderedRouteRevision = 0;

function notifyRenderedRoutesChanged() {
  renderedRouteRevision += 1;
  renderedRouteListeners.forEach((listener) => listener());
}

function normalizeRouteKey(pathname: string, search = ""): string {
  const cleanSearch = search.startsWith("?") ? search.slice(1) : search;
  return cleanSearch ? `${pathname}?${cleanSearch}` : pathname;
}

export function isRouteAlreadyRendered(pathname: string, search = ""): boolean {
  return renderedRoutes.has(normalizeRouteKey(pathname, search));
}

function markRouteRendered(pathname: string, search = "") {
  const sizeBefore = renderedRoutes.size;
  const routeKey = normalizeRouteKey(pathname, search);
  renderedRoutes.add(routeKey);
  if (!search) renderedRoutes.add(pathname);
  if (renderedRoutes.size !== sizeBefore) notifyRenderedRoutesChanged();
}

function hasRouteSkeleton(routeKey: string) {
  if (typeof document === "undefined") return false;
  return Array.from(document.querySelectorAll<HTMLElement>("[data-pq-route-skeleton]")).some(
    (element) => element.dataset.pqRouteSkeleton === routeKey,
  );
}

/**
 * Clear the client-side rendered-route set after content mutations so returning to a
 * route can show its loading feedback again. Server data freshness is handled by the
 * mutation flow's `revalidatePath()` and/or `router.refresh()` calls.
 */
export function invalidateRenderedRoutes() {
  if (renderedRoutes.size === 0) return;
  renderedRoutes.clear();
  notifyRenderedRoutesChanged();
}

function subscribeRenderedRoutes(listener: () => void) {
  renderedRouteListeners.add(listener);
  return () => renderedRouteListeners.delete(listener);
}

function getRenderedRouteRevision() {
  return renderedRouteRevision;
}

const SERVER_RENDERED_ROUTE_REVISION = 0;

const listeners = new Set<() => void>();
let workingDelayTimer: ReturnType<typeof setTimeout> | null = null;
let workingClearTimer: ReturnType<typeof setTimeout> | null = null;
let doneClearTimer: ReturnType<typeof setTimeout> | null = null;
let navLoadingDelayTimer: ReturnType<typeof setTimeout> | null = null;
let safetyNavTimer: ReturnType<typeof setTimeout> | null = null;

function emit() {
  listeners.forEach((fn) => fn());
}

function subscribeFeedback(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function getFeedbackSnapshot(): FeedbackState {
  return currentState;
}

const SERVER_SNAPSHOT: FeedbackState = {
  optimisticPath: null,
  pendingPath: null,
  pendingRouteKey: null,
  workingLabel: null,
  doneLabel: null,
  active: false,
};

function getServerFeedbackSnapshot(): FeedbackState {
  return SERVER_SNAPSHOT;
}

function clearDomLoadingMarks() {
  if (typeof document === "undefined") return;
  document
    .querySelectorAll<HTMLElement>('[data-pq-loading="true"]')
    .forEach((el) => {
      delete el.dataset.pqLoading;
    });
}

let pendingRouteClearTimer: ReturnType<typeof setTimeout> | null = null;

function clearPendingRouteSkeleton(routeKey: string) {
  if (pendingRouteClearTimer) clearTimeout(pendingRouteClearTimer);
  pendingRouteClearTimer = null;
  if (currentState.pendingRouteKey !== routeKey) return;

  currentState = {
    ...currentState,
    pendingRouteKey: null,
  };
  emit();
}

function deferPendingRouteSkeletonClear(routeKey: string) {
  if (pendingRouteClearTimer) clearTimeout(pendingRouteClearTimer);
  pendingRouteClearTimer = setTimeout(() => {
    pendingRouteClearTimer = null;
    if (currentState.pendingRouteKey !== routeKey) return;

    const currentRouteKey = normalizeRouteKey(
      window.location.pathname,
      window.location.search,
    );
    if (currentRouteKey !== routeKey || !hasRouteSkeleton(routeKey)) {
      clearPendingRouteSkeleton(routeKey);
    }
  }, 160);
}

/**
 * Trigger a working/loading indicator ONLY for genuine async operations (uploads,
 * conversions, server actions). Short/instant operations (< 150ms) auto-cancel
 * before showing a spinner.
 */
export function notifyWorking(label = "Working...", durationMs = 0) {
  if (typeof window === "undefined") return;
  if (workingDelayTimer) clearTimeout(workingDelayTimer);
  if (workingClearTimer) clearTimeout(workingClearTimer);
  if (doneClearTimer) clearTimeout(doneClearTimer);

  // If durationMs > 0 and very brief, only show if still active after 140ms
  workingDelayTimer = setTimeout(() => {
    currentState = {
      ...currentState,
      workingLabel: label,
      doneLabel: null,
      active: true,
    };
    emit();

    if (durationMs > 0) {
      workingClearTimer = setTimeout(() => {
        currentState = {
          ...currentState,
          workingLabel: null,
          doneLabel: null,
          active: Boolean(currentState.pendingPath),
        };
        emit();
      }, durationMs);
    }
  }, 130);
}

export function clearWorking(doneMessage?: string) {
  if (typeof window === "undefined") return;
  if (workingDelayTimer) {
    clearTimeout(workingDelayTimer);
    workingDelayTimer = null;
  }
  if (workingClearTimer) clearTimeout(workingClearTimer);
  if (doneClearTimer) clearTimeout(doneClearTimer);

  currentState = {
    ...currentState,
    workingLabel: null,
    doneLabel: doneMessage ?? null,
    active: Boolean(currentState.pendingPath),
  };
  emit();

  if (doneMessage) {
    doneClearTimer = setTimeout(() => {
      currentState = {
        ...currentState,
        doneLabel: null,
      };
      emit();
    }, 850);
  }
}

export function setPendingNavigation(
  targetPath: string | null,
  options?: {
    alreadyRendered?: boolean;
    routeKey?: string;
    anchor?: HTMLElement | null;
  },
) {
  if (typeof window === "undefined") return;
  if (safetyNavTimer) clearTimeout(safetyNavTimer);
  if (pendingRouteClearTimer) clearTimeout(pendingRouteClearTimer);
  pendingRouteClearTimer = null;
  if (navLoadingDelayTimer) {
    clearTimeout(navLoadingDelayTimer);
    navLoadingDelayTimer = null;
  }

  if (!targetPath) {
    clearDomLoadingMarks();
    currentState = {
      ...currentState,
      optimisticPath: null,
      pendingPath: null,
      pendingRouteKey: null,
      active: Boolean(currentState.workingLabel),
    };
    emit();
    return;
  }

  const alreadyRendered =
    options?.alreadyRendered ?? isRouteAlreadyRendered(targetPath);
  const routeKey =
    options?.routeKey ?? normalizeRouteKey(targetPath, window.location.search);

  // Always update optimisticPath immediately so active nav highlights glide right away.
  // Cached revisits may show their own page-level Suspense skeleton, without a global overlay.
  currentState = {
    ...currentState,
    optimisticPath: targetPath,
    pendingPath: null,
    pendingRouteKey: alreadyRendered ? routeKey : null,
    doneLabel: null,
  };
  emit();

  // Cached routes do not get a global loading bar or spinner. The route gate can replay
  // that page's own skeleton if navigation temporarily suspends while it resolves.
  if (alreadyRendered) {
    safetyNavTimer = setTimeout(() => {
      const currentRouteKey = normalizeRouteKey(
        window.location.pathname,
        window.location.search,
      );
      currentState = {
        ...currentState,
        optimisticPath: null,
        pendingRouteKey:
          currentRouteKey === routeKey && hasRouteSkeleton(routeKey)
            ? currentState.pendingRouteKey
            : currentState.pendingRouteKey === routeKey
              ? null
              : currentState.pendingRouteKey,
      };
      emit();
    }, 1500);
    return;
  }

  // Unrendered page: wait 140ms before showing loading UI so prefetched/cached pages
  // that resolve immediately also skip loading animations and just play reveal!
  const anchorEl = options?.anchor ?? null;
  const isInsideMainNav = Boolean(
    anchorEl?.closest("[data-pq-header], .pq-mobile-bottom-nav"),
  );
  navLoadingDelayTimer = setTimeout(() => {
    if (anchorEl && anchorEl.isConnected && !isInsideMainNav) {
      clearDomLoadingMarks();
      anchorEl.dataset.pqLoading = "true";
    }
    currentState = {
      ...currentState,
      optimisticPath: targetPath,
      pendingPath: targetPath,
      workingLabel: currentState.workingLabel ?? "Loading page...",
      doneLabel: null,
      active: true,
    };
    emit();
  }, 140);

  safetyNavTimer = setTimeout(() => {
    clearDomLoadingMarks();
    currentState = {
      ...currentState,
      optimisticPath: null,
      pendingPath: null,
      workingLabel: null,
      active: false,
    };
    emit();
  }, 6000);
}

/**
 * Hook returning:
 * - `effectivePathname`: updates immediately on click so active nav highlights move right away.
 * - `pendingPath`: non-null ONLY when an unrendered target page is actively loading/rendering.
 */
export function useOptimisticPathname(committedPathname: string): {
  effectivePathname: string;
  pendingPath: string | null;
  pendingRouteKey: string | null;
} {
  const snap = useSyncExternalStore(
    subscribeFeedback,
    getFeedbackSnapshot,
    getServerFeedbackSnapshot,
  );
  return {
    effectivePathname: snap.optimisticPath ?? committedPathname,
    pendingPath: snap.pendingPath,
    pendingRouteKey: snap.pendingRouteKey,
  };
}

function RouteChangeListener() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchStr = searchParams?.toString() ?? "";
  const routeKey = normalizeRouteKey(pathname, searchStr);
  const prevKeyRef = useRef<string>(routeKey);

  useEffect(() => {
    const routeWasAlreadyRendered = isRouteAlreadyRendered(pathname, searchStr);
    // A route is not considered rendered while its route-level skeleton is visible.
    const routeSkeletonVisible = hasRouteSkeleton(routeKey);
    if (!routeSkeletonVisible) markRouteRendered(pathname, searchStr);

    if (prevKeyRef.current !== routeKey) {
      prevKeyRef.current = routeKey;
      clearDomLoadingMarks();
      if (navLoadingDelayTimer) {
        clearTimeout(navLoadingDelayTimer);
        navLoadingDelayTimer = null;
      }
      if (safetyNavTimer) clearTimeout(safetyNavTimer);
      if (pendingRouteClearTimer) clearTimeout(pendingRouteClearTimer);
      pendingRouteClearTimer = null;
      if (workingDelayTimer) {
        clearTimeout(workingDelayTimer);
        workingDelayTimer = null;
      }
      if (workingClearTimer) clearTimeout(workingClearTimer);

      // Link clicks set this before the route commits. Browser back/forward and
      // programmatic navigations are covered here when their destination was cached.
      const replayPageSkeleton =
        currentState.pendingRouteKey === routeKey ||
        routeWasAlreadyRendered ||
        routeSkeletonVisible;
      currentState = {
        ...currentState,
        optimisticPath: null,
        pendingPath: null,
        pendingRouteKey: replayPageSkeleton ? routeKey : null,
        workingLabel: null,
        doneLabel: null,
        active: false,
      };
      emit();

      // Let a cached route's Suspense fallback mount after the store update. If it
      // does not suspend, drop the replay key instead of leaving stale navigation state.
      if (replayPageSkeleton) deferPendingRouteSkeletonClear(routeKey);
    }
  }, [pathname, routeKey, searchStr]);

  return null;
}

function RouteSkeletonGateContent({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();
  const search = searchParams?.toString() ?? "";

  useSyncExternalStore(
    subscribeRenderedRoutes,
    getRenderedRouteRevision,
    () => SERVER_RENDERED_ROUTE_REVISION,
  );
  const feedback = useSyncExternalStore(
    subscribeFeedback,
    getFeedbackSnapshot,
    getServerFeedbackSnapshot,
  );

  const routeKey = normalizeRouteKey(pathname, search);
  const shouldShowSkeleton =
    !isRouteAlreadyRendered(pathname, search) ||
    feedback.pendingRouteKey === routeKey;

  useEffect(() => {
    if (!shouldShowSkeleton) return;

    return () => {
      queueMicrotask(() => {
        if (typeof window === "undefined") return;
        const currentKey = normalizeRouteKey(window.location.pathname, window.location.search);
        if (currentKey === routeKey && !hasRouteSkeleton(routeKey)) {
          markRouteRendered(pathname, search);
          clearPendingRouteSkeleton(routeKey);
        }
      });
    };
  }, [pathname, routeKey, search, shouldShowSkeleton]);

  if (!shouldShowSkeleton) return null;
  return (
    <div data-pq-route-skeleton={routeKey} style={{ display: "contents" }}>
      {children}
    </div>
  );
}

/**
 * Suppresses stale fallback UI for routes already displayed. During a real revisit, the
 * target route's own Suspense fallback is allowed to replay instead of leaving a blank page.
 */
export function RouteSkeletonGate({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={children}>
      <RouteSkeletonGateContent>{children}</RouteSkeletonGateContent>
    </Suspense>
  );
}

export function GlobalNavigationFeedback() {
  const snap = useSyncExternalStore(
    subscribeFeedback,
    getFeedbackSnapshot,
    getServerFeedbackSnapshot,
  );
  const [barVisible, setBarVisible] = useState(false);
  const [barProgress, setBarProgress] = useState(0);

  const handleGlobalClick = useCallback((event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    const target = event.target as HTMLElement | null;
    if (!target) return;

    // 1. Subtle tactile click ring on interactive buttons/tabs/options — NEVER inside main nav
    const interactiveEl = target.closest<HTMLElement>(
      'a[href], button:not(:disabled), [role="tab"], [role="option"], [role="menuitem"], [role="radio"], [role="checkbox"], summary',
    );
    if (interactiveEl) {
      interactiveEl.dataset.pqClicked = "true";
      window.setTimeout(() => {
        if (interactiveEl.isConnected) {
          delete interactiveEl.dataset.pqClicked;
        }
      }, 320);
    }

    // 2. Internal `<a href="...">` / Next.js `<Link>` click
    const anchor = target.closest<HTMLAnchorElement>("a[href]");
    if (!anchor) return;
    if (anchor.target && anchor.target !== "_self") return;
    if (anchor.hasAttribute("download")) return;

    const rawHref = anchor.getAttribute("href") ?? "";
    if (
      !rawHref ||
      rawHref.startsWith("mailto:") ||
      rawHref.startsWith("tel:") ||
      rawHref.startsWith("javascript:") ||
      rawHref.startsWith("#")
    ) {
      return;
    }

    try {
      const nextUrl = new URL(rawHref, window.location.href);
      if (nextUrl.origin !== window.location.origin) return;

      const currentKey = normalizeRouteKey(
        window.location.pathname,
        window.location.search,
      );
      const nextKey = normalizeRouteKey(nextUrl.pathname, nextUrl.search);

      if (nextKey === currentKey) {
        return;
      }

      const alreadyRendered = renderedRoutes.has(nextKey);
      setPendingNavigation(nextUrl.pathname, {
        alreadyRendered,
        routeKey: nextKey,
        anchor,
      });
    } catch {
      // ignore malformed href
    }
  }, []);

  useEffect(() => {
    document.addEventListener("click", handleGlobalClick, true);
    return () => document.removeEventListener("click", handleGlobalClick, true);
  }, [handleGlobalClick]);

  // Top progress bar lifecycle — only runs when `snap.active` is true (genuine render/async work)
  useEffect(() => {
    if (snap.active) {
      const t0 = window.setTimeout(() => {
        setBarVisible(true);
        setBarProgress(28);
      }, 0);
      const t1 = window.setTimeout(() => setBarProgress(66), 140);
      const t2 = window.setTimeout(() => setBarProgress(85), 420);
      return () => {
        window.clearTimeout(t0);
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }

    if (barVisible) {
      const tDone = window.setTimeout(() => setBarProgress(100), 0);
      const tHide = window.setTimeout(() => {
        setBarVisible(false);
        setBarProgress(0);
      }, 220);
      return () => {
        window.clearTimeout(tDone);
        window.clearTimeout(tHide);
      };
    }
  }, [snap.active, barVisible]);

  const pillText = snap.workingLabel ?? snap.doneLabel;

  return (
    <>
      <Suspense fallback={null}>
        <RouteChangeListener />
      </Suspense>

      {/* Global Top Progress Bar — ONLY shown when an unrendered page or async action is genuinely loading */}
      {barVisible && (
        <div
          aria-hidden="true"
          className="pq-loading-progress-track pointer-events-none fixed inset-x-0 top-0 z-[115] h-[3px] overflow-hidden bg-[#245A1F]/15"
        >
          <div
            className="pq-loading-progress-bar h-full bg-gradient-to-r from-[#3F7A2E] via-[#7AD36B] to-[#B4F0A7] shadow-[0_0_10px_rgba(122,211,107,0.75)] transition-[width] duration-200 ease-out"
            style={{ width: `${barProgress}%` }}
          />
        </div>
      )}

      {/* Compact Non-Blocking Working Status Pill — ONLY shown during real loading/conversion */}
      {pillText && (
        <div
          role="status"
          aria-live="polite"
          className="pq-loading-status pq-micro-chip pointer-events-none fixed bottom-20 right-3.5 z-[110] inline-flex items-center gap-1.5 rounded-full border border-[#245A1F]/25 bg-[#0F2E12]/95 px-3 py-1.5 text-[11.5px] font-semibold text-white shadow-lg backdrop-blur-md md:bottom-5 md:right-5 dark:border-[#8BD97C]/30 dark:bg-[#17361B]/95"
        >
          {snap.workingLabel ? (
            <Loader2
              className="h-3.5 w-3.5 shrink-0 animate-spin text-[#9BE086]"
              strokeWidth={2.2}
              aria-hidden="true"
            />
          ) : (
            <Check
              className="h-3.5 w-3.5 shrink-0 text-[#9BE086]"
              strokeWidth={2.4}
              aria-hidden="true"
            />
          )}
          <span>{pillText}</span>
        </div>
      )}
    </>
  );
}

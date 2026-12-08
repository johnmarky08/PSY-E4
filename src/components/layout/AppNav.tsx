"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  GalleryVerticalEnd,
  Layers,
  LayoutGrid,
  Loader2,
  Moon,
  Search,
  Sun,
  Timer,
  Trophy,
} from "lucide-react";
import { useOptimisticPathname } from "@/components/ui/NavigationFeedback";
import { PsyE4LogoMark } from "@/components/ui/PsyE4Logo";
import { STUDENT_NAV_TABS } from "@/lib/nav-data";
import type { Profile } from "@/types/db";
import { useTheme } from "./ThemeProvider";
import { UserMenu } from "./UserMenu";

function MobileTabIcon({
  name,
  active,
  loading,
}: {
  name: string;
  active?: boolean;
  loading?: boolean;
}) {
  if (loading) {
    return (
      <Loader2
        className={`h-[18px] w-[18px] animate-spin ${
          active ? "pq-nav-active-icon pq-nav-active-accent-icon text-[#163F18]" : "text-[#9BE086]"
        }`}
        strokeWidth={2.1}
        aria-hidden="true"
      />
    );
  }
  const iconProps = {
    className: `h-[18px] w-[18px] shrink-0 ${
      active ? "pq-nav-active-icon pq-nav-active-accent-icon text-[#163F18]" : ""
    }`,
    strokeWidth: active ? 2.15 : 1.9,
    "aria-hidden": true as const,
  };
  switch (name) {
    case "Dashboard":
      return <LayoutGrid {...iconProps} />;
    case "Study":
      return <BookOpen {...iconProps} />;
    case "Practice":
      return <Layers {...iconProps} />;
    case "Challenges":
      return <Timer {...iconProps} />;
    default:
      return <Trophy {...iconProps} />;
  }
}

function MainNavThemeToggle() {
  const { dark, isChangingTheme, toggleDark } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleDark}
      disabled={isChangingTheme}
      aria-busy={isChangingTheme}
      aria-pressed={dark}
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center gap-1.5 rounded-xl text-center text-xs font-semibold transition-all duration-200 active:scale-95 outline-none focus:outline-none focus-visible:outline-none sm:h-10 sm:w-10 lg:w-auto lg:px-3 cursor-pointer disabled:cursor-not-allowed disabled:opacity-70 ${
        dark
          ? "pq-nav-active-pill pq-nav-active-text bg-[#DCEBCA] text-[#0F2E12] hover:bg-[#D0E5BA]"
          : "text-[#DCEBCA] hover:bg-white/10 hover:text-white"
      }`}
    >
      {isChangingTheme ? (
        <Loader2
          className={`h-[18px] w-[18px] shrink-0 animate-spin ${
            dark
              ? "pq-nav-active-icon pq-nav-active-accent-icon text-[#163F18]"
              : "text-[#CFE1B9]"
          }`}
          strokeWidth={2}
          aria-hidden="true"
        />
      ) : dark ? (
        <Sun
          className="pq-nav-active-icon pq-nav-active-accent-icon h-[18px] w-[18px] shrink-0 text-[#163F18]"
          strokeWidth={2.1}
          aria-hidden="true"
        />
      ) : (
        <Moon
          className="h-[18px] w-[18px] shrink-0 text-[#CFE1B9]"
          strokeWidth={1.9}
          aria-hidden="true"
        />
      )}
      <span className="hidden lg:inline">{dark ? "Light" : "Dark"}</span>
    </button>
  );
}

function AppNavInner({
  pathname,
  profile,
  dueFlashcardsCount = 0,
  isPreviewMode = false,
  guestNav = false,
}: {
  pathname: string;
  profile?: Profile | null;
  dueFlashcardsCount?: number;
  isPreviewMode?: boolean;
  /** No account (guest mode, or the sign-in pages): show the full site navigation. */
  guestNav?: boolean;
}) {
  const showTabs = Boolean(profile) || guestNav;
  const { effectivePathname, pendingPath, pendingRouteKey } = useOptimisticPathname(pathname);
  const loadingRoutePath =
    pendingPath ?? (pendingRouteKey ? pendingRouteKey.split("?")[0] : null);
  const [hiddenOnPath, setHiddenOnPath] = useState<string | null>(null);
  const mobileNavShown = hiddenOnPath !== pathname;

  useEffect(() => {
    if (!showTabs || typeof window === "undefined") return;

    let lastY = window.scrollY || 0;
    let frame = 0;

    const updateNavVisibility = () => {
      frame = 0;
      const currentY = window.scrollY || 0;
      const vh = window.innerHeight || 1;
      const docH = document.documentElement.scrollHeight || 1;
      const delta = currentY - lastY;

      if (currentY < 72 || currentY + vh >= docH - 96 || delta < -6) {
        setHiddenOnPath((current) => current === null ? current : null);
      } else if (delta > 12 && currentY > 128) {
        setHiddenOnPath((current) => current === pathname ? current : pathname);
      }

      lastY = currentY;
    };

    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(updateNavVisibility);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [showTabs, pathname]);

  const isSearchActive = effectivePathname === "/search";
  const isFlashcardsActive = effectivePathname === "/practice/flashcards";
  const isAuthTabPage =
    !profile &&
    (effectivePathname === "/login" || effectivePathname === "/signup");

  return (
    <>
      {/* Mobile-First Top App Bar */}
      <header
        data-pq-header=""
        data-pq-page-header=""
        className="pq-mobile-header-enter sticky top-0 z-50 w-full max-w-full border-b border-white/10 bg-[#0F2E12] pt-[env(safe-area-inset-top)] text-white"
      >
        <div className="mx-auto flex min-h-14 w-full max-w-7xl items-center justify-between gap-2.5 px-3.5 py-1.5 sm:gap-4 sm:px-6 md:h-16 md:py-0 lg:px-8">
          {/* Brand Identity: Official logo + PSY E4 name (safe mobile truncation prevents collisions) */}
          <Link
            href="/"
            className="group flex min-h-11 min-w-0 shrink items-center gap-2 rounded-xl outline-none focus:outline-none focus-visible:outline-none sm:gap-2.5 cursor-pointer"
          >
            <PsyE4LogoMark size="sm" priority />
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-[14px] font-bold tracking-[0.04em] text-white sm:text-lg sm:tracking-[0.06em]">
                PSY E4
              </span>
              <span className="mt-0.5 hidden min-[400px]:block truncate text-[8.5px] font-medium uppercase leading-tight tracking-[0.05em] text-[#B5C99A] sm:text-[9px] sm:tracking-[0.12em]">
                Bachelor of Science in Psychology
              </span>
            </span>
          </Link>

          {/* Desktop/Tablet Center Primary Tabs (md+): tinted label border and separate active underline */}
          {showTabs && (
            <nav
              aria-label="Primary"
              className="hidden h-16 items-center justify-center gap-1.5 md:flex lg:gap-2"
            >
              {STUDENT_NAV_TABS.map((tab) => {
                const active = tab.activeMatch(effectivePathname);
                return (
                  <Link
                    key={tab.href}
                    href={tab.href}
                    aria-current={active ? "page" : undefined}
                    className={`cursor-pointer group relative inline-flex min-h-9 items-center justify-center rounded-xl outline-none focus:outline-none focus-visible:outline-none ${
                      active
                        ? "after:absolute after:inset-x-0 after:-bottom-1 after:h-0.5 after:rounded-full after:bg-[#A9C78B]"
                        : ""
                    }`}
                  >
                    <span
                      className={`inline-flex min-h-9 items-center justify-center rounded-xl border px-2.5 py-1.5 text-center text-sm transition-colors duration-200 ${
                        active
                          ? "border-white/25 bg-white/[0.06] font-semibold text-white"
                          : "border-transparent font-medium text-[#CFE1B9]/85 group-hover:border-white/20 group-hover:bg-white/[0.05] group-hover:text-white"
                      }`}
                    >
                      {tab.name}
                    </span>
                  </Link>
                );
              })}
            </nav>
          )}

          {/* Right Touch Controls: Balanced spacing, centered contents, light active highlight, zero click border box */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <MainNavThemeToggle />

            {showTabs && (
              <>
              <Link
                href="/search"
                aria-label="Search modules and key terms"
                aria-current={isSearchActive ? "page" : undefined}
                aria-busy={loadingRoutePath === "/search" && pathname !== "/search"}
                className={`cursor-pointer inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-center transition-colors duration-150 active:scale-95 outline-none focus:outline-none focus-visible:outline-none sm:h-10 sm:w-10 ${
                  isSearchActive
                    ? "pq-nav-active-pill pq-nav-active-text bg-[#DCEBCA] text-[#0F2E12]"
                    : "text-[#CFE1B9] hover:bg-white/10 hover:text-white"
                }`}
              >
                {loadingRoutePath === "/search" && pathname !== "/search" ? (
                  <Loader2
                    className={`h-[18px] w-[18px] animate-spin ${
                      isSearchActive
                        ? "pq-nav-active-icon pq-nav-active-accent-icon text-[#163F18]"
                        : "text-[#9BE086]"
                    }`}
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                ) : (
                  <Search
                    className={`h-[18px] w-[18px] ${
                      isSearchActive
                        ? "pq-nav-active-icon pq-nav-active-accent-icon text-[#163F18]"
                        : ""
                    }`}
                    strokeWidth={isSearchActive ? 2.15 : 1.9}
                    aria-hidden="true"
                  />
                )}
              </Link>

              <Link
                href="/practice/flashcards"
                aria-label={
                  dueFlashcardsCount > 0
                    ? `${dueFlashcardsCount} due flashcards`
                    : "Flashcards"
                }
                aria-current={isFlashcardsActive ? "page" : undefined}
                aria-busy={loadingRoutePath === "/practice/flashcards" && pathname !== "/practice/flashcards"}
                className={`cursor-pointer relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-center transition-colors duration-150 active:scale-95 outline-none focus:outline-none focus-visible:outline-none sm:h-10 sm:w-10 ${profile ? "" : "max-sm:hidden"} ${
                  isFlashcardsActive
                    ? "pq-nav-active-pill pq-nav-active-text bg-[#DCEBCA] text-[#0F2E12]"
                    : "text-[#CFE1B9] hover:bg-white/10 hover:text-white"
                }`}
              >
                {loadingRoutePath === "/practice/flashcards" &&
                pathname !== "/practice/flashcards" ? (
                  <Loader2
                    className={`h-[18px] w-[18px] animate-spin ${
                      isFlashcardsActive
                        ? "pq-nav-active-icon pq-nav-active-accent-icon text-[#163F18]"
                        : "text-[#9BE086]"
                    }`}
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                ) : (
                  <GalleryVerticalEnd
                    className={`h-[18px] w-[18px] ${
                      isFlashcardsActive
                        ? "pq-nav-active-icon pq-nav-active-accent-icon text-[#163F18]"
                        : ""
                    }`}
                    strokeWidth={isFlashcardsActive ? 2.15 : 1.9}
                    aria-hidden="true"
                  />
                )}
                {dueFlashcardsCount > 0 && (
                  <span
                    className={`pointer-events-none absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold leading-none shadow-2xs ${
                      isFlashcardsActive
                        ? "bg-[#0F2E12] text-[#DCEBCA]"
                        : "pq-nav-active-text bg-[#DCEBCA] text-[#0F2E12]"
                    }`}
                  >
                    {dueFlashcardsCount > 99 ? "99+" : dueFlashcardsCount}
                  </span>
                )}
              </Link>

              </>
            )}

            {profile ? (
              <UserMenu profile={profile} isPreviewMode={isPreviewMode} />
            ) : (
              /* No account: Sign In / Register (guest mode and the auth pages) */
              <>
              {/* /login and /signup already have Sign In / Register tabs in the auth card */}
              {!isAuthTabPage && (
              <>
              <Link
                href="/login"
                aria-current={effectivePathname === "/login" ? "page" : undefined}
                className={`cursor-pointer inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-center text-xs font-semibold transition-colors outline-none focus:outline-none focus-visible:outline-none sm:px-4 sm:text-sm ${
                  effectivePathname === "/login"
                    ? "pq-nav-active-pill pq-nav-active-text bg-[#DCEBCA] text-[#0F2E12]"
                    : "text-[#DCEBCA] hover:bg-white/10 hover:text-white"
                }`}
              >
                <span>Sign In</span>
                {pendingPath === "/login" && pathname !== "/login" && (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                )}
              </Link>
              <Link
                href="/signup"
                aria-current={effectivePathname === "/signup" ? "page" : undefined}
                className={`cursor-pointer inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-center text-xs font-semibold transition-colors outline-none focus:outline-none focus-visible:outline-none sm:px-4 sm:text-sm ${
                  effectivePathname === "/signup"
                    ? "pq-nav-active-pill pq-nav-active-text bg-[#DCEBCA] text-[#0F2E12]"
                    : "bg-[#1B431E] text-[#DCEBCA] hover:bg-[#245A1F] hover:text-white"
                }`}
              >
                <span>Register</span>
                {pendingPath === "/signup" && pathname !== "/signup" && (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                )}
              </Link>
              </>
              )}
              </>
            )}
          </div>
        </div>

        {/* Preview-mode 1-tap screen switcher */}
        {isPreviewMode && (
          <div className="w-full max-w-full border-t border-white/10 bg-[#143517] px-3.5 py-1.5 text-[11px] text-[#CFE1B9] sm:px-4">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
              <span className="min-w-0 font-medium text-[#A9C78B]">
                Preview mode: Student View
              </span>
              {!isAuthTabPage && (
              <div className="flex shrink-0 items-center gap-1.5">
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center rounded-lg bg-[#0F2E12]/70 px-2.5 py-0.5 text-center font-semibold text-[#DCEBCA] transition-colors outline-none focus:outline-none hover:bg-[#DCEBCA] hover:text-[#0F2E12] cursor-pointer"
                >
                  Sign In
                </Link>
                <Link
                  href="/signup"
                  className="inline-flex items-center justify-center rounded-lg bg-[#DCEBCA] px-2.5 py-0.5 text-center font-bold text-[#0F2E12] pq-nav-active-text transition-colors outline-none focus:outline-none hover:bg-[#D0E5BA] cursor-pointer"
                >
                  Register
                </Link>
              </div>
              )}
            </div>
          </div>
        )}

        {/* Scroll-driven top progress indicator */}
        <div
          aria-hidden="true"
          className="pointer-events-none h-[2px] w-full overflow-hidden bg-[#0B230E]"
        >
          <div
            data-sr-progress-bar=""
            className="h-full w-full bg-[#A9C78B]"
          />
        </div>
      </header>

      {/* Mobile-First Fixed Bottom Thumb-Zone Bar: Light-green active pill + contrasting dark icon/text + centered contents */}
      {showTabs && (
        <nav
          aria-label="Mobile primary navigation"
          data-nav-shown={mobileNavShown ? "true" : "false"}
          onFocusCapture={() => setHiddenOnPath(null)}
          className="pq-mobile-bottom-nav pq-mobile-bottom-nav-enter fixed inset-x-0 bottom-0 z-40 w-full max-w-full border-t border-white/10 bg-[#0F2E12]/98 pb-[env(safe-area-inset-bottom)] text-white backdrop-blur-md md:hidden"
        >
          <ul className="grid w-full grid-cols-5 gap-0.5 px-1.5 py-1">
            {STUDENT_NAV_TABS.map((tab, index) => {
              const active = tab.activeMatch(effectivePathname);
              const isLoadingTab =
                loadingRoutePath !== null && tab.activeMatch(loadingRoutePath);
              return (
                <li
                  key={tab.href}
                  style={
                    {
                      "--nav-delay": `${index * 40}ms`,
                    } as React.CSSProperties
                  }
                  className="pq-mobile-nav-item pq-mobile-nav-item-enter min-w-0"
                >
                  <Link
                    href={tab.href}
                    aria-current={active ? "page" : undefined}
                    aria-busy={isLoadingTab}
                    className={`cursor-pointer relative flex min-h-[52px] min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1 text-center text-[10px] tracking-[-0.01em] transition-colors duration-200 active:scale-95 outline-none focus:outline-none focus-visible:outline-none ${
                      active
                        ? "pq-nav-active-pill pq-nav-active-text bg-[#DCEBCA] font-semibold text-[#0F2E12]"
                        : "font-medium text-[#B5C99A]/90 hover:text-white"
                    }`}
                  >
                    <span className="flex h-6 items-center justify-center">
                      <MobileTabIcon
                        name={tab.name}
                        active={active}
                        loading={isLoadingTab}
                      />
                    </span>
                    <span className="max-w-full truncate leading-none">
                      {tab.name}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </>
  );
}

function AppNavWithPathname(props: {
  profile?: Profile | null;
  dueFlashcardsCount?: number;
  isPreviewMode?: boolean;
  guestNav?: boolean;
}) {
  const pathname = usePathname() || "/";
  return <AppNavInner pathname={pathname} {...props} />;
}

export function AppNav(props: {
  profile?: Profile | null;
  dueFlashcardsCount?: number;
  isPreviewMode?: boolean;
  guestNav?: boolean;
}) {
  return (
    <Suspense fallback={<AppNavInner pathname="/" {...props} />}>
      <AppNavWithPathname {...props} />
    </Suspense>
  );
}

"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { STUDENT_NAV_TABS } from "@/lib/nav-data";
import type { Profile } from "@/types/db";
import { UserMenu } from "./UserMenu";

function MobileTabIcon({ name }: { name: string }) {
  switch (name) {
    case "Dashboard":
      return (
        <svg className="h-[19px] w-[19px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="3" width="7.5" height="7.5" rx="1.8" />
          <rect x="13.5" y="3" width="7.5" height="7.5" rx="1.8" />
          <rect x="3" y="13.5" width="7.5" height="7.5" rx="1.8" />
          <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.8" />
        </svg>
      );
    case "Study":
      return (
        <svg className="h-[19px] w-[19px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 5.5A2.5 2.5 0 016.5 3H20v16H6.5A2.5 2.5 0 004 21.5V5.5z" />
          <path strokeLinecap="round" d="M8 7h8M8 11h6" />
        </svg>
      );
    case "Practice":
      return (
        <svg className="h-[19px] w-[19px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="4" y="5" width="16" height="14" rx="2.5" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4" />
        </svg>
      );
    case "Challenges":
      return (
        <svg className="h-[19px] w-[19px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="13" r="8" />
          <path strokeLinecap="round" d="M12 9v4l2.5 2M9.5 3h5" />
        </svg>
      );
    default:
      return (
        <svg className="h-[19px] w-[19px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M8 21h8M12 17v4M6 4h12v5a6 6 0 01-12 0V4z" />
          <path strokeLinecap="round" d="M6 6H4a2 2 0 000 4h2M18 6h2a2 2 0 010 4h-2" />
        </svg>
      );
  }
}

function AppNavInner({
  pathname,
  profile,
  dueFlashcardsCount = 0,
  isPreviewMode = false,
}: {
  pathname: string;
  profile?: Profile | null;
  dueFlashcardsCount?: number;
  isPreviewMode?: boolean;
}) {
  const [hiddenOnPath, setHiddenOnPath] = useState<string | null>(null);
  const mobileNavShown = hiddenOnPath !== pathname;

  useEffect(() => {
    if (!profile || typeof window === "undefined") return;

    let lastY = window.scrollY || 0;
    let ticking = false;

    const updateNavVisibility = () => {
      ticking = false;
      const currentY = window.scrollY || 0;
      const vh = window.innerHeight || 1;
      const docH = document.documentElement.scrollHeight || 1;
      const delta = currentY - lastY;

      if (currentY < 72 || currentY + vh >= docH - 96) {
        setHiddenOnPath(null);
      } else if (delta < -6) {
        // User scrolled up -> smoothly animate mobile nav back into view
        setHiddenOnPath(null);
      } else if (delta > 12 && currentY > 128) {
        // Sustained downward reading -> gently tuck mobile nav
        setHiddenOnPath(pathname);
      }

      lastY = currentY;
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(updateNavVisibility);
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [profile, pathname]);

  return (
    <>
      {/* Mobile-First Top App Bar (56px mobile -> 64px md+, Deep Moss #0F2E12 from 4.webp) */}
      <header
        data-pq-header=""
        className="pq-mobile-header-enter sticky top-0 z-50 w-full max-w-full border-b border-[#1D461E] bg-[#0F2E12] pt-[env(safe-area-inset-top)] text-white"
      >
        <div className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-2 px-3.5 sm:px-6 md:h-16 lg:px-8">
          {/* Brand Crest: Brain Outline + PSYCH + College of Arts & Sciences */}
          <Link
            href={profile ? "/" : "/login"}
            className="flex min-h-11 min-w-0 flex-1 items-center gap-2 sm:flex-initial sm:gap-2.5"
          >
            <svg
              className="h-7 w-7 shrink-0 text-white sm:h-8 sm:w-8"
              viewBox="0 0 32 32"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15 6.5a4 4 0 00-7.4 2.1A4.2 4.2 0 005.5 13a4.3 4.3 0 001.6 3.4A4.2 4.2 0 009 23.2a3.8 3.8 0 006 1.3V6.5z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M17 6.5a4 4 0 017.4 2.1A4.2 4.2 0 0126.5 13a4.3 4.3 0 01-1.6 3.4 4.2 4.2 0 01-1.9 6.8 3.8 3.8 0 01-6 1.3V6.5z"
              />
              <path strokeLinecap="round" d="M11.5 11.5h3.5M10.5 16h4.5M17 13.5h3.5M17 18h4" />
            </svg>
            <span className="min-w-0 leading-none">
              <span className="block truncate text-base font-bold tracking-[0.12em] text-white sm:text-xl">
                PSYCH
              </span>
              <span className="mt-0.5 block truncate text-[7.5px] font-medium uppercase tracking-[0.13em] text-[#B5C99A] sm:text-[9px] sm:tracking-[0.16em]">
                College of Arts &amp; Sciences
              </span>
            </span>
          </Link>

          {/* Desktop/Tablet Center Primary Tabs (md+): ONLY the 5 main student tabs, flat 4.webp underline */}
          {profile && (
            <nav
              aria-label="Primary"
              className="hidden h-full items-center gap-6 md:flex lg:gap-8"
            >
              {STUDENT_NAV_TABS.map((tab) => {
                const active = tab.activeMatch(pathname);
                return (
                  <Link
                    key={tab.href}
                    href={tab.href}
                    aria-current={active ? "page" : undefined}
                    className={`relative flex h-full items-center px-1 text-sm transition-colors ${
                      active
                        ? "font-semibold text-white"
                        : "font-normal text-[#CFE1B9]/80 hover:text-white"
                    }`}
                  >
                    <span>{tab.name}</span>
                    <span
                      aria-hidden="true"
                      className={`absolute bottom-2.5 left-0 right-0 h-[2.5px] rounded-full bg-[#6E9A47] transition-all duration-300 ${
                        active ? "scale-x-100 opacity-100" : "scale-x-0 opacity-0"
                      }`}
                    />
                  </Link>
                );
              })}
            </nav>
          )}

          {/* Right Touch Controls */}
          {profile ? (
            <div className="flex shrink-0 items-center gap-0.5 sm:gap-1.5">
              <Link
                href="/search"
                aria-label="Search modules and key terms"
                className={`flex h-11 w-11 items-center justify-center rounded-full transition-colors active:scale-95 ${
                  pathname === "/search"
                    ? "bg-white/15 text-white"
                    : "text-[#CFE1B9] hover:bg-white/10 hover:text-white"
                }`}
              >
                <svg
                  className="h-[19px] w-[19px]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path strokeLinecap="round" d="M20 20l-3.8-3.8" />
                </svg>
              </Link>

              <Link
                href="/practice/flashcards"
                aria-label={
                  dueFlashcardsCount > 0
                    ? `${dueFlashcardsCount} due flashcards`
                    : "Flashcards"
                }
                className="relative flex h-11 w-11 items-center justify-center rounded-full text-[#CFE1B9] transition-colors active:scale-95 hover:bg-white/10 hover:text-white"
              >
                <svg
                  className="h-[19px] w-[19px]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15 17h5l-1.4-1.4A2 2 0 0118 14.17V11a6 6 0 10-12 0v3.17a2 2 0 01-.6 1.43L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                  />
                </svg>
                {dueFlashcardsCount > 0 && (
                  <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#6E9A47] px-1 text-[9px] font-extrabold text-[#0F2E12] ring-2 ring-[#0F2E12]">
                    {dueFlashcardsCount > 99 ? "99+" : dueFlashcardsCount}
                  </span>
                )}
              </Link>

              <UserMenu profile={profile} isPreviewMode={isPreviewMode} />
            </div>
          ) : (
            /* Guest Auth Header Actions (/login, /signup, /forgot-password, /reset-password) */
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <Link
                href="/login"
                className={`inline-flex min-h-10 items-center rounded-full px-3 py-1.5 text-xs font-semibold transition-colors sm:px-4 sm:text-sm ${
                  pathname === "/login"
                    ? "bg-[#245A1F] text-white"
                    : "text-[#DCEBCA] hover:bg-white/10 hover:text-white"
                }`}
              >
                Sign In
              </Link>
              <Link
                href="/signup"
                className={`inline-flex min-h-10 items-center rounded-full px-3 py-1.5 text-xs font-semibold transition-colors sm:px-4 sm:text-sm ${
                  pathname === "/signup"
                    ? "bg-[#6E9A47] text-[#0F2E12]"
                    : "border border-[#87ab69] text-[#DCEBCA] hover:bg-[#245A1F] hover:text-white"
                }`}
              >
                Register
              </Link>
            </div>
          )}
        </div>

        {/* Preview-mode 1-tap screen switcher (shown ONLY when Supabase env is unconfigured in local/sandbox preview) */}
        {isPreviewMode && (
          <div className="w-full max-w-full border-t border-[#1D461E] bg-[#153918] px-3.5 py-1.5 text-[11px] text-[#CFE1B9]">
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-2">
              <span className="min-w-0 truncate font-medium text-[#A9C78B]">
                Preview · Student View
              </span>
              <div className="flex shrink-0 items-center gap-1.5">
                <Link
                  href="/login"
                  className="rounded-full border border-[#4b6043] bg-[#0F2E12]/70 px-2.5 py-0.5 font-semibold text-[#DCEBCA] active:bg-[#245A1F] hover:bg-[#245A1F]"
                >
                  Sign In
                </Link>
                <Link
                  href="/signup"
                  className="rounded-full bg-[#6E9A47] px-2.5 py-0.5 font-bold text-[#0F2E12] active:bg-[#A9C78B] hover:bg-[#A9C78B]"
                >
                  Register
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* Pattern 4 — Scroll Driven ("Progress follows scroll") */}
        <div
          aria-hidden="true"
          className="pointer-events-none h-[2.5px] w-full overflow-hidden bg-[#0B230E]"
        >
          <div
            data-sr-progress-bar=""
            className="h-full w-full bg-gradient-to-r from-[#6E9A47] via-[#A9C78B] to-[#DCEBCA]"
          />
        </div>
      </header>

      {/* Mobile-First Fixed Bottom Thumb-Zone Bar (ONLY the 5 main student tabs, md:hidden)
          Animated entrance + smooth scroll-aware show/reveal choreography */}
      {profile && (
        <nav
          aria-label="Mobile primary navigation"
          data-nav-shown={mobileNavShown ? "true" : "false"}
          onFocusCapture={() => setHiddenOnPath(null)}
          className="pq-mobile-bottom-nav pq-mobile-bottom-nav-enter fixed inset-x-0 bottom-0 z-50 w-full max-w-full border-t border-[#1F4B20] bg-[#0F2E12]/98 pb-[env(safe-area-inset-bottom)] text-white backdrop-blur-md md:hidden"
        >
          <ul className="grid w-full grid-cols-5 px-1">
            {STUDENT_NAV_TABS.map((tab, index) => {
              const active = tab.activeMatch(pathname);
              return (
                <li
                  key={tab.href}
                  style={
                    {
                      "--nav-delay": `${index * 45}ms`,
                    } as React.CSSProperties
                  }
                  className="pq-mobile-nav-item pq-mobile-nav-item-enter min-w-0"
                >
                  <Link
                    href={tab.href}
                    aria-current={active ? "page" : undefined}
                    className={`relative flex min-h-[60px] min-w-0 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[10px] transition-colors duration-300 active:scale-95 ${
                      active
                        ? "font-bold text-white"
                        : "font-medium text-[#B5C99A]"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`absolute left-3 right-3 top-0 h-[2.5px] rounded-b-full bg-[#6E9A47] transition-all duration-300 ${
                        active ? "scale-x-100 opacity-100" : "scale-x-0 opacity-0"
                      }`}
                    />
                    <span
                      className={`flex h-7 w-10 max-w-full items-center justify-center rounded-full transition-all duration-300 ${
                        active
                          ? "scale-105 bg-[#245A1F] text-[#DCEBCA] shadow-[0_0_12px_rgba(110,154,71,0.35)]"
                          : "scale-100 text-current"
                      }`}
                    >
                      <MobileTabIcon name={tab.name} />
                    </span>
                    <span className="max-w-full truncate leading-tight">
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
}) {
  const pathname = usePathname() || "/";
  return <AppNavInner pathname={pathname} {...props} />;
}

export function AppNav(props: {
  profile?: Profile | null;
  dueFlashcardsCount?: number;
  isPreviewMode?: boolean;
}) {
  return (
    <Suspense
      fallback={
        <AppNavInner
          pathname="/"
          profile={props.profile}
          dueFlashcardsCount={props.dueFlashcardsCount}
          isPreviewMode={props.isPreviewMode}
        />
      }
    >
      <AppNavWithPathname {...props} />
    </Suspense>
  );
}

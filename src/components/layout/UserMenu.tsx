"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { STUDENT_ACCOUNT_LINKS } from "@/lib/nav-data";
import type { Profile } from "@/types/db";

function initialsFrom(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "PQ";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

export function UserMenu({
  profile,
  isPreviewMode = false,
}: {
  profile: Profile;
  isPreviewMode?: boolean;
}) {
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const openMenu = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setMounted(true);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => setVisible(true));
    });
  }, []);

  const closeMenu = useCallback(() => {
    setVisible(false);
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      setMounted(false);
    }, 300);
  }, []);

  const toggleMenu = useCallback(() => {
    if (mounted && visible) {
      closeMenu();
    } else {
      openMenu();
    }
  }, [mounted, visible, closeMenu, openMenu]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!mounted) return;

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeMenu();
    };
    const handleOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        closeMenu();
      }
    };

    document.addEventListener("keydown", handleKey);
    document.addEventListener("mousedown", handleOutside);
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.removeEventListener("mousedown", handleOutside);
    };
  }, [mounted, closeMenu]);

  const isAdmin = profile.role === "admin";
  const roleLabel = isAdmin ? "Admin" : "Student";

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={toggleMenu}
        aria-expanded={visible}
        aria-haspopup="menu"
        aria-label={`Account menu for ${profile.display_name}`}
        className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full p-1 text-left text-white transition-colors active:scale-95 hover:bg-white/10 sm:pl-1.5 sm:pr-2.5 cursor-pointer"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#A9C78B] to-[#3F7A2E] text-xs font-extrabold text-[#0F2E12] ring-2 ring-white/25 sm:h-9 sm:w-9">
          {initialsFrom(profile.display_name)}
        </span>
        <span className="hidden leading-tight sm:block">
          <span className="block max-w-28 truncate text-xs font-semibold text-white">
            {profile.display_name}
          </span>
          <span className="block text-[11px] text-[#B5C99A]">{roleLabel}</span>
        </span>
        <svg
          className={`hidden h-3.5 w-3.5 text-[#B5C99A] transition-transform duration-300 sm:block ${
            visible ? "rotate-180" : ""
          }`}
          viewBox="0 0 20 20"
          fill="currentColor"
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
            clipRule="evenodd"
          />
        </svg>
      </button>

      {mounted && (
        <>
          {/* Mobile backdrop with smooth fade-in / fade-out (< sm) */}
          <div
            aria-hidden="true"
            onClick={closeMenu}
            className={`fixed inset-0 z-[75] bg-[#0F2E12]/55 backdrop-blur-[2px] transition-opacity duration-300 sm:hidden ${
              visible ? "opacity-100" : "opacity-0"
            }`}
          />

          {/* Mobile-first Animated Slide-Up Bottom Sheet -> Desktop (sm+) Animated Popover */}
          <div
            role="menu"
            className={`pq-scroll-y fixed inset-x-0 bottom-0 z-[80] max-h-[82dvh] rounded-t-3xl border-t border-[#c7ddb5] bg-white px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 text-[#0F2E12] shadow-adjusted transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] sm:absolute sm:inset-x-auto sm:bottom-auto sm:right-0 sm:top-full sm:mt-2 sm:max-h-none sm:w-64 sm:origin-top-right sm:rounded-2xl sm:border sm:p-2 ${
              visible
                ? "translate-y-0 opacity-100 sm:scale-100"
                : "translate-y-full opacity-0 sm:translate-y-1 sm:scale-95"
            }`}
          >
            {/* Mobile grab bar */}
            <div className="mb-2 flex items-center justify-between sm:hidden">
              <span className="mx-auto h-1.5 w-11 rounded-full bg-[#c7ddb5]" />
            </div>

            {/* Profile Summary */}
            <div className="flex items-center gap-3 rounded-2xl bg-[#F4F7F1] px-3.5 py-3 sm:rounded-xl sm:border-b sm:border-[#EEF3E9] sm:bg-transparent sm:px-3 sm:py-2.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#245A1F] text-xs font-extrabold text-[#DCEBCA] sm:hidden">
                {initialsFrom(profile.display_name)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-[#0F2E12]">
                  {profile.display_name}
                </p>
                <p className="truncate text-xs text-[#606F49]">
                  @{profile.username} · {roleLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={closeMenu}
                aria-label="Close account menu"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#ddead1] bg-white text-xs text-[#4b6043] sm:hidden cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Student Account Links with staggered slide-in on mobile */}
            <div className="mt-2 space-y-1 sm:mt-1 sm:space-y-0.5 sm:py-1">
              {STUDENT_ACCOUNT_LINKS.map((link, idx) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={closeMenu}
                  style={{
                    transitionDelay: visible ? `${45 + idx * 35}ms` : "0ms",
                  }}
                  className={`flex min-h-12 items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-semibold text-[#0F2E12] transition-all duration-300 active:bg-[#ddead1] hover:bg-[#F4F7F1] sm:min-h-10 sm:rounded-xl sm:px-3 sm:py-2 sm:font-medium ${
                    visible
                      ? "translate-y-0 opacity-100"
                      : "translate-y-2 opacity-0"
                  }`}
                >
                  <span>{link.name}</span>
                  <span className="text-sm text-[#658354]">›</span>
                </Link>
              ))}

              {/* Strictly rendered ONLY for verified admins — never shown to students */}
              {isAdmin && (
                <Link
                  href="/admin"
                  onClick={closeMenu}
                  style={{
                    transitionDelay: visible
                      ? `${45 + STUDENT_ACCOUNT_LINKS.length * 35}ms`
                      : "0ms",
                  }}
                  className={`flex min-h-12 items-center justify-between rounded-2xl bg-[#EEF3E9] px-3.5 py-2.5 text-sm font-bold text-[#245A1F] transition-all duration-300 active:bg-[#ddead1] hover:bg-[#ddead1]/80 sm:min-h-10 sm:rounded-xl sm:bg-transparent sm:px-3 sm:py-2 ${
                    visible
                      ? "translate-y-0 opacity-100"
                      : "translate-y-2 opacity-0"
                  }`}
                >
                  <span>Admin Console</span>
                  <span className="rounded-full bg-[#245A1F] px-2 py-0.5 text-[10px] font-bold text-white">
                    Admin
                  </span>
                </Link>
              )}
            </div>

            {/* Session / Auth Actions */}
            <div className="mt-2 space-y-1.5 border-t border-[#EEF3E9] pt-2 sm:mt-1 sm:space-y-1 sm:pt-1.5">
              {isPreviewMode ? (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-1 sm:gap-1">
                  <Link
                    href="/login"
                    onClick={closeMenu}
                    className="flex min-h-11 items-center justify-center rounded-xl border border-[#c7ddb5] bg-[#F4F7F1] px-3 py-2 text-xs font-bold text-[#245A1F] transition-colors hover:bg-[#ddead1] sm:min-h-10 sm:justify-between sm:border-0 sm:bg-transparent"
                  >
                    <span>Sign In</span>
                    <span className="hidden sm:inline">→</span>
                  </Link>
                  <Link
                    href="/signup"
                    onClick={closeMenu}
                    className="flex min-h-11 items-center justify-center rounded-xl bg-[#245A1F] px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-[#3F7A2E] sm:min-h-10 sm:justify-between sm:bg-transparent sm:text-[#245A1F] sm:hover:bg-[#ddead1]"
                  >
                    <span>Register</span>
                    <span className="hidden sm:inline">→</span>
                  </Link>
                </div>
              ) : (
                <form action="/auth/signout" method="post">
                  <button
                    type="submit"
                    className="flex min-h-12 w-full items-center justify-center rounded-2xl border border-red-200 bg-red-50/70 px-3.5 py-2.5 text-sm font-bold text-red-700 transition-colors active:bg-red-100 hover:bg-red-50 sm:min-h-10 sm:justify-start sm:rounded-xl sm:border-0 sm:bg-transparent sm:px-3 sm:py-2 sm:text-xs cursor-pointer"
                  >
                    Sign out
                  </button>
                </form>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowRight,
  BarChart3,
  BookOpenCheck,
  ChevronDown,
  ChevronRight,
  CircleUser,
  KeyRound,
  Maximize2,
  Minimize2,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { useOptimisticPathname } from "@/components/ui/NavigationFeedback";
import { TutorialAccessModal } from "@/components/tutorial/TutorialExperience";
import { toast } from "@/components/ui/Toaster";
import { avatarUrl } from "@/lib/images/url";
import { STUDENT_ACCOUNT_LINKS } from "@/lib/nav-data";
import {
  getPreviewProfileOverrides,
  PROFILE_UPDATED_EVENT,
  type PreviewProfileOverrides,
} from "@/lib/preview-store";
import type { Profile } from "@/types/db";
import { SignOutButton } from "./SignOutButton";

type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};

type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

function resolveAvatarSrc(raw?: string | null): string | null {
  // No picture: the menu shows the user's initial instead.
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("/")
  ) {
    return trimmed;
  }
  return avatarUrl(trimmed);
}

function AccountLinkIcon({ href, active }: { href: string; active?: boolean }) {
  const iconProps = {
    className: `h-4 w-4 shrink-0 ${
      active ? "pq-nav-active-icon pq-nav-active-accent-icon text-[#163F18]" : "text-[#3F7A2E]"
    }`,
    strokeWidth: active ? 2.1 : 1.9,
    "aria-hidden": true as const,
  };
  if (href === "/account/progress") return <BarChart3 {...iconProps} />;
  if (href === "/account/security") return <KeyRound {...iconProps} />;
  return <User {...iconProps} />;
}

export function UserMenu({
  profile,
  isPreviewMode = false,
}: {
  profile: Profile;
  isPreviewMode?: boolean;
}) {
  const pathname = usePathname() || "/";
  const { effectivePathname } = useOptimisticPathname(pathname);
  const isInsideAccountOrAdmin =
    effectivePathname.startsWith("/account") ||
    effectivePathname.startsWith("/admin");

  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [livePatch, setLivePatch] = useState<PreviewProfileOverrides>({});
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  // Sync live avatar_url / display_name / username changes onto the Profile button immediately
  useEffect(() => {
    const syncInitial = () => {
      if (isPreviewMode) {
        setLivePatch(getPreviewProfileOverrides());
      }
    };
    syncInitial();

    const onProfileUpdated = (event: Event) => {
      const custom = event as CustomEvent<PreviewProfileOverrides>;
      if (custom.detail) {
        setLivePatch((prev) => ({ ...prev, ...custom.detail }));
      } else if (isPreviewMode) {
        setLivePatch(getPreviewProfileOverrides());
      }
    };

    const onStorage = () => {
      if (isPreviewMode) {
        setLivePatch(getPreviewProfileOverrides());
      }
    };

    window.addEventListener(PROFILE_UPDATED_EVENT, onProfileUpdated);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(PROFILE_UPDATED_EVENT, onProfileUpdated);
      window.removeEventListener("storage", onStorage);
    };
  }, [isPreviewMode]);

  useEffect(() => {
    const syncFullscreen = () => {
      const fullscreenDocument = document as FullscreenDocument;
      setIsFullscreen(Boolean(
        fullscreenDocument.fullscreenElement ??
          fullscreenDocument.webkitFullscreenElement,
      ));
    };

    document.addEventListener("fullscreenchange", syncFullscreen);
    document.addEventListener("webkitfullscreenchange", syncFullscreen);
    syncFullscreen();
    return () => {
      document.removeEventListener("fullscreenchange", syncFullscreen);
      document.removeEventListener("webkitfullscreenchange", syncFullscreen);
    };
  }, []);

  const effectiveDisplayName =
    livePatch.display_name ?? profile.display_name;
  const effectiveUsername = livePatch.username ?? profile.username;
  const rawAvatarUrl =
    livePatch.avatar_url !== undefined
      ? livePatch.avatar_url
      : profile.avatar_url;

  const resolvedAvatarUrl = useMemo(
    () => resolveAvatarSrc(rawAvatarUrl),
    [rawAvatarUrl],
  );
  const showAvatarImg = Boolean(
    resolvedAvatarUrl && resolvedAvatarUrl !== failedSrc,
  );

  const triggerRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const glidePillRef = useRef<HTMLSpanElement | null>(null);
  const itemRefs = useRef<(HTMLElement | null)[]>([]);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const openMenu = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setHoverIdx(null);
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
      setHoverIdx(null);
    }, 240);
  }, []);

  const toggleMenu = useCallback(() => {
    if (mounted && visible) {
      closeMenu();
    } else {
      openMenu();
    }
  }, [mounted, visible, closeMenu, openMenu]);

  const openTutorial = useCallback(() => {
    closeMenu();
    setTutorialOpen(true);
  }, [closeMenu]);

  const closeTutorial = useCallback(() => {
    setTutorialOpen(false);
    window.requestAnimationFrame(() => {
      triggerRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    });
  }, []);

  const toggleMobileFullscreen = useCallback(async () => {
    const fullscreenDocument = document as FullscreenDocument;
    const activeFullscreenElement =
      fullscreenDocument.fullscreenElement ??
      fullscreenDocument.webkitFullscreenElement ??
      null;

    if (activeFullscreenElement) {
      const exitFullscreen =
        fullscreenDocument.exitFullscreen?.bind(fullscreenDocument) ??
        fullscreenDocument.webkitExitFullscreen?.bind(fullscreenDocument);
      if (!exitFullscreen) {
        toast.info("Use your browser's fullscreen control to exit fullscreen.");
        return;
      }

      try {
        await exitFullscreen();
        setIsFullscreen(false);
        closeMenu();
      } catch {
        toast.error("The browser could not exit fullscreen mode.");
      }
      return;
    }

    const root = document.documentElement as FullscreenElement;
    const enterFullscreen =
      root.requestFullscreen?.bind(root) ??
      root.webkitRequestFullscreen?.bind(root);
    if (!enterFullscreen) {
      toast.info("Fullscreen is not supported by this mobile browser.");
      return;
    }

    try {
      await enterFullscreen();
      setIsFullscreen(true);
      closeMenu();
    } catch {
      toast.info("The browser could not open fullscreen. Try its Add to Home Screen option.");
    }
  }, [closeMenu]);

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
      const target = event.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        sheetRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      closeMenu();
    };

    document.addEventListener("keydown", handleKey);
    document.addEventListener("mousedown", handleOutside);
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.removeEventListener("mousedown", handleOutside);
    };
  }, [mounted, closeMenu]);

  // Gliding hover pill on desktop menu (direct DOM sync — zero extra renders)
  useLayoutEffect(() => {
    const pill = glidePillRef.current;
    if (!pill) return;
    if (!mounted || hoverIdx === null) {
      pill.style.opacity = "0";
      return;
    }
    const el = itemRefs.current[hoverIdx];
    if (!el) {
      pill.style.opacity = "0";
      return;
    }
    pill.style.opacity = "1";
    pill.style.transform = `translate3d(0, ${el.offsetTop}px, 0)`;
    pill.style.height = `${el.offsetHeight}px`;
  }, [hoverIdx, mounted]);

  const isAdmin = profile.role === "admin";
  const roleLabel = isAdmin ? "Admin" : "Student";
  const tutorialItemIdx = STUDENT_ACCOUNT_LINKS.length + (isAdmin ? 1 : 0);
  const mobileTutorialItemIdx = tutorialItemIdx + 1;

  const isActiveHighlight = isInsideAccountOrAdmin || visible;

  const mobileSheet =
    mounted && typeof document !== "undefined"
      ? createPortal(
          <div className="sm:hidden">
            <div
              aria-hidden="true"
              onClick={closeMenu}
              className={`cursor-pointer pq-overlay-scrim fixed inset-0 z-[90] transition-opacity duration-200 ${
                visible ? "opacity-100" : "opacity-0"
              }`}
            />

            {/* Portaled Mobile Slide-Up Account Sheet */}
            <div
              ref={sheetRef}
              role="menu"
              aria-label="Account menu"
              className={`pq-user-menu-surface pq-scroll-y fixed inset-x-0 bottom-0 z-[95] max-h-[85dvh] rounded-t-3xl border-t border-[#ddead1] bg-white px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-3 text-[#0F2E12] shadow-overlay transition-all duration-260 ease-[var(--pq-ease-out)] ${
                visible
                  ? "translate-y-0 opacity-100"
                  : "translate-y-full opacity-0"
              }`}
            >
              <div className="mb-2.5 flex items-center justify-center">
                <span className="h-1 w-10 rounded-full bg-[#c7ddb5]" />
              </div>

              {/* Profile Summary */}
              <div className="pq-user-menu-summary flex items-center gap-3 rounded-xl bg-[#F4F7F1] px-3.5 py-3">
                {showAvatarImg && resolvedAvatarUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={resolvedAvatarUrl}
                    alt={effectiveDisplayName}
                    onError={() => setFailedSrc(resolvedAvatarUrl)}
                    className="h-10 w-10 shrink-0 rounded-full border border-[#c7ddb5] object-cover"
                  />
                ) : (
                  <span className="pq-user-menu-avatar-fallback flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
                    <CircleUser
                      className="h-5 w-5"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="break-words text-sm font-semibold leading-snug text-[#0F2E12]">
                    {effectiveDisplayName}
                  </p>
                  <p className="break-words text-xs leading-snug text-[#606F49]">
                    @{effectiveUsername} / {roleLabel}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeMenu}
                  aria-label="Close account menu"
                  className="pq-user-menu-close flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#ddead1] bg-white text-[#4b6043] transition-colors hover:bg-[#F4F7F1] cursor-pointer"
                >
                  <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                </button>
              </div>

              {/* Account Navigation Links */}
              <div className="mt-2.5 space-y-1">
                {STUDENT_ACCOUNT_LINKS.map((link, idx) => {
                  const linkActive = effectivePathname === link.href;
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      aria-current={linkActive ? "page" : undefined}
                      onClick={closeMenu}
                      style={{
                        transitionDelay: visible ? `${35 + idx * 30}ms` : "0ms",
                      }}
                      className={`cursor-pointer pq-user-menu-option flex min-h-11 items-center justify-between rounded-xl px-3.5 py-2.5 text-sm transition-all duration-220 ease-[var(--pq-ease-out)] outline-none ${
                        visible
                          ? "translate-y-0 opacity-100"
                          : "translate-y-2 opacity-0"
                      } ${
                        linkActive
                          ? "pq-nav-active-pill pq-nav-active-text bg-[#DCEBCA] font-semibold text-[#0F2E12]"
                          : "font-medium text-[#0F2E12] active:bg-[#ddead1] hover:bg-[#F4F7F1]"
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <AccountLinkIcon href={link.href} active={linkActive} />
                        <span>{link.name}</span>
                      </span>
                      <ChevronRight
                        className={`h-4 w-4 shrink-0 ${
                          linkActive
                            ? "pq-nav-active-icon pq-nav-active-accent-icon text-[#163F18]"
                            : "text-[#728359]"
                        }`}
                        strokeWidth={1.9}
                        aria-hidden="true"
                      />
                    </Link>
                  );
                })}

                {isAdmin && (
                  <Link
                    href="/admin"
                    aria-current={effectivePathname.startsWith("/admin") ? "page" : undefined}
                    onClick={closeMenu}
                    style={{
                      transitionDelay: visible
                        ? `${35 + STUDENT_ACCOUNT_LINKS.length * 30}ms`
                        : "0ms",
                    }}
                    className={`cursor-pointer pq-user-menu-option flex min-h-11 items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all duration-220 ease-[var(--pq-ease-out)] outline-none ${
                      visible
                        ? "translate-y-0 opacity-100"
                        : "translate-y-2 opacity-0"
                    } ${
                      effectivePathname.startsWith("/admin")
                        ? "pq-nav-active-pill pq-nav-active-text bg-[#DCEBCA] text-[#0F2E12]"
                        : "bg-[#EEF3E9] text-[#245A1F] active:bg-[#ddead1] hover:bg-[#ddead1]/80"
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <ShieldCheck
                        className={`h-4 w-4 shrink-0 ${
                          effectivePathname.startsWith("/admin")
                            ? "pq-nav-active-icon pq-nav-active-accent-icon text-[#163F18]"
                            : "text-[#3F7A2E]"
                        }`}
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                      <span>Admin Console</span>
                    </span>
                    <span className="pq-user-menu-admin-badge rounded-full bg-[#163F18] px-2 py-0.5 text-[10px] font-semibold text-white">
                      Admin
                    </span>
                  </Link>
                )}

                {/* The fullscreen action is intentionally limited to the mobile account sheet. */}
                <button
                  type="button"
                  onClick={() => void toggleMobileFullscreen()}
                  aria-pressed={isFullscreen}
                  style={{
                    transitionDelay: visible
                      ? `${35 + tutorialItemIdx * 30}ms`
                      : "0ms",
                  }}
                  className={`cursor-pointer pq-user-menu-option flex min-h-11 w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#0F2E12] transition-all duration-220 ease-[var(--pq-ease-out)] outline-none hover:bg-[#F4F7F1] active:bg-[#ddead1] ${
                    visible ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    {isFullscreen ? (
                      <Minimize2 className="h-4 w-4 shrink-0 text-[#3F7A2E]" strokeWidth={1.9} aria-hidden="true" />
                    ) : (
                      <Maximize2 className="h-4 w-4 shrink-0 text-[#3F7A2E]" strokeWidth={1.9} aria-hidden="true" />
                    )}
                    <span>{isFullscreen ? "Exit fullscreen" : "Fullscreen"}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[#728359]" strokeWidth={1.9} aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={openTutorial}
                  style={{
                    transitionDelay: visible
                      ? `${35 + mobileTutorialItemIdx * 30}ms`
                      : "0ms",
                  }}
                  className={`cursor-pointer pq-user-menu-option flex min-h-11 w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#0F2E12] transition-all duration-220 ease-[var(--pq-ease-out)] outline-none hover:bg-[#F4F7F1] active:bg-[#ddead1] ${
                    visible ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <BookOpenCheck className="h-4 w-4 shrink-0 text-[#3F7A2E]" strokeWidth={1.9} aria-hidden="true" />
                    <span>Tutorial</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[#728359]" strokeWidth={1.9} aria-hidden="true" />
                </button>
              </div>

              <div className="mt-3 space-y-2 border-t border-[#EEF3E9] pt-3">
                {isPreviewMode && (
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href="/login"
                      onClick={closeMenu}
                      className="flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-[#c7ddb5] bg-[#F4F7F1] px-3 py-2 text-center text-xs font-semibold text-[#245A1F] transition-colors hover:bg-[#ddead1] cursor-pointer"
                    >
                      <span>Sign In</span>
                    </Link>
                    <Link
                      href="/signup"
                      onClick={closeMenu}
                      className="flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-[#245A1F] px-3 py-2 text-center text-xs font-semibold text-white transition-colors hover:bg-[#3F7A2E] cursor-pointer"
                    >
                      <span>Register</span>
                    </Link>
                  </div>
                )}

                <SignOutButton
                  isPreviewMode={isPreviewMode}
                  onSignedOut={closeMenu}
                  variant="menu"
                />
              </div>
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <div ref={triggerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={toggleMenu}
        aria-expanded={visible}
        aria-haspopup="menu"
        aria-label={`Account menu for ${effectiveDisplayName}`}
        className={`inline-flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-xl px-2 py-1 text-center transition-colors duration-200 ease-[var(--pq-ease-out)] active:scale-95 outline-none focus:outline-none focus-visible:outline-none sm:h-10 sm:gap-2 sm:px-3 cursor-pointer ${
          isActiveHighlight
            ? "pq-nav-active-pill pq-nav-active-text bg-[#DCEBCA] text-[#0F2E12]"
            : "bg-white/[0.08] text-white hover:bg-white/[0.14]"
        }`}
      >
        {showAvatarImg && resolvedAvatarUrl ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={resolvedAvatarUrl}
            alt=""
            onError={() => setFailedSrc(resolvedAvatarUrl)}
            className={`h-6 w-6 shrink-0 rounded-full object-cover sm:h-7 sm:w-7 ${
              isActiveHighlight
                ? "border border-[#163F18]/30"
                : "border border-white/25"
            }`}
          />
        ) : (
          <CircleUser
            className={`h-[18px] w-[18px] shrink-0 ${
              isActiveHighlight
                ? "pq-nav-active-icon pq-nav-active-accent-icon text-[#163F18]"
                : "text-[#DCEBCA]"
            }`}
            strokeWidth={isActiveHighlight ? 2.1 : 1.9}
            aria-hidden="true"
          />
        )}
        <span className="hidden flex-col items-center justify-center text-center leading-tight sm:flex">
          <span
            className={`block max-w-[128px] truncate text-xs font-semibold ${
              isActiveHighlight
                ? "pq-nav-active-text pq-nav-active-accent-text text-[#0F2E12]"
                : "text-white"
            }`}
          >
            {effectiveDisplayName}
          </span>
          <span
            className={`block text-[10.5px] font-medium ${
              isActiveHighlight
                ? "pq-nav-active-role"
                : "text-[#B5C99A]"
            }`}
          >
            {roleLabel}
          </span>
        </span>
        <ChevronDown
          aria-hidden="true"
          strokeWidth={2}
          className={`h-3.5 w-3.5 shrink-0 transition-transform duration-250 ease-[var(--pq-ease-out)] ${
            isActiveHighlight
              ? "pq-nav-active-icon pq-nav-active-accent-icon text-[#163F18]"
              : "text-[#B5C99A]"
          } ${visible ? "rotate-180" : ""}`}
        />
      </button>

      {/* Mobile Sheet via Portal */}
      {mobileSheet}

      {/* Desktop (sm+) Animated Staggered + Glide Popover */}
      {mounted && (
        <div
          ref={popoverRef}
          role="menu"
          aria-label="Account menu"
          onMouseLeave={() => setHoverIdx(null)}
          className={`pq-user-menu-surface hidden sm:block sm:absolute sm:right-0 sm:top-full sm:z-[80] sm:mt-2 sm:w-64 sm:origin-top-right sm:rounded-2xl sm:border sm:border-[#c7ddb5] sm:bg-white sm:p-2 sm:text-[#0F2E12] sm:shadow-overlay sm:transition-all sm:duration-220 sm:ease-[var(--pq-ease-out)] ${
            visible
              ? "sm:translate-y-0 sm:scale-100 sm:opacity-100"
              : "sm:-translate-y-1.5 sm:scale-[0.96] sm:opacity-0"
          }`}
        >
          <div className="pq-user-menu-summary flex items-center gap-2.5 border-b border-[#EEF3E9] px-3 py-2.5">
            {showAvatarImg && resolvedAvatarUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={resolvedAvatarUrl}
                alt={effectiveDisplayName}
                onError={() => setFailedSrc(resolvedAvatarUrl)}
                className="h-8 w-8 shrink-0 rounded-full border border-[#c7ddb5] object-cover"
              />
            ) : (
              <span className="pq-user-menu-avatar-fallback flex h-8 w-8 shrink-0 items-center justify-center rounded-lg">
                <CircleUser
                  className="h-4 w-4"
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="break-words text-sm font-semibold leading-snug text-[#0F2E12]">
                {effectiveDisplayName}
              </p>
              <p className="break-words text-xs leading-snug text-[#606F49]">
                @{effectiveUsername} / {roleLabel}
              </p>
            </div>
          </div>

          <div className="relative mt-1 space-y-0.5 py-1">
            {/* Gliding highlight pill */}
            <span
              ref={glidePillRef}
              aria-hidden="true"
              style={{ opacity: 0, height: 0 }}
              className="pq-user-menu-hover-pill pointer-events-none absolute inset-x-0 top-0 rounded-xl transition-[transform,height,opacity] duration-200 ease-[var(--pq-ease-out)]"
            />

            {STUDENT_ACCOUNT_LINKS.map((link, idx) => {
              const linkActive = effectivePathname === link.href;
              return (
                <Link
                  key={link.href}
                  ref={(el) => {
                    itemRefs.current[idx] = el;
                  }}
                  href={link.href}
                  aria-current={linkActive ? "page" : undefined}
                  onMouseEnter={() => setHoverIdx(idx)}
                  onClick={closeMenu}
                  style={{
                    transitionDelay: visible ? `${20 + idx * 24}ms` : "0ms",
                  }}
                  className={`cursor-pointer pq-user-menu-option relative z-10 flex min-h-10 items-center justify-between rounded-xl px-3 py-2 text-sm transition-all duration-200 outline-none ${
                    visible
                      ? "translate-y-0 opacity-100"
                      : "translate-y-1 opacity-0"
                  } ${
                    linkActive
                      ? "pq-nav-active-pill pq-nav-active-text bg-[#DCEBCA] font-semibold text-[#0F2E12]"
                      : "font-medium text-[#0F2E12]"
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <AccountLinkIcon href={link.href} active={linkActive} />
                    <span>{link.name}</span>
                  </span>
                  <ChevronRight
                    className={`h-4 w-4 shrink-0 ${
                      linkActive
                        ? "pq-nav-active-icon pq-nav-active-accent-icon text-[#163F18]"
                        : "text-[#728359]"
                    }`}
                    strokeWidth={1.9}
                    aria-hidden="true"
                  />
                </Link>
              );
            })}

            {isAdmin && (
              <Link
                ref={(el) => {
                  itemRefs.current[STUDENT_ACCOUNT_LINKS.length] = el;
                }}
                href="/admin"
                aria-current={effectivePathname.startsWith("/admin") ? "page" : undefined}
                onMouseEnter={() => setHoverIdx(STUDENT_ACCOUNT_LINKS.length)}
                onClick={closeMenu}
                style={{
                  transitionDelay: visible
                    ? `${20 + STUDENT_ACCOUNT_LINKS.length * 24}ms`
                    : "0ms",
                }}
                className={`cursor-pointer pq-user-menu-option relative z-10 flex min-h-10 items-center justify-between rounded-xl px-3 py-2 text-sm font-semibold transition-all duration-200 outline-none ${
                  visible
                    ? "translate-y-0 opacity-100"
                    : "translate-y-1 opacity-0"
                } ${
                  effectivePathname.startsWith("/admin")
                    ? "pq-nav-active-pill pq-nav-active-text bg-[#DCEBCA] text-[#0F2E12]"
                    : "text-[#245A1F]"
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <ShieldCheck
                    className={`h-4 w-4 shrink-0 ${
                      effectivePathname.startsWith("/admin")
                        ? "pq-nav-active-icon pq-nav-active-accent-icon text-[#163F18]"
                        : "text-[#3F7A2E]"
                    }`}
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  <span>Admin Console</span>
                </span>
                <span className="pq-user-menu-admin-badge rounded-full bg-[#163F18] px-2 py-0.5 text-[10px] font-semibold text-white">
                  Admin
                </span>
              </Link>
            )}

            <button
              ref={(el) => {
                itemRefs.current[tutorialItemIdx] = el;
              }}
              type="button"
              onMouseEnter={() => setHoverIdx(tutorialItemIdx)}
              onClick={openTutorial}
              style={{
                transitionDelay: visible ? `${20 + tutorialItemIdx * 24}ms` : "0ms",
              }}
              className={`cursor-pointer pq-user-menu-option relative z-10 flex min-h-10 w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-medium text-[#0F2E12] transition-all duration-200 outline-none ${
                visible ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0"
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                <BookOpenCheck className="h-4 w-4 shrink-0 text-[#3F7A2E]" strokeWidth={1.9} aria-hidden="true" />
                <span>Tutorial</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-[#728359]" strokeWidth={1.9} aria-hidden="true" />
            </button>
          </div>

          <div className="mt-1 space-y-1 border-t border-[#EEF3E9] pt-1.5">
            {isPreviewMode && (
              <>
                <Link
                  href="/login"
                  onClick={closeMenu}
                  className="flex min-h-9 items-center justify-between rounded-xl px-3 py-1.5 text-xs font-semibold text-[#245A1F] transition-colors hover:bg-[#EEF3E9] cursor-pointer"
                >
                  <span>Sign In</span>
                  <ArrowRight
                    className="h-3.5 w-3.5"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                </Link>
                <Link
                  href="/signup"
                  onClick={closeMenu}
                  className="flex min-h-9 items-center justify-between rounded-xl px-3 py-1.5 text-xs font-semibold text-[#245A1F] transition-colors hover:bg-[#EEF3E9] cursor-pointer"
                >
                  <span>Register</span>
                  <ArrowRight
                    className="h-3.5 w-3.5"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                </Link>
              </>
            )}

            <SignOutButton
              isPreviewMode={isPreviewMode}
              onSignedOut={closeMenu}
              variant="menu"
            />
          </div>
        </div>
      )}
      <TutorialAccessModal open={tutorialOpen} onClose={closeTutorial} role={profile.role} />
    </div>
  );
}

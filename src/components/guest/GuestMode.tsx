"use client";

import { createContext, useContext, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogIn, UserPlus } from "lucide-react";

const GuestModeContext = createContext(false);

/** Set by the app layout: true when nobody is signed in (progress stays on the device). */
export function GuestModeProvider({ isGuest, children }: { isGuest: boolean; children: ReactNode }) {
  return <GuestModeContext.Provider value={isGuest}>{children}</GuestModeContext.Provider>;
}

export function useIsGuest(): boolean {
  return useContext(GuestModeContext);
}

function withNext(path: string, next: string) {
  return next && next !== "/" ? `${path}?next=${encodeURIComponent(next)}` : path;
}

/**
 * "Create an account or log in" prompt shown to guests in place of (or next to) a
 * feature that needs an account. After signing in they come back to this page.
 */
export function GuestPrompt({
  title,
  message,
  compact = false,
  className = "",
}: {
  title: string;
  message: ReactNode;
  /** A slim inline banner instead of a card. */
  compact?: boolean;
  className?: string;
}) {
  const pathname = usePathname() || "/";
  const signupHref = withNext("/signup", pathname);
  const loginHref = withNext("/login", pathname);

  const buttons = (
    // Wraps instead of overflowing on narrow screens; on phones the buttons share the
    // full width (each stays on one line), from sm up they keep their natural size.
    <div className={`flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto ${compact ? "" : "mt-4"}`}>
      <Link
        href={signupHref}
        className="pq-guest-prompt-signup inline-flex min-h-10 grow items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#245A1F] sm:grow-0 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#3F7A2E] active:scale-[0.98] cursor-pointer"
      >
        <UserPlus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        <span>Create an Account</span>
      </Link>
      <Link
        href={loginHref}
        className="pq-guest-prompt-login inline-flex min-h-10 grow items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#c7ddb5] sm:grow-0 bg-white px-4 py-2 text-sm font-semibold text-[#245A1F] transition-colors hover:bg-[#F4F8F0] active:scale-[0.98] dark:border-white/15 dark:bg-[#152818] dark:text-[#DCEBCA] dark:hover:bg-[#1D3521] cursor-pointer"
      >
        <LogIn className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        <span>Log in</span>
      </Link>
    </div>
  );

  if (compact) {
    return (
      <div
        role="note"
        className={`pq-guest-prompt flex flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-2xl border border-[#c7ddb5] bg-[#F4F8F0] px-4 py-3 dark:border-white/12 dark:bg-[#152818] ${className}`}
      >
        <div className="min-w-[min(100%,14rem)] flex-1 basis-56">
          <p className="pq-guest-prompt-title text-sm font-semibold text-[#0F2E12] dark:text-[#ECF6E5]">{title}</p>
          <p className="pq-guest-prompt-message mt-0.5 text-xs leading-relaxed text-[#4b6043] dark:text-[#CFE1B9] sm:text-sm">{message}</p>
        </div>
        {buttons}
      </div>
    );
  }

  return (
    <section
      role="note"
      className={`pq-guest-prompt rounded-2xl border border-[#c7ddb5] bg-white p-4 shadow-2xs sm:rounded-3xl sm:p-6 dark:border-white/12 dark:bg-[#132616] ${className}`}
    >
      <h2 className="pq-guest-prompt-title text-base font-bold text-[#0F2E12] sm:text-lg dark:text-[#ECF6E5]">{title}</h2>
      <p className="pq-guest-prompt-message mt-1.5 text-sm leading-relaxed text-[#4b6043] dark:text-[#CFE1B9]">{message}</p>
      {buttons}
    </section>
  );
}

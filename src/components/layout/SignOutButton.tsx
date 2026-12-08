"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, LogOut } from "lucide-react";
import { signOut } from "@/actions/auth";
import { invalidateRenderedRoutes } from "@/components/ui/NavigationFeedback";
import {
  markSignedOutForRelogin,
  playSignOutLogoTransition,
} from "@/components/ui/PsyE4Logo";

export function SignOutButton({
  isPreviewMode = false,
  onSignedOut,
  variant = "menu",
}: {
  isPreviewMode?: boolean;
  onSignedOut?: () => void;
  variant?: "menu" | "card";
}) {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const handleSignOut = () => {
    markSignedOutForRelogin();
    const logoTransition = playSignOutLogoTransition();
    invalidateRenderedRoutes();
    onSignedOut?.();
    startTransition(async () => {
      await logoTransition;
      if (isPreviewMode) {
        router.push("/login");
        return;
      }
      await signOut();
    });
  };

  if (variant === "card") {
    return (
      <button
        type="button"
        onClick={handleSignOut}
        disabled={isPending}
        aria-busy={isPending}
        className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 transition-all duration-200 active:scale-[0.98] hover:bg-red-100 disabled:opacity-60 sm:min-h-11 sm:px-5 sm:py-2.5 sm:text-sm cursor-pointer"
      >
        {isPending ? (
          <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
        ) : (
          <LogOut className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        )}
        <span className="whitespace-nowrap">{isPending ? "Signing out..." : "Sign Out"}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={isPending}
      aria-busy={isPending}
      className="pq-user-menu-signout flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700 transition-colors active:bg-red-100 hover:bg-red-100/80 disabled:opacity-60 sm:min-h-10 sm:justify-start sm:border-transparent sm:bg-transparent sm:px-3 sm:py-2 sm:text-xs sm:hover:border-red-100 sm:hover:bg-red-50 cursor-pointer"
    >
      {isPending ? (
        <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
      ) : (
        <LogOut className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
      )}
      <span>{isPending ? "Signing out..." : "Sign Out"}</span>
    </button>
  );
}

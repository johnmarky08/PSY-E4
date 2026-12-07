"use client";

import { useEffect } from "react";
import { endReplacedSession } from "@/actions/auth";
import { dialog } from "@/components/ui/Dialog";
import type { SessionStatus } from "@/app/api/session/route";

const CHECK_INTERVAL_MS = 30_000;

export const SESSION_REPLACED_TITLE = "Signed in on another device";
export const SESSION_REPLACED_MESSAGE =
  "Your account was just signed in on another device, so you've been signed out here. Only one device can use an account at a time. If this wasn't you, sign in again and change your password.";

/**
 * One device per account: polls /api/session (and re-checks whenever the tab regains
 * focus). Once a newer sign-in elsewhere has replaced this session, it signs this
 * browser out, explains why in a modal, and then goes to the sign-in page.
 * Navigating also catches it: the page guards redirect a replaced session to sign-out.
 */
export function SessionWatcher() {
  useEffect(() => {
    let stopped = false;
    let checking = false;

    const check = async () => {
      if (stopped || checking) return;
      checking = true;
      try {
        const res = await fetch("/api/session", { cache: "no-store", credentials: "same-origin" });
        if (!res.ok) return;
        const { status } = (await res.json()) as { status: SessionStatus };
        if (status !== "replaced" || stopped) return;

        stopped = true;
        window.clearInterval(intervalId);
        // Sign out first so the forced sign-out happens even if the modal is ignored.
        await endReplacedSession().catch(() => undefined);
        await dialog.alert({
          title: SESSION_REPLACED_TITLE,
          message: SESSION_REPLACED_MESSAGE,
          confirmLabel: "Back to sign in",
          tone: "warning",
        });
        // A full load on purpose: drop every cached page of the signed-out account.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign("/login?error=replaced&notice=shown");
      } catch {
        // Offline or a transient error: try again on the next tick.
      } finally {
        checking = false;
      }
    };

    const intervalId = window.setInterval(() => void check(), CHECK_INTERVAL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void check();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    void check();

    return () => {
      stopped = true;
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, []);

  return null;
}

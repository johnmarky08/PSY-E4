import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { ActionError } from "@/lib/server/action";
import { getClientIp, hashValue } from "./request";
import { audit } from "./audit";

/**
 * Limits per bucket: max hits per window (seconds).
 *
 * The *Ip buckets are sized for a whole class behind ONE shared address (campus
 * Wi-Fi / school NAT puts 100+ students on the same public IP), so they only stop
 * a flood from a single machine. Brute force against one account is stopped by
 * the per-account buckets (signInIdentifier, passwordResetIdentifier), which stay
 * strict.
 */
export const LIMITS = {
  signInIp: { limit: 300, window: 300 },
  signInIdentifier: { limit: 8, window: 900 },
  signUpIp: { limit: 200, window: 3600 },
  passwordResetIp: { limit: 60, window: 3600 },
  passwordResetIdentifier: { limit: 3, window: 3600 },
  checkUsernameIp: { limit: 900, window: 60 },
  reauthUser: { limit: 5, window: 900 },
  startAttemptUser: { limit: 30, window: 600 },
  submitAnswerUser: { limit: 240, window: 60 },
  adminUserOps: { limit: 60, window: 600 },
  lockBeaconIp: { limit: 300, window: 60 },
  // Guests have no account, so their quizzes are limited per (often shared) IP.
  guestStartAttemptIp: { limit: 600, window: 600 },
  guestAnswerIp: { limit: 3000, window: 60 },
  importGuestProgressUser: { limit: 10, window: 600 },
} as const;

export type LimitName = keyof typeof LIMITS;

/**
 * Count one hit against `name` for `subject` (an IP, user id or identifier).
 * Throws RATE_LIMITED when over the limit. Fails CLOSED if the database is
 * unreachable for the auth buckets, OPEN for the gameplay buckets.
 */
export async function enforceRateLimit(name: LimitName, subject: string): Promise<void> {
  // Local development only: DISABLE_RATE_LIMIT=true in .env.local. Ignored in production builds.
  if (process.env.NODE_ENV !== "production" && process.env.DISABLE_RATE_LIMIT === "true") return;
  const { limit, window } = LIMITS[name];
  const key = `${name}:${hashValue(subject.toLowerCase())}`;
  const { data, error } = await createAdminClient().rpc("rate_limit_hit", {
    p_key: key,
    p_limit: limit,
    p_window_seconds: window,
  });
  if (error) {
    // The limiter itself failed (function missing, permission denied, DB unreachable...).
    console.error("[rate-limit] check FAILED (this is a setup/DB problem, not a real limit):", {
      bucket: name,
      code: error.code,
      message: error.message,
      hint: error.hint,
    });
    const failClosed = name.startsWith("signIn") || name.startsWith("signUp") || name.startsWith("password") || name === "reauthUser";
    if (failClosed) {
      throw new ActionError("INTERNAL", "Sign-in is temporarily unavailable. Please try again shortly.");
    }
    return;
  }
  if (data !== true) {
    console.warn(`[rate-limit] limit reached for bucket "${name}" (${limit} per ${window}s)`);
    await audit({ action: "rate_limited", target: name, details: { bucket: name } });
    throw new ActionError("RATE_LIMITED");
  }
}

export async function resetRateLimit(name: LimitName, subject: string): Promise<void> {
  const key = `${name}:${hashValue(subject.toLowerCase())}`;
  await createAdminClient().rpc("rate_limit_reset", { p_key: key });
}

/** Convenience: limit by the caller's IP. */
export async function enforceIpRateLimit(name: LimitName): Promise<string> {
  const ip = await getClientIp();
  await enforceRateLimit(name, ip);
  return ip;
}

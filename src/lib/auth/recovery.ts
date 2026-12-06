import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { IS_PRODUCTION, SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/env";

/**
 * A password-reset link does NOT sign the user in.
 *
 * /auth/confirm verifies the link and keeps the resulting session in this
 * httpOnly cookie, which the browser only sends to /reset-password. The normal
 * Supabase session cookies are not set, so leaving the reset page before saving
 * a new password leaves the user signed out everywhere. The user is signed in
 * only after updatePassword succeeds.
 */
export const RECOVERY_COOKIE = "pq_recovery";

/** Same 15 minutes that updatePassword allows after the link was opened. */
const RECOVERY_MAX_AGE = 15 * 60;

export const RECOVERY_COOKIE_OPTIONS = {
  path: "/reset-password",
  httpOnly: true,
  sameSite: "lax" as const,
  secure: IS_PRODUCTION,
  maxAge: RECOVERY_MAX_AGE,
};

export type RecoveryTokens = { access_token: string; refresh_token: string };

export function encodeRecoveryTokens(tokens: RecoveryTokens): string {
  return Buffer.from(JSON.stringify(tokens), "utf8").toString("base64url");
}

export function decodeRecoveryTokens(value: string | undefined): RecoveryTokens | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as Partial<RecoveryTokens>;
    if (typeof parsed.access_token !== "string" || typeof parsed.refresh_token !== "string") return null;
    return { access_token: parsed.access_token, refresh_token: parsed.refresh_token };
  } catch {
    return null;
  }
}

/** A Supabase client whose session lives only in memory (never written to cookies). */
export function createMemoryClient() {
  return createSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

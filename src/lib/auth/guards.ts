import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ActionError } from "@/lib/server/action";
import { isMissingTutorialPromptColumn } from "@/lib/auth/profile-db-error";
import {
  isTutorialPromptCompletedForUser,
  TUTORIAL_PROMPT_COMPLETED_COOKIE,
} from "@/lib/auth/tutorial-onboarding";
import type { Profile } from "@/types/db";

/** The signed-in user, taken from the verified JWT (only what the app reads). */
export type AuthUser = { id: string; email: string | null };

export type AuthContext = {
  supabase: Awaited<ReturnType<typeof createClient>>;
  user: AuthUser;
  profile: Profile;
};

const PROFILE_COLUMNS_BASE =
  "id, username, display_name, avatar_url, course, year_level, section, role, is_active, onboarded, username_changed_at, created_at";
const PROFILE_COLUMNS = `${PROFILE_COLUMNS_BASE}, tutorial_prompt_completed`;

/**
 * Loads the verified user and their profile. Memoized per request.
 *
 * getClaims() verifies the JWT signature locally with the project's published
 * signing keys (no Auth server round trip on every render; on legacy HS256
 * projects it falls back to asking the Auth server). Forged or expired tokens
 * fail. A session signed out elsewhere stays usable until its JWT expires
 * (auth.jwt_expiry, 1 hour), which is the standard Supabase SSR trade-off.
 *
 * The role and is_active flag are read from the database on every request,
 * never from the JWT, so promotions, demotions and deactivations take effect
 * immediately.
 */
export const getAuthContext = cache(async (): Promise<AuthContext | null> => {
  // Auth is per-request: Supabase reads the clock (Date.now) to check token expiry,
  // which Next.js only allows after opting into request time (cacheComponents +
  // partial prefetching would otherwise try to prerender it).
  await connection();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return null;
  const cookieStore = await cookies();
  const tutorialCookieUserId = cookieStore.get(TUTORIAL_PROMPT_COMPLETED_COOKIE)?.value;
  let { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .eq("id", claims.sub)
    .maybeSingle<Profile>();

  // Keep the app usable while a deployment's Supabase migrations are catching up.
  // Migration 0024 adds this field; without it, load the profile without the new
  // column and let a user-scoped cookie remember the tutorial choice until the
  // database migration is available. Default to pending so new accounts are not
  // silently skipped during that rollout window.
  if (isMissingTutorialPromptColumn(profileError)) {
    const legacy = await supabase
      .from("profiles")
      .select(PROFILE_COLUMNS_BASE)
      .eq("id", claims.sub)
      .maybeSingle();
    profileError = legacy.error;
    if (legacy.data) {
      profile = {
        ...legacy.data,
        tutorial_prompt_completed: isTutorialPromptCompletedForUser(tutorialCookieUserId, claims.sub),
      } as Profile;
    } else {
      profile = null;
    }
  }
  if (
    profile &&
    !profile.tutorial_prompt_completed &&
    isTutorialPromptCompletedForUser(tutorialCookieUserId, claims.sub)
  ) {
    // A stale PostgREST schema cache can report the column missing even after it
    // was added; keep honoring the account-scoped choice until the DB write lands.
    profile = { ...profile, tutorial_prompt_completed: true };
  }
  if (profileError || !profile) return null;
  const email = typeof claims.email === "string" && claims.email ? claims.email : null;
  return { supabase, user: { id: claims.sub, email }, profile };
});

// ---------------------------------------------------------------------------
// For Server Actions: throw ActionError (runAction turns it into a result).
// ---------------------------------------------------------------------------

export async function requireUser(): Promise<AuthContext> {
  const ctx = await getAuthContext();
  if (!ctx) throw new ActionError("UNAUTHENTICATED");
  if (!ctx.profile.is_active) throw new ActionError("INACTIVE");
  return ctx;
}

export async function requireAdmin(): Promise<AuthContext> {
  const ctx = await requireUser();
  if (ctx.profile.role !== "admin") throw new ActionError("FORBIDDEN");
  return ctx;
}

// ---------------------------------------------------------------------------
// For Server Components (pages/layouts): redirect or 404 instead of throwing.
// ---------------------------------------------------------------------------

export async function requireUserPage(nextPath?: string): Promise<AuthContext> {
  const ctx = await getAuthContext();
  // No usable session. The proxy has already sent requests with no session to /login,
  // so reaching this point means a stale one: the JWT is valid but its user or profile
  // is gone. Plain /login would bounce straight back here (the proxy sends signed-in
  // users home), so clear the session first.
  if (!ctx) redirect(nextPath ? `/auth/signout?next=${encodeURIComponent(nextPath)}` : "/auth/signout");
  if (!ctx.profile.is_active) redirect("/auth/signout?reason=inactive");
  return ctx;
}

/** Admin pages: 404 for everyone else (does not reveal the admin area exists). */
export async function requireAdminPage(): Promise<AuthContext> {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.profile.is_active || ctx.profile.role !== "admin") notFound();
  return ctx;
}

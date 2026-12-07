import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ActionError } from "@/lib/server/action";
import { isMissingTutorialPromptColumn } from "@/lib/auth/profile-db-error";
import {
  SESSION_REPLACED_REASON,
  isMissingActiveSessionColumn,
  isSessionReplaced,
} from "@/lib/auth/single-session";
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

/**
 * Whoever is viewing a public page: a signed-in account, or a guest (no account).
 * Guests read through the same cookie client, which then runs as the anon role, so
 * the guest read policies (migration 0006) decide what they see.
 */
export type ViewerContext =
  | AuthContext
  | { supabase: AuthContext["supabase"]; user: null; profile: null };

export function isGuestViewer(
  viewer: ViewerContext,
): viewer is Extract<ViewerContext, { user: null }> {
  return viewer.user === null;
}

const PROFILE_COLUMNS_BASE =
  "id, username, display_name, avatar_url, course, year_level, section, role, is_active, onboarded, username_changed_at, created_at";
/** Columns added by later migrations; each one is dropped (and defaulted) if missing. */
const OPTIONAL_PROFILE_COLUMNS = ["tutorial_prompt_completed", "active_session_id"] as const;
type OptionalProfileColumn = (typeof OPTIONAL_PROFILE_COLUMNS)[number];

type ProfileRow = Omit<Profile, "tutorial_prompt_completed"> & {
  tutorial_prompt_completed?: boolean;
  active_session_id?: string | null;
};

type AuthState =
  | { ctx: AuthContext; sessionReplaced: false; staleSession: false; supabase: AuthContext["supabase"] }
  | {
      ctx: null;
      sessionReplaced: boolean;
      /** A verified JWT whose profile can't be loaded: the cookies must be cleared. */
      staleSession: boolean;
      supabase: AuthContext["supabase"];
    };

function missingOptionalColumn(
  error: { code?: string; message?: string } | null,
  columns: readonly OptionalProfileColumn[],
): OptionalProfileColumn | null {
  if (!error) return null;
  if (isMissingTutorialPromptColumn(error) && columns.includes("tutorial_prompt_completed")) {
    return "tutorial_prompt_completed";
  }
  if (isMissingActiveSessionColumn(error) && columns.includes("active_session_id")) {
    return "active_session_id";
  }
  return null;
}

/**
 * Loads the verified user, their profile, and whether this session was replaced by a
 * newer sign-in on another device. Memoized per request.
 *
 * getClaims() verifies the JWT signature locally with the project's published
 * signing keys (no Auth server round trip on every render; on legacy HS256
 * projects it falls back to asking the Auth server). Forged or expired tokens fail.
 *
 * One session per account: signing in records the new session as
 * profiles.active_session_id and revokes the others (src/lib/auth/single-session.ts).
 * A JWT whose session_id differs is rejected here on its very next request, so an
 * older device can't keep using its still-unexpired access token.
 *
 * The role and is_active flag are read from the database on every request,
 * never from the JWT, so promotions, demotions and deactivations take effect
 * immediately.
 */
const getAuthState = cache(async (): Promise<AuthState> => {
  // Auth is per-request: Supabase reads the clock (Date.now) to check token expiry,
  // which Next.js only allows after opting into request time (cacheComponents +
  // partial prefetching would otherwise try to prerender it).
  await connection();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return { ctx: null, sessionReplaced: false, staleSession: false, supabase };
  const cookieStore = await cookies();
  const tutorialCookieUserId = cookieStore.get(TUTORIAL_PROMPT_COMPLETED_COOKIE)?.value;

  // Keep the app usable while a deployment's Supabase migrations are catching up:
  // a column a later migration adds (0024, 0026) is left out when the database
  // doesn't have it yet, and defaulted below.
  let columns: OptionalProfileColumn[] = [...OPTIONAL_PROFILE_COLUMNS];
  let row: ProfileRow | null = null;
  let profileError: { code?: string; message?: string } | null = null;
  for (let attempt = 0; attempt <= OPTIONAL_PROFILE_COLUMNS.length; attempt++) {
    const result = await supabase
      .from("profiles")
      .select([PROFILE_COLUMNS_BASE, ...columns].join(", "))
      .eq("id", claims.sub)
      .maybeSingle<ProfileRow>();
    row = result.data;
    profileError = result.error;
    const missing = missingOptionalColumn(profileError, columns);
    if (!missing) break;
    columns = columns.filter((column) => column !== missing);
  }
  if (profileError || !row) return { ctx: null, sessionReplaced: false, staleSession: true, supabase };

  const { active_session_id: activeSessionId, ...profileFields } = row;
  if (isSessionReplaced(activeSessionId, claims.session_id)) {
    return { ctx: null, sessionReplaced: true, staleSession: false, supabase };
  }

  // Migration 0024 may be missing, or a stale PostgREST schema cache may hide the
  // column: default to pending so new accounts are not silently skipped, and keep
  // honoring the account-scoped cookie until the database write lands.
  const profile: Profile = {
    ...profileFields,
    tutorial_prompt_completed:
      profileFields.tutorial_prompt_completed === true ||
      isTutorialPromptCompletedForUser(tutorialCookieUserId, claims.sub),
  };
  const email = typeof claims.email === "string" && claims.email ? claims.email : null;
  return {
    ctx: { supabase, user: { id: claims.sub, email }, profile },
    sessionReplaced: false,
    staleSession: false,
    supabase,
  };
});

/** The verified user and profile, or null (no session, stale, or replaced elsewhere). */
export async function getAuthContext(): Promise<AuthContext | null> {
  return (await getAuthState()).ctx;
}

/** Signed out here because the same account signed in on another device. */
export async function isCurrentSessionReplaced(): Promise<boolean> {
  return (await getAuthState()).sessionReplaced;
}

const REPLACED_SIGNOUT_PATH = `/auth/signout?reason=${SESSION_REPLACED_REASON}`;

// ---------------------------------------------------------------------------
// For Server Actions: throw ActionError (runAction turns it into a result).
// ---------------------------------------------------------------------------

export async function requireUser(): Promise<AuthContext> {
  const { ctx, sessionReplaced } = await getAuthState();
  if (sessionReplaced) throw new ActionError("SESSION_REPLACED");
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
  const { ctx, sessionReplaced } = await getAuthState();
  if (sessionReplaced) redirect(REPLACED_SIGNOUT_PATH);
  // No usable session. The proxy has already sent requests with no session to /login,
  // so reaching this point means a stale one: the JWT is valid but its user or profile
  // is gone. Plain /login would bounce straight back here (the proxy sends signed-in
  // users home), so clear the session first.
  if (!ctx) redirect(nextPath ? `/auth/signout?next=${encodeURIComponent(nextPath)}` : "/auth/signout");
  if (!ctx.profile.is_active) redirect("/auth/signout?reason=inactive");
  return ctx;
}

/**
 * Public pages (guest mode): the signed-in viewer, or a guest when nobody is signed in.
 * Sessions that can't be used are still cleared first: replaced by another device,
 * deactivated, or stale (a valid JWT whose profile is gone, which would otherwise run
 * as a profile-less authenticated user and see nothing).
 */
export async function getPageViewer(nextPath?: string): Promise<ViewerContext> {
  const state = await getAuthState();
  if (state.sessionReplaced) redirect(REPLACED_SIGNOUT_PATH);
  if (state.staleSession) {
    redirect(nextPath ? `/auth/signout?next=${encodeURIComponent(nextPath)}` : "/auth/signout");
  }
  if (state.ctx) {
    if (!state.ctx.profile.is_active) redirect("/auth/signout?reason=inactive");
    return state.ctx;
  }
  return { supabase: state.supabase, user: null, profile: null };
}

/** Admin pages: 404 for everyone else (does not reveal the admin area exists). */
export async function requireAdminPage(): Promise<AuthContext> {
  const { ctx, sessionReplaced } = await getAuthState();
  if (sessionReplaced) redirect(REPLACED_SIGNOUT_PATH);
  if (!ctx || !ctx.profile.is_active || ctx.profile.role !== "admin") notFound();
  return ctx;
}

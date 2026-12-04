import "server-only";

import { cache } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { ActionError } from "@/lib/server/action";
import type { Profile } from "@/types/db";

export type AuthContext = {
  supabase: Awaited<ReturnType<typeof createClient>>;
  user: User;
  profile: Profile;
};

const PROFILE_COLUMNS =
  "id, username, display_name, avatar_url, course, year_level, section, role, is_active, onboarded, username_changed_at, created_at";

/**
 * Loads the verified user (getUser() asks the Auth server, so revoked or
 * forged sessions fail) and their profile. Memoized per request.
 * The role is read from the database on every request, never from the JWT,
 * so promotions/demotions take effect immediately.
 */
export const getAuthContext = cache(async (): Promise<AuthContext | null> => {
  // Auth is per-request: Supabase reads the clock (Date.now) to check token expiry,
  // which Next.js only allows after opting into request time (cacheComponents +
  // partial prefetching would otherwise try to prerender it).
  await connection();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  const { data: profile } = await supabase
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .eq("id", data.user.id)
    .maybeSingle<Profile>();
  if (!profile) return null;
  return { supabase, user: data.user, profile };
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
  if (!ctx) redirect(nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login");
  if (!ctx.profile.is_active) redirect("/auth/signout?reason=inactive");
  return ctx;
}

/** Admin pages: 404 for everyone else (does not reveal the admin area exists). */
export async function requireAdminPage(): Promise<AuthContext> {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.profile.is_active || ctx.profile.role !== "admin") notFound();
  return ctx;
}

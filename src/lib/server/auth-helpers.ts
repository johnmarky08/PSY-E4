import "server-only";

import { createClient } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

/** Usernames nobody may register (impersonation risk). */
export const RESERVED_USERNAMES = new Set([
  "admin", "administrator", "root", "support", "help", "psychquest", "psye4", "psy_e4", "psy.e4", "moderator", "mod", "system", "staff", "teacher",
]);

/**
 * Check a password WITHOUT touching the caller's cookie session: uses a
 * throwaway, non-persisting anon client.
 */
export async function verifyPassword(email: string, password: string): Promise<boolean> {
  const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error || !data.session) return false;
  // Revoke only the throwaway session we just created.
  await client.auth.signOut({ scope: "local" }).catch(() => undefined);
  return true;
}

/** Allowed email domains from app_settings (empty = anyone). */
export async function getAllowedDomains(): Promise<string[]> {
  const { data } = await createAdminClient()
    .from("app_settings")
    .select("value")
    .eq("key", "allowed_email_domains")
    .maybeSingle();
  const v = data?.value;
  return Array.isArray(v) ? v.filter((d): d is string => typeof d === "string") : [];
}

export function emailDomainAllowed(email: string, domains: string[]): boolean {
  if (domains.length === 0) return true;
  const domain = email.split("@")[1]?.toLowerCase() ?? "";
  return domains.includes(domain);
}

export async function isUsernameTaken(username: string, exceptUserId?: string): Promise<boolean> {
  let q = createAdminClient().from("profiles").select("id").eq("username", username.toLowerCase()).limit(1);
  if (exceptUserId) q = q.neq("id", exceptUserId);
  const { data } = await q;
  return (data?.length ?? 0) > 0;
}

export async function countOtherActiveAdmins(userId: string): Promise<number> {
  const { count } = await createAdminClient()
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("role", "admin")
    .eq("is_active", true)
    .neq("id", userId);
  return count ?? 0;
}

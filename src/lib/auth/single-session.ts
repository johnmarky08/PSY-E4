import "server-only";

import type { Session } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";

/** Login error code / query value used when a newer sign-in replaced this session. */
export const SESSION_REPLACED_REASON = "replaced";

type DatabaseError = { code?: string; message?: string };

/** True while active_session_id (migration 0002) is missing yet (enforcement is then skipped). */
export function isMissingActiveSessionColumn(error: DatabaseError | null | undefined): boolean {
  return (
    (error?.code === "42703" || error?.code === "PGRST204") &&
    error.message?.includes("active_session_id") === true
  );
}

/** Reads the `session_id` claim from a JWT the Auth server has just issued to us. */
function sessionIdFromAccessToken(accessToken: string): string | null {
  try {
    const payload = accessToken.split(".")[1];
    if (!payload) return null;
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      session_id?: unknown;
    };
    return typeof claims.session_id === "string" ? claims.session_id : null;
  } catch {
    return null;
  }
}

/** A session is current when no session has been claimed yet, or it is the claimed one. */
export function isSessionReplaced(
  activeSessionId: string | null | undefined,
  sessionId: unknown,
): boolean {
  if (!activeSessionId) return false;
  return typeof sessionId !== "string" || sessionId !== activeSessionId;
}

/**
 * Makes `session` the account's only session: records it as the active one and
 * revokes every other session's refresh token. Call right after a sign-in creates
 * a session. Older devices are then rejected by the auth guards (and shown a notice)
 * on their next request, instead of waiting for their access token to expire.
 *
 * Never throws: a failure here must not block the sign-in that just succeeded.
 */
export async function claimActiveSession(userId: string, session: Session | null | undefined) {
  if (!session?.access_token) return;
  const sessionId = sessionIdFromAccessToken(session.access_token);
  if (!sessionId) return;

  const admin = createAdminClient();
  try {
    const { error } = await admin
      .from("profiles")
      .update({ active_session_id: sessionId })
      .eq("id", userId);
    if (error && !isMissingActiveSessionColumn(error)) {
      console.error("[claimActiveSession] could not record the active session:", error.message);
    }
  } catch (error) {
    console.error("[claimActiveSession] could not record the active session:", error);
  }

  try {
    // "others" keeps this session and revokes the rest of the account's sessions.
    const { error } = await admin.auth.admin.signOut(session.access_token, "others");
    if (error) console.error("[claimActiveSession] could not revoke other sessions:", error.message);
  } catch (error) {
    console.error("[claimActiveSession] could not revoke other sessions:", error);
  }
}

/** Reads the account's active session id with the service role (null if unclaimed). */
export async function readActiveSessionId(userId: string): Promise<string | null> {
  try {
    const { data, error } = await createAdminClient()
      .from("profiles")
      .select("active_session_id")
      .eq("id", userId)
      .maybeSingle<{ active_session_id: string | null }>();
    if (error) return null;
    return data?.active_session_id ?? null;
  } catch {
    return null;
  }
}

"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SITE_URL } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ActionError, runAction } from "@/lib/server/action";
import {
  RESERVED_USERNAMES,
  emailDomainAllowed,
  getAllowedDomains,
  isUsernameTaken,
} from "@/lib/server/auth-helpers";
import { enforceIpRateLimit, enforceRateLimit, resetRateLimit } from "@/lib/security/rate-limit";
import { audit } from "@/lib/security/audit";
import { claimActiveSession } from "@/lib/auth/single-session";
import { isCurrentSessionReplaced } from "@/lib/auth/guards";
import { sendPasswordResetEmail } from "@/lib/email/auth-emails";
import { safeNextPath } from "@/lib/security/redirect";
import {
  RECOVERY_COOKIE,
  RECOVERY_COOKIE_OPTIONS,
  createMemoryClient,
  decodeRecoveryTokens,
} from "@/lib/auth/recovery";
import { username as usernameSchema } from "@/lib/validation/common";
import {
  emailOnlySchema,
  signInSchema,
  signUpSchema,
  updatePasswordSchema,
} from "@/lib/validation/schemas";
import type { ActionResult } from "@/lib/result";

/** Username or email + password. Always the same generic error. */
export async function signIn(input: unknown): Promise<ActionResult<null>> {
  return runAction("signIn", async () => {
    const { identifier, password, next } = signInSchema.parse(input);
    await enforceIpRateLimit("signInIp");
    await enforceRateLimit("signInIdentifier", identifier);

    let email: string | null = null;
    if (identifier.includes("@")) {
      email = identifier.toLowerCase();
    } else {
      const admin = createAdminClient();
      const { data: profile } = await admin
        .from("profiles")
        .select("id")
        .eq("username", identifier.toLowerCase())
        .maybeSingle();
      if (profile) {
        const { data } = await admin.auth.admin.getUserById(profile.id);
        email = data.user?.email ?? null;
      }
    }

    const supabase = await createClient();
    // Unknown usernames still hit Auth with a non-existent address so the
    // response time does not reveal whether the username exists.
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email ?? `no-such-user-${crypto.randomUUID()}@invalid.invalid`,
      password,
    });
    if (error || !data.user) throw new ActionError("INVALID_CREDENTIALS");

    const { data: profile } = await supabase
      .from("profiles")
      .select("is_active")
      .eq("id", data.user.id)
      .maybeSingle();
    if (!profile?.is_active) {
      await supabase.auth.signOut();
      throw new ActionError("INACTIVE");
    }

    await resetRateLimit("signInIdentifier", identifier);
    // One device per account: this sign-in wins, other devices are signed out.
    await claimActiveSession(data.user.id, data.session);
    const cookieStore = await cookies();
    cookieStore.set("pq_post_login_logo", "1", {
      path: "/",
      maxAge: 90,
      sameSite: "lax",
    });
    redirect(safeNextPath(next));
  });
}

/** Email + password sign-up. The DB trigger re-checks username and domain. */
export async function signUp(input: unknown): Promise<ActionResult<{ needsConfirmation: boolean }>> {
  return runAction("signUp", async () => {
    const values = signUpSchema.parse(input);
    await enforceIpRateLimit("signUpIp");

    if (RESERVED_USERNAMES.has(values.username)) throw new ActionError("USERNAME_TAKEN");
    if (!emailDomainAllowed(values.email, await getAllowedDomains())) {
      throw new ActionError("EMAIL_DOMAIN_NOT_ALLOWED");
    }
    if (await isUsernameTaken(values.username)) throw new ActionError("USERNAME_TAKEN");

    const supabase = await createClient();
    const { data, error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        data: { username: values.username, display_name: values.displayName },
        emailRedirectTo: `${SITE_URL}/auth/callback`,
      },
    });
    if (error) {
      // Log the real reason server-side (terminal / Netlify function logs) — never the password.
      console.error("[signUp] Supabase rejected sign-up:", { code: error.code, status: error.status, message: error.message });
      switch (error.code) {
        case "weak_password":
          throw new ActionError("VALIDATION", "Password is too weak (at least 8 characters, with letters and numbers).");
        case "email_address_invalid":
          throw new ActionError("VALIDATION", "This email address can't be used. Please use a real email address.");
        case "over_email_send_rate_limit":
        case "over_request_rate_limit":
          throw new ActionError("RATE_LIMITED", "Too many sign-ups right now. Please try again in a while.");
        case "signup_disabled":
        case "email_provider_disabled":
          throw new ActionError("NOT_ALLOWED", "Sign-up is currently disabled.");
        default:
          // Generic on purpose (e.g. "user already exists"): never reveal whether an email is registered.
          throw new ActionError("SIGNUP_FAILED");
      }
    }
    if (data.session) {
      if (data.user) await claimActiveSession(data.user.id, data.session);
      const cookieStore = await cookies();
      cookieStore.set("pq_post_login_logo", "1", {
        path: "/",
        maxAge: 90,
        sameSite: "lax",
      });
      redirect("/");
    }
    return { needsConfirmation: true };
  });
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  // One session per account, so "local" ends it; it also can't reach a newer
  // session on another device if this one was already replaced.
  await supabase.auth.signOut({ scope: "local" });
  const cookieStore = await cookies();
  cookieStore.delete("pq_post_login_logo");
  redirect("/login");
}

/**
 * Called by the session watcher once /api/session reports this browser's session was
 * replaced by a sign-in elsewhere. Re-checks on the server, then clears only this
 * browser's cookies (never "global", which would sign out the new device too).
 */
export async function endReplacedSession(): Promise<{ signedOut: boolean }> {
  if (!(await isCurrentSessionReplaced())) return { signedOut: false };
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  const cookieStore = await cookies();
  cookieStore.delete("pq_post_login_logo");
  return { signedOut: true };
}

/** Live username availability (debounced on the client). */
export async function checkUsername(value: unknown): Promise<ActionResult<{ available: boolean }>> {
  return runAction("checkUsername", async () => {
    await enforceIpRateLimit("checkUsernameIp");
    const parsed = usernameSchema.safeParse(value);
    if (!parsed.success) return { available: false };
    if (RESERVED_USERNAMES.has(parsed.data)) return { available: false };
    return { available: !(await isUsernameTaken(parsed.data)) };
  });
}

/** Always succeeds (does not reveal whether the email exists). */
export async function requestPasswordReset(input: unknown): Promise<ActionResult<null>> {
  return runAction("requestPasswordReset", async () => {
    const { email } = emailOnlySchema.parse(input);
    await enforceIpRateLimit("passwordResetIp");
    try {
      await enforceRateLimit("passwordResetIdentifier", email);
    } catch {
      return null; // silently drop, same response as success
    }
    try {
      await sendPasswordResetEmail(email);
    } catch (error) {
      // Log only; the response stays the same so it never reveals whether the email exists.
      console.error("[requestPasswordReset] email not sent:", error instanceof Error ? error.message : error);
    }
    return null;
  });
}

/**
 * Set a new password from the reset link. The link's session is kept in the
 * recovery cookie (only sent to /reset-password), not as the normal session:
 * see src/lib/auth/recovery.ts. It must come from a recovery link opened in the
 * last 15 minutes, so a stolen ordinary session cannot change the password
 * without the current one. The user is signed in only once the password is saved.
 */
export async function updatePassword(input: unknown): Promise<ActionResult<null>> {
  return runAction("updatePassword", async () => {
    const { password } = updatePasswordSchema.parse(input);
    const cookieStore = await cookies();
    const expired = () => new ActionError("REAUTH_REQUIRED", "This reset link has expired. Request a new one.");

    const tokens = decodeRecoveryTokens(cookieStore.get(RECOVERY_COOKIE)?.value);
    if (!tokens) throw expired();

    // Work on an in-memory session first, so a failed update signs nobody in.
    const recovery = createMemoryClient();
    const { data: sessionData, error: sessionError } = await recovery.auth.setSession(tokens);
    if (sessionError || !sessionData.session) throw expired();

    const { data: claimsData } = await recovery.auth.getClaims();
    const claims = claimsData?.claims;
    if (!claims?.sub) throw expired();

    const amr = (claims.amr as { method: string; timestamp: number }[] | undefined) ?? [];
    const recentRecovery = amr.some(
      (a) => (a.method === "recovery" || a.method === "otp") && Date.now() / 1000 - a.timestamp < 15 * 60,
    );
    if (!recentRecovery) throw expired();

    const { error } = await recovery.auth.updateUser({ password });
    if (error) {
      throw new ActionError("VALIDATION", error.code === "same_password"
        ? "Choose a password different from your current one."
        : "Password could not be updated.");
    }

    // The password is saved: now sign the user in on this browser.
    const { data: current } = await recovery.auth.getSession();
    const session = current.session ?? sessionData.session;
    const supabase = await createClient();
    await supabase.auth.setSession({ access_token: session.access_token, refresh_token: session.refresh_token });
    cookieStore.delete({ name: RECOVERY_COOKIE, path: RECOVERY_COOKIE_OPTIONS.path });
    await claimActiveSession(claims.sub, session);
    cookieStore.set("pq_post_login_logo", "1", { path: "/", maxAge: 90, sameSite: "lax" });

    await audit({ actorId: claims.sub, action: "password_reset_completed" });
    redirect("/");
  });
}

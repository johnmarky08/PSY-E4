import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { SITE_URL } from "@/lib/env";
import { safeNextPath } from "@/lib/security/redirect";
import {
  SESSION_REPLACED_REASON,
  isSessionReplaced,
  readActiveSessionId,
} from "@/lib/auth/single-session";

/**
 * GET is only used by the page guards to sign out a session that can't be used:
 * a deactivated account, a stale session whose user or profile no longer exists, or a
 * session replaced by a newer sign-in on another device.
 * It re-checks the account first, so a cross-site link can't sign out a healthy user.
 * Regular sign-out uses the signOut action or POST.
 */
export async function GET(request: NextRequest) {
  const next = safeNextPath(request.nextUrl.searchParams.get("next"), "");
  const loginUrl = (error?: string) => {
    const url = new URL("/login", request.url);
    if (error) url.searchParams.set("error", error);
    if (next && next !== "/") url.searchParams.set("next", next);
    return url;
  };

  const supabase = await createClient();
  const [{ data }, { data: claimsData, error: claimsError }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.auth.getClaims(),
  ]);

  const claims = claimsError ? null : claimsData?.claims;
  // Replaced by a newer sign-in on another device. That sign-in revoked this session,
  // so getUser() fails here; compare the still-verifiable JWT with the active session.
  const replaced = claims?.sub
    ? isSessionReplaced(await readActiveSessionId(claims.sub), claims.session_id)
    : false;

  let error: string | undefined;
  if (replaced) {
    error = SESSION_REPLACED_REASON;
  } else if (data.user) {
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("is_active")
      .eq("id", data.user.id)
      .maybeSingle();
    if (
      !profileError &&
      profile?.is_active &&
      claims?.sub === data.user.id
    ) {
      return NextResponse.redirect(new URL(next || "/", request.url));
    }
    if (profile && !profile.is_active) error = "inactive";
    else error = "session";
  } else {
    error = "session";
  }
  // The guards only send a replaced session here after verifying it; if its access
  // token has expired meanwhile the check above can't tell, so keep the clearer notice.
  if (error === "session" && request.nextUrl.searchParams.get("reason") === SESSION_REPLACED_REASON) {
    error = SESSION_REPLACED_REASON;
  }

  // "local" clears this browser's cookies even when the Auth server no longer knows
  // the user. Without that, the proxy would keep treating the stale JWT as signed in.
  // A replaced session must stay "local": "global" would also sign out the new device.
  await supabase.auth.signOut({ scope: error === "inactive" ? "global" : "local" });
  const res = NextResponse.redirect(loginUrl(error));
  res.cookies.delete("pq_post_login_logo");
  return res;
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin || (origin !== new URL(SITE_URL).origin && origin !== request.nextUrl.origin)) {
    return new NextResponse(null, { status: 403 });
  }
  const supabase = await createClient();
  // One session per account, so "local" ends it; it also can't reach a newer
  // session on another device if this one was already replaced.
  await supabase.auth.signOut({ scope: "local" });
  const res = NextResponse.redirect(new URL("/login", request.url), { status: 303 });
  res.cookies.delete("pq_post_login_logo");
  return res;
}

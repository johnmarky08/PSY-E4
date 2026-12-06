import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { SITE_URL } from "@/lib/env";
import { safeNextPath } from "@/lib/security/redirect";

/**
 * GET is only used by the page guards to sign out a session that can't be used:
 * a deactivated account, or a stale session whose user or profile no longer exists.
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

  let error: string | undefined;
  if (data.user) {
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("is_active")
      .eq("id", data.user.id)
      .maybeSingle();
    if (
      !profileError &&
      profile?.is_active &&
      !claimsError &&
      claimsData?.claims?.sub === data.user.id
    ) {
      return NextResponse.redirect(new URL(next || "/", request.url));
    }
    if (profile && !profile.is_active) error = "inactive";
    else error = "session";
  } else {
    error = "session";
  }

  // "local" clears this browser's cookies even when the Auth server no longer knows
  // the user. Without that, the proxy would keep treating the stale JWT as signed in.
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
  await supabase.auth.signOut();
  const res = NextResponse.redirect(new URL("/login", request.url), { status: 303 });
  res.cookies.delete("pq_post_login_logo");
  return res;
}

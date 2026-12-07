import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/security/redirect";
import { claimActiveSession } from "@/lib/auth/single-session";

/**
 * Email-link code exchange (PKCE): sign-up confirmation and password reset.
 * Redirects to `next` (same-site paths only) or to /login with an error.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const origin = url.origin;
  const next = safeNextPath(url.searchParams.get("next"));
  const errorDescription = url.searchParams.get("error_description") ?? url.searchParams.get("error");

  if (errorDescription) {
    return NextResponse.redirect(`${origin}/login?error=link`);
  }

  const code = url.searchParams.get("code");
  if (!code) return NextResponse.redirect(`${origin}/login?error=link`);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return NextResponse.redirect(`${origin}/login?error=link`);

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_active")
    .eq("id", data.user.id)
    .maybeSingle();
  if (!profile?.is_active) {
    await supabase.auth.signOut();
    return NextResponse.redirect(`${origin}/login?error=inactive`);
  }
  await claimActiveSession(data.user.id, data.session);
  const res = NextResponse.redirect(`${origin}${next}`);
  if (!next.startsWith("/reset-password")) {
    res.cookies.set("pq_post_login_logo", "1", {
      path: "/",
      maxAge: 90,
      sameSite: "lax",
    });
  }
  return res;
}

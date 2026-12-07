import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/security/redirect";
import { claimActiveSession } from "@/lib/auth/single-session";
import {
  RECOVERY_COOKIE,
  RECOVERY_COOKIE_OPTIONS,
  createMemoryClient,
  encodeRecoveryTokens,
} from "@/lib/auth/recovery";

const ALLOWED_TYPES: EmailOtpType[] = ["recovery", "email", "signup", "invite", "magiclink", "email_change"];

/**
 * Landing page for links in emails we send ourselves (Nodemailer):
 * verifies the one-time token hash, then redirects to `next` (same-site paths only).
 *
 * Password-reset links do not sign the user in: see src/lib/auth/recovery.ts.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const origin = url.origin;
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const next = safeNextPath(url.searchParams.get("next"));

  if (!tokenHash || !type || !ALLOWED_TYPES.includes(type)) {
    return NextResponse.redirect(`${origin}/login?error=link`);
  }

  if (type === "recovery") return confirmRecovery(origin, tokenHash);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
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

  const res = NextResponse.redirect(`${origin}${next.startsWith("/reset-password") ? "/" : next}`);
  res.cookies.set("pq_post_login_logo", "1", { path: "/", maxAge: 90, sameSite: "lax" });
  return res;
}

/** Verify a reset link and hand its session to /reset-password only. */
async function confirmRecovery(origin: string, tokenHash: string) {
  const supabase = createMemoryClient();
  const { data, error } = await supabase.auth.verifyOtp({ type: "recovery", token_hash: tokenHash });
  if (error || !data.user || !data.session) return NextResponse.redirect(`${origin}/login?error=link`);

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_active")
    .eq("id", data.user.id)
    .maybeSingle();
  if (!profile?.is_active) {
    await supabase.auth.signOut();
    return NextResponse.redirect(`${origin}/login?error=inactive`);
  }

  const res = NextResponse.redirect(`${origin}/reset-password`);
  res.cookies.set(
    RECOVERY_COOKIE,
    encodeRecoveryTokens({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    }),
    RECOVERY_COOKIE_OPTIONS,
  );
  return res;
}

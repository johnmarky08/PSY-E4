import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { IS_PRODUCTION, IS_SUPABASE_CONFIGURED, SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/env";

/**
 * Signing in is optional (guest mode): only these need an account. Everything else is
 * open to guests, whose progress stays on their device. Admin pages 404 for
 * non-admins in their own guard; sending guests to /login first is just friendlier.
 */
const ACCOUNT_PREFIXES = ["/account", "/admin", "/onboarding"];
/** Guest-only pages: signed-in users are sent home. */
const GUEST_ONLY = ["/login", "/signup", "/forgot-password"];

function matches(pathname: string, prefixes: string[]) {
  return prefixes.some((p) =>
    p.endsWith("/") ? pathname.startsWith(p) : pathname === p || pathname.startsWith(`${p}/`),
  );
}

/**
 * Refreshes the Supabase session cookie on every request and performs the
 * coarse auth redirects. This is a UX guard only: RLS and the guards in
 * layouts / Server Actions are the real security boundary.
 */
export async function updateSession(request: NextRequest) {
  if (!IS_PRODUCTION && !IS_SUPABASE_CONFIGURED) {
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookieOptions: { sameSite: "lax", secure: IS_PRODUCTION, path: "/" },
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
      },
    },
  });

  // getClaims() verifies the JWT (and refreshes it when needed). Do not put
  // code between createServerClient and this call.
  const { data } = await supabase.auth.getClaims();
  const isSignedIn = Boolean(data?.claims?.sub);

  const { pathname, search } = request.nextUrl;

  if (pathname.startsWith("/api/")) return response; // route handlers do their own checks

  if (!isSignedIn && matches(pathname, ACCOUNT_PREFIXES)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    if (pathname !== "/") url.searchParams.set("next", pathname + search);
    return redirectWithCookies(url, response);
  }

  if (isSignedIn && matches(pathname, GUEST_ONLY)) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return redirectWithCookies(url, response);
  }

  return response;
}

function redirectWithCookies(url: URL, from: NextResponse) {
  const redirect = NextResponse.redirect(url);
  for (const cookie of from.cookies.getAll()) redirect.cookies.set(cookie);
  return redirect;
}

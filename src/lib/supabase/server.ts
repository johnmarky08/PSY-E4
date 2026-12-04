import "server-only";

import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { IS_PRODUCTION, SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/env";

/**
 * Cookie-bound server client: acts as the signed-in user, so RLS applies.
 * Use it for every read in Server Components and for admin writes that RLS allows.
 */
export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookieOptions: { sameSite: "lax", secure: IS_PRODUCTION, path: "/" },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component: cookies are read-only there.
          // The proxy refreshes the session cookie, so this is safe to ignore.
        }
      },
    },
  });
}

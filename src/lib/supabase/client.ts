import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/env";

/**
 * Browser client (anon key + the user's session cookie). RLS applies.
 * Used only for Storage uploads and flashcard/reading progress reads in the
 * browser. Never use it for anything that needs to be trusted.
 */
export function createClient() {
  return createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}

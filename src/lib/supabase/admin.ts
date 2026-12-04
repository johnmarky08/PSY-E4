import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "@/lib/env";

// Untyped on purpose until `npm run db:types` generates src/types/database.ts.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AdminClient = SupabaseClient<any, "public", any>;

let cached: AdminClient | null = null;

/**
 * Service-role client. BYPASSES RLS.
 * Only call it from Server Actions / server code AFTER the caller has been
 * checked with requireUser() / requireAdmin() (and ownership, where relevant).
 * Never pass IDs or scores from the client straight into it without re-reading.
 */
export function createAdminClient(): AdminClient {
  if (cached) return cached;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("Missing environment variable SUPABASE_SERVICE_ROLE_KEY");
  cached = createClient(SUPABASE_URL, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  }) as AdminClient;
  return cached;
}

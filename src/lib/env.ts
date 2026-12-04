// Public env values. NEXT_PUBLIC_* must be referenced literally so Next.js can inline them.
export const IS_PRODUCTION = process.env.NODE_ENV === "production";

function requiredInProd(name: string, value: string | undefined, devFallback: string): string {
  if (!value) {
    if (IS_PRODUCTION) throw new Error(`Missing environment variable ${name}`);
    return devFallback;
  }
  return value;
}

const rawSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const rawSupabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const SUPABASE_URL = requiredInProd(
  "NEXT_PUBLIC_SUPABASE_URL",
  rawSupabaseUrl,
  "http://localhost:54321",
);
export const SUPABASE_ANON_KEY = requiredInProd(
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  rawSupabaseAnonKey,
  "dev-preview-anon-key",
);

/**
 * True only when real Supabase project credentials are configured (not missing
 * and not example/placeholder values). In production builds, auth & RLS are
 * always strictly enforced regardless.
 */
export const IS_SUPABASE_CONFIGURED =
  Boolean(rawSupabaseUrl && rawSupabaseAnonKey) &&
  !rawSupabaseUrl!.includes("YOUR-PROJECT-REF") &&
  !rawSupabaseUrl!.includes("example.supabase.co") &&
  rawSupabaseAnonKey !== "your-anon-or-publishable-key" &&
  rawSupabaseAnonKey !== "ci-placeholder";

/** Base URL for email-confirmation and password-reset links (no trailing slash). */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");

export const APP_TIMEZONE = process.env.APP_TIMEZONE ?? "Asia/Manila";

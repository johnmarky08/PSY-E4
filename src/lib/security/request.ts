import "server-only";

import { createHash } from "node:crypto";
import { headers } from "next/headers";

/**
 * Best-effort client IP, read from the header the host's edge sets:
 * - Vercel (`VERCEL=1` at runtime): `x-vercel-forwarded-for` / `x-real-ip`, which
 *   Vercel overwrites. The Netlify header is ignored there, because Vercel passes
 *   it through from the client and it could be forged.
 * - Netlify: `x-nf-client-connection-ip`, set by the edge, not spoofable.
 * The remaining fallbacks are for local dev / other hosts, where X-Forwarded-For
 * can be forged (rate limits keyed on the identifier still apply in that case).
 */
export async function getClientIp(): Promise<string> {
  const h = await headers();
  const ip =
    (process.env.VERCEL
      ? (h.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip"))
      : (h.get("x-nf-client-connection-ip") ??
        h.get("x-real-ip") ??
        h.get("x-forwarded-for")?.split(",")[0]?.trim())) ?? "unknown";
  return ip.slice(0, 64);
}

/** One-way hash so rate-limit keys and logs never contain raw IPs/emails. */
export function hashValue(value: string): string {
  const pepper = process.env.SUPABASE_SERVICE_ROLE_KEY?.slice(-16) ?? "";
  return createHash("sha256").update(`${pepper}:${value}`).digest("hex").slice(0, 32);
}

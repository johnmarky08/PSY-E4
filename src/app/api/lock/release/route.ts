import { NextResponse, type NextRequest } from "next/server";
import { SITE_URL } from "@/lib/env";
import { getAuthContext } from "@/lib/auth/guards";
import { enforceIpRateLimit } from "@/lib/security/rate-limit";
import { uuid } from "@/lib/validation/common";

/**
 * navigator.sendBeacon target: releases the caller's own edit lock when the
 * editor tab closes. Server Actions can't receive beacons, hence a route.
 * CSRF: requires a same-origin Origin header (session cookies are SameSite=Lax,
 * so cross-site POSTs carry no session anyway). It can only release a lock the
 * caller holds, so the impact is minimal by design.
 */
export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  const allowed = new Set([new URL(SITE_URL).origin, request.nextUrl.origin]);
  if (!origin || !allowed.has(origin)) return new NextResponse(null, { status: 403 });

  try {
    await enforceIpRateLimit("lockBeaconIp");
  } catch {
    return new NextResponse(null, { status: 429 });
  }

  const body = (await request.text()).slice(0, 100).trim();
  const parsed = uuid.safeParse(body);
  if (!parsed.success) return new NextResponse(null, { status: 400 });

  const ctx = await getAuthContext();
  if (!ctx || ctx.profile.role !== "admin" || !ctx.profile.is_active) {
    return new NextResponse(null, { status: 204 });
  }
  await ctx.supabase
    .from("modules")
    .update({ editing_by: null, editing_heartbeat_at: null })
    .eq("id", parsed.data)
    .eq("editing_by", ctx.user.id);
  return new NextResponse(null, { status: 204 });
}

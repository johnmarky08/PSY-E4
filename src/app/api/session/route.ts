import { NextResponse } from "next/server";
import { getAuthContext, isCurrentSessionReplaced } from "@/lib/auth/guards";

export type SessionStatus = "active" | "replaced" | "signed_out";

/**
 * Polled by the session watcher so a device whose session was replaced by a newer
 * sign-in elsewhere finds out (and shows the notice) without having to navigate.
 * Read-only and about the caller's own session only, so it needs no CSRF check.
 */
export async function GET() {
  let status: SessionStatus = "signed_out";
  if (await isCurrentSessionReplaced()) status = "replaced";
  else if (await getAuthContext()) status = "active";

  return NextResponse.json(
    { status },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}

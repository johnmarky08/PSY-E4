import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { getClientIp, hashValue } from "./request";

type AuditEntry = {
  actorId?: string | null;
  action: string;
  target?: string | null;
  details?: Record<string, unknown>;
};

/**
 * Append a security event to public.audit_log (admins can read it).
 * Never throws: logging must not break the action that triggered it.
 * Do not put secrets, passwords or raw emails in `details`.
 */
export async function audit(entry: AuditEntry): Promise<void> {
  try {
    const ip = await getClientIp().catch(() => "unknown");
    const { error } = await createAdminClient()
      .from("audit_log")
      .insert({
        actor_id: entry.actorId ?? null,
        action: entry.action.slice(0, 60),
        target: entry.target?.slice(0, 200) ?? null,
        details: entry.details ?? {},
        ip_hash: hashValue(ip),
      });
    if (error) console.error("[audit] insert failed", error.message);
  } catch (err) {
    console.error("[audit] failed", err);
  }
}

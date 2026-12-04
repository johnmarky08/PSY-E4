"use server";

import { requireAdmin } from "@/lib/auth/guards";
import { check, runAction } from "@/lib/server/action";
import { uuid } from "@/lib/validation/common";
import type { ActionResult } from "@/lib/result";

const STALE_MS = 2 * 60 * 1000;

type LockState = { held: true } | { held: false; editingBy: string | null; displayName: string | null };

async function lockHolder(ctx: Awaited<ReturnType<typeof requireAdmin>>, moduleId: string): Promise<LockState> {
  const { data } = await ctx.supabase
    .from("modules")
    .select("editing_by, editor:profiles!modules_editing_by_fkey(display_name)")
    .eq("id", moduleId)
    .maybeSingle();
  const editor = data?.editor as { display_name: string } | { display_name: string }[] | null | undefined;
  const name = Array.isArray(editor) ? editor[0]?.display_name : editor?.display_name;
  return { held: false, editingBy: data?.editing_by ?? null, displayName: name ?? null };
}

/** Claim the lock if free, mine, or stale (2 min without heartbeat). */
export async function claimEditLock(moduleId: unknown): Promise<ActionResult<LockState>> {
  return runAction("claimEditLock", async () => {
    const ctx = await requireAdmin();
    const id = uuid.parse(moduleId);
    const staleBefore = new Date(Date.now() - STALE_MS).toISOString();
    const rows = check(
      await ctx.supabase
        .from("modules")
        .update({ editing_by: ctx.user.id, editing_heartbeat_at: new Date().toISOString() })
        .eq("id", id)
        // ctx.user.id is a server-verified UUID and staleBefore is server-generated: no injection surface
        .or(`editing_by.is.null,editing_by.eq.${ctx.user.id},editing_heartbeat_at.lt.${staleBefore}`)
        .select("id"),
    ) as { id: string }[];
    if (rows.length > 0) return { held: true } as const;
    return lockHolder(ctx, id);
  });
}

/** Every 30 s while the editor tab is visible. Returns held:false if the lock was taken over. */
export async function heartbeat(moduleId: unknown): Promise<ActionResult<LockState>> {
  return runAction("heartbeat", async () => {
    const ctx = await requireAdmin();
    const id = uuid.parse(moduleId);
    const rows = check(
      await ctx.supabase
        .from("modules")
        .update({ editing_heartbeat_at: new Date().toISOString() })
        .eq("id", id)
        .eq("editing_by", ctx.user.id)
        .select("id"),
    ) as { id: string }[];
    if (rows.length > 0) return { held: true } as const;
    return lockHolder(ctx, id);
  });
}

export async function takeOverLock(moduleId: unknown): Promise<ActionResult<LockState>> {
  return runAction("takeOverLock", async () => {
    const ctx = await requireAdmin();
    const id = uuid.parse(moduleId);
    check(
      await ctx.supabase
        .from("modules")
        .update({ editing_by: ctx.user.id, editing_heartbeat_at: new Date().toISOString() })
        .eq("id", id),
    );
    return { held: true } as const;
  });
}

export async function releaseLock(moduleId: unknown): Promise<ActionResult<null>> {
  return runAction("releaseLock", async () => {
    const ctx = await requireAdmin();
    const id = uuid.parse(moduleId);
    check(
      await ctx.supabase
        .from("modules")
        .update({ editing_by: null, editing_heartbeat_at: null })
        .eq("id", id)
        .eq("editing_by", ctx.user.id),
    );
    return null;
  });
}

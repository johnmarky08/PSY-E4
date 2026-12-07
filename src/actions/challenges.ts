"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guards";
import { ActionError, check, runAction } from "@/lib/server/action";
import { audit } from "@/lib/security/audit";
import { uuid } from "@/lib/validation/common";
import { challengeSchema } from "@/lib/validation/schemas";
import type { ActionResult } from "@/lib/result";

const revalidateChallenges = () => {
  revalidatePath("/admin/challenges");
  revalidatePath("/challenge");
  revalidatePath("/challenge/leaderboard");
};

async function saveChallenge(input: unknown, requireId: boolean): Promise<{ id: string }> {
  const ctx = await requireAdmin();
  const v = challengeSchema.parse(input);
  if (requireId && !v.id) throw new ActionError("VALIDATION", "Missing challenge id.");

  const { data: mods } = await ctx.supabase.from("modules").select("id").in("id", v.moduleIds).is("deleted_at", null);
  if ((mods ?? []).length !== new Set(v.moduleIds).size) throw new ActionError("VALIDATION", "One or more modules don't exist.");

  const values = {
    title: v.title,
    description: v.description,
    question_types: Array.from(new Set(v.questionTypes)),
    question_count: v.questionCount,
    time_limit_seconds: v.timeLimitSeconds,
    is_active: v.isActive,
    ...(v.startsAt ? { starts_at: v.startsAt } : {}),
    ends_at: v.endsAt ?? null,
  };
  const row = check(
    v.id
      ? await ctx.supabase.from("challenges").update(values).eq("id", v.id).select("id").single()
      : await ctx.supabase.from("challenges").insert({ ...values, created_by: ctx.user.id }).select("id").single(),
  ) as { id: string };

  check(await ctx.supabase.from("challenge_modules").delete().eq("challenge_id", row.id));
  check(
    await ctx.supabase
      .from("challenge_modules")
      .insert(Array.from(new Set(v.moduleIds)).map((module_id) => ({ challenge_id: row.id, module_id }))),
  );
  await audit({ actorId: ctx.user.id, action: v.id ? "challenge_updated" : "challenge_created", target: row.id, details: { title: v.title } });
  revalidateChallenges();
  return row;
}

export async function createChallenge(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction("createChallenge", () => saveChallenge(input, false));
}

export async function updateChallenge(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction("updateChallenge", () => saveChallenge(input, true));
}

export async function updateChallengeTimer(input: unknown): Promise<ActionResult<null>> {
  return runAction("updateChallengeTimer", async () => {
    const ctx = await requireAdmin();
    const { id, timeLimitSeconds } = z.object({
      id: uuid,
      timeLimitSeconds: z.number().int().min(60).max(3600),
    }).parse(input);
    const row = check(
      await ctx.supabase
        .from("challenges")
        .update({ time_limit_seconds: timeLimitSeconds })
        .eq("id", id)
        .select("id, title")
        .maybeSingle(),
    ) as { id: string; title: string } | null;
    if (!row) throw new ActionError("NOT_FOUND");
    await audit({ actorId: ctx.user.id, action: "challenge_timer_updated", target: id, details: { title: row.title, timeLimitSeconds } });
    revalidateChallenges();
    return null;
  });
}

export async function setChallengeActive(input: unknown): Promise<ActionResult<null>> {
  return runAction("setChallengeActive", async () => {
    const ctx = await requireAdmin();
    const { id, active } = z.object({ id: uuid, active: z.boolean() }).parse(input);
    const row = check(
      await ctx.supabase.from("challenges").update({ is_active: active }).eq("id", id).select("id, title").maybeSingle(),
    ) as { id: string; title: string } | null;
    if (!row) throw new ActionError("NOT_FOUND");
    await audit({ actorId: ctx.user.id, action: active ? "challenge_activated" : "challenge_paused", target: id, details: { title: row.title } });
    revalidateChallenges();
    return null;
  });
}

/** Deleting a challenge also deletes its attempts (and their leaderboard entries). */
export async function deleteChallenge(challengeId: unknown): Promise<ActionResult<null>> {
  return runAction("deleteChallenge", async () => {
    const ctx = await requireAdmin();
    const id = uuid.parse(challengeId);
    const row = check(await ctx.supabase.from("challenges").delete().eq("id", id).select("id, title").maybeSingle()) as { id: string; title: string } | null;
    if (!row) throw new ActionError("NOT_FOUND");
    await audit({ actorId: ctx.user.id, action: "challenge_deleted", target: id, details: { title: row.title } });
    revalidateChallenges();
    return null;
  });
}

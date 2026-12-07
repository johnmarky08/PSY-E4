"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/guards";
import { runAction } from "@/lib/server/action";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { uuid } from "@/lib/validation/common";
import type { ActionResult } from "@/lib/result";

/**
 * Brings a guest's device progress into their account right after they sign in:
 * reading progress (high-water mark per module) and flashcard boxes (the most recently
 * reviewed wins). Quiz and challenge attempts never carry over, so nothing a guest did
 * can reach the leaderboard. Only content the account can see is accepted (RLS reads),
 * and only the account's own rows are written.
 */
const importSchema = z.object({
  reading: z
    .array(
      z.object({
        moduleId: uuid,
        percent: z.number().int().min(0).max(100),
        lastSectionId: uuid.nullable(),
        completedAt: z.iso.datetime({ offset: true }).nullable(),
      }),
    )
    .max(300),
  flashcards: z
    .array(
      z.object({
        key: z.string().regex(/^[tm]:[0-9a-f-]{36}$/i),
        box: z.number().int().min(1).max(5),
        nextReviewAt: z.iso.datetime({ offset: true }),
        lastReviewedAt: z.iso.datetime({ offset: true }),
        reviewCount: z.number().int().min(0).max(100_000),
      }),
    )
    .max(5000),
});

export async function importGuestProgress(
  input: unknown,
): Promise<ActionResult<{ reading: number; flashcards: number }>> {
  return runAction("importGuestProgress", async () => {
    const { supabase, user } = await requireUser();
    await enforceRateLimit("importGuestProgressUser", user.id);
    const { reading, flashcards } = importSchema.parse(input);
    let readingCount = 0;
    let flashcardCount = 0;

    // ---------------------------------------------------------------- reading
    if (reading.length > 0) {
      const moduleIds = Array.from(new Set(reading.map((r) => r.moduleId)));
      const [{ data: visibleModules }, { data: sections }, { data: existing }] = await Promise.all([
        supabase.from("modules").select("id").in("id", moduleIds).eq("status", "published").is("deleted_at", null),
        supabase.from("sections").select("id, module_id").in("module_id", moduleIds).is("deleted_at", null),
        supabase
          .from("reading_progress")
          .select("module_id, percent, last_section_id, completed_at")
          .eq("user_id", user.id)
          .in("module_id", moduleIds),
      ]);
      const visible = new Set((visibleModules ?? []).map((m) => m.id as string));
      const sectionModule = new Map((sections ?? []).map((s) => [s.id as string, s.module_id as string]));
      const current = new Map((existing ?? []).map((r) => [r.module_id as string, r]));

      const rows = reading
        .filter((r) => visible.has(r.moduleId))
        .map((r) => {
          const prev = current.get(r.moduleId);
          const lastSectionId =
            r.lastSectionId && sectionModule.get(r.lastSectionId) === r.moduleId ? r.lastSectionId : null;
          // Same high-water mark rule as saveReadingProgress.
          const guestAhead = r.percent > (prev?.percent ?? -1);
          const percent = Math.max(r.percent, prev?.percent ?? 0);
          return {
            user_id: user.id,
            module_id: r.moduleId,
            percent,
            last_section_id: guestAhead ? (lastSectionId ?? prev?.last_section_id ?? null) : (prev?.last_section_id ?? lastSectionId),
            completed_at:
              prev?.completed_at ?? (percent === 100 ? (r.completedAt ?? new Date().toISOString()) : null),
          };
        });
      if (rows.length > 0) {
        const { error } = await supabase.from("reading_progress").upsert(rows, { onConflict: "user_id,module_id" });
        if (!error) readingCount = rows.length;
        else console.error("[importGuestProgress] reading:", error.message);
      }
    }

    // ---------------------------------------------------------------- flashcards
    if (flashcards.length > 0) {
      const termIds = flashcards.filter((f) => f.key.startsWith("t:")).map((f) => f.key.slice(2));
      const manualIds = flashcards.filter((f) => f.key.startsWith("m:")).map((f) => f.key.slice(2));
      const [{ data: terms }, { data: manual }, { data: existing }] = await Promise.all([
        termIds.length
          ? supabase.from("key_terms").select("id").in("id", termIds)
          : Promise.resolve({ data: [] as { id: string }[] }),
        manualIds.length
          ? supabase.from("manual_flashcards").select("id").in("id", manualIds)
          : Promise.resolve({ data: [] as { id: string }[] }),
        supabase
          .from("flashcard_progress")
          .select("id, key_term_id, manual_flashcard_id, last_reviewed_at")
          .eq("user_id", user.id),
      ]);
      const visibleKeys = new Set([
        ...(terms ?? []).map((t) => `t:${t.id}`),
        ...(manual ?? []).map((m) => `m:${m.id}`),
      ]);
      const existingByKey = new Map(
        (existing ?? []).map((row) => [
          row.key_term_id ? `t:${row.key_term_id}` : `m:${row.manual_flashcard_id}`,
          row as { id: string; last_reviewed_at: string | null },
        ]),
      );

      const inserts: Record<string, unknown>[] = [];
      const updates: { id: string; values: Record<string, unknown> }[] = [];
      for (const card of flashcards) {
        if (!visibleKeys.has(card.key)) continue;
        const values = {
          box: card.box,
          next_review_at: card.nextReviewAt,
          last_reviewed_at: card.lastReviewedAt,
          review_count: card.reviewCount,
        };
        const prev = existingByKey.get(card.key);
        if (!prev) {
          const column = card.key.startsWith("t:") ? "key_term_id" : "manual_flashcard_id";
          inserts.push({ user_id: user.id, [column]: card.key.slice(2), ...values });
        } else if (!prev.last_reviewed_at || Date.parse(card.lastReviewedAt) > Date.parse(prev.last_reviewed_at)) {
          updates.push({ id: prev.id, values });
        }
      }

      if (inserts.length > 0) {
        const { error } = await supabase.from("flashcard_progress").insert(inserts);
        if (!error) flashcardCount += inserts.length;
        else console.error("[importGuestProgress] flashcards:", error.message);
      }
      for (const u of updates) {
        const { error } = await supabase
          .from("flashcard_progress")
          .update(u.values)
          .eq("id", u.id)
          .eq("user_id", user.id);
        if (!error) flashcardCount += 1;
      }
    }

    if (readingCount + flashcardCount > 0) revalidatePath("/", "layout");
    return { reading: readingCount, flashcards: flashcardCount };
  });
}

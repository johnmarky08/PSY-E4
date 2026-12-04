"use server";

import { requireUser } from "@/lib/auth/guards";
import { ActionError, check, runAction } from "@/lib/server/action";
import { nextReview } from "@/lib/flashcards/leitner";
import { readingProgressSchema, reviewFlashcardSchema } from "@/lib/validation/schemas";
import type { ActionResult } from "@/lib/result";

/**
 * Upsert reading progress. The section's index and the total are recomputed
 * on the server from the visible sections (client numbers are ignored).
 */
export async function saveReadingProgress(input: unknown): Promise<ActionResult<{ percent: number }>> {
  return runAction("saveReadingProgress", async () => {
    const { supabase, user } = await requireUser();
    const { moduleId, sectionId } = readingProgressSchema.parse(input);

    const { data: sections } = await supabase
      .from("sections")
      .select("id")
      .eq("module_id", moduleId)
      .is("deleted_at", null)
      .order("position");
    const ids = (sections ?? []).map((s) => s.id as string);
    const index = ids.indexOf(sectionId);
    if (index === -1) throw new ActionError("NOT_FOUND"); // not visible to this user
    const percent = Math.min(100, Math.round(((index + 1) / ids.length) * 100));

    const { data: existing } = await supabase
      .from("reading_progress")
      .select("completed_at")
      .eq("user_id", user.id)
      .eq("module_id", moduleId)
      .maybeSingle();
    const completed_at = existing?.completed_at ?? (percent === 100 ? new Date().toISOString() : null);

    check(
      await supabase.from("reading_progress").upsert(
        { user_id: user.id, module_id: moduleId, last_section_id: sectionId, percent, completed_at },
        { onConflict: "user_id,module_id" },
      ),
    );
    return { percent };
  });
}

/** Leitner review. Progress has no effect on scores, so the user's own client writes are fine (RLS: own rows). */
export async function reviewFlashcard(input: unknown): Promise<ActionResult<{ box: number; nextReviewAt: string }>> {
  return runAction("reviewFlashcard", async () => {
    const { supabase, user } = await requireUser();
    const { keyTermId, manualFlashcardId, result } = reviewFlashcardSchema.parse(input);
    const column = keyTermId ? "key_term_id" : "manual_flashcard_id";
    const cardId = (keyTermId ?? manualFlashcardId) as string;

    // The card must be visible to this user (RLS filters disabled terms and unpublished modules).
    const { data: card } = await supabase
      .from(keyTermId ? "key_terms" : "manual_flashcards")
      .select("id")
      .eq("id", cardId)
      .maybeSingle();
    if (!card) throw new ActionError("NOT_FOUND");

    const { data: existing } = await supabase
      .from("flashcard_progress")
      .select("id, box, review_count")
      .eq("user_id", user.id)
      .eq(column, cardId)
      .maybeSingle();

    const { box, nextReviewAt } = nextReview(existing?.box ?? 1, result);
    const values = {
      box,
      next_review_at: nextReviewAt.toISOString(),
      last_reviewed_at: new Date().toISOString(),
      review_count: (existing?.review_count ?? 0) + 1,
    };

    if (existing) {
      check(await supabase.from("flashcard_progress").update(values).eq("id", existing.id));
    } else {
      const { error } = await supabase.from("flashcard_progress").insert({ user_id: user.id, [column]: cardId, ...values });
      if (error?.code === "23505") {
        // concurrent first review: fall back to update
        check(await supabase.from("flashcard_progress").update(values).eq("user_id", user.id).eq(column, cardId));
      } else if (error) {
        throw new ActionError("INTERNAL");
      }
    }
    return { box, nextReviewAt: values.next_review_at };
  });
}

"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/guards";
import { ActionError, check, runAction } from "@/lib/server/action";
import { nextReview, type UserFlashcardType } from "@/lib/flashcards/leitner";
import {
  createUserFlashcardSchema,
  deleteUserFlashcardSchema,
  readingProgressSchema,
  reviewFlashcardSchema,
} from "@/lib/validation/schemas";
import type { ActionResult } from "@/lib/result";

/** Create a private student flashcard; optional module assignment only organizes the owner's deck. */
export async function createUserFlashcard(
  input: unknown,
): Promise<
  ActionResult<{
    id: string;
    module_id: string | null;
    card_type: UserFlashcardType;
    front: string;
    back: string;
    choices: string[];
    explanation: string | null;
    box: null;
    next_review_at: null;
    created_at: string;
  }>
> {
  return runAction("createUserFlashcard", async () => {
    const { supabase, user } = await requireUser();
    const value = createUserFlashcardSchema.parse(input);

    if (value.moduleId) {
      const { data: visibleModule } = await supabase
        .from("modules")
        .select("id")
        .eq("id", value.moduleId)
        .eq("status", "published")
        .is("deleted_at", null)
        .maybeSingle();
      if (!visibleModule) throw new ActionError("NOT_FOUND");
    }

    const row = check(
      await supabase
        .from("user_flashcards")
        .insert({
          user_id: user.id,
          module_id: value.moduleId,
          card_type: value.cardType,
          front: value.front,
          back: value.back,
          choices: value.choices,
          explanation: value.explanation,
        })
        .select("id, module_id, card_type, front, back, choices, explanation, box, next_review_at, created_at")
        .single(),
    );
    if (!row) throw new ActionError("INTERNAL");

    revalidatePath("/practice/flashcards");
    return {
      id: row.id,
      module_id: row.module_id,
      card_type: row.card_type as UserFlashcardType,
      front: row.front,
      back: row.back,
      choices: row.choices,
      explanation: row.explanation,
      box: null,
      next_review_at: null,
      created_at: row.created_at,
    };
  });
}

/** Delete one private card, scoped to its owner even when called outside the UI. */
export async function deleteUserFlashcard(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction("deleteUserFlashcard", async () => {
    const { supabase, user } = await requireUser();
    const { id } = deleteUserFlashcardSchema.parse(input);
    const { data: deleted } = await supabase
      .from("user_flashcards")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id)
      .select("id")
      .maybeSingle();
    if (!deleted) throw new ActionError("NOT_FOUND");
    revalidatePath("/practice/flashcards");
    return { id: deleted.id };
  });
}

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
    const reachedPercent = Math.min(100, Math.round(((index + 1) / ids.length) * 100));

    const { data: existing } = await supabase
      .from("reading_progress")
      .select("percent, completed_at")
      .eq("user_id", user.id)
      .eq("module_id", moduleId)
      .maybeSingle();
    // Progress is a high-water mark: reading or navigating backward should not
    // erase sections the learner already reached.
    const percent = Math.max(reachedPercent, existing?.percent ?? 0);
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
    const { keyTermId, manualFlashcardId, personalFlashcardId, result } =
      reviewFlashcardSchema.parse(input);

    if (personalFlashcardId) {
      const { data: card } = await supabase
        .from("user_flashcards")
        .select("id, box, review_count")
        .eq("id", personalFlashcardId)
        .eq("user_id", user.id)
        .maybeSingle();
      if (!card) throw new ActionError("NOT_FOUND");

      const { box, nextReviewAt } = nextReview(card.box ?? 1, result);
      const nextReviewIso = nextReviewAt.toISOString();
      check(
        await supabase
          .from("user_flashcards")
          .update({
            box,
            next_review_at: nextReviewIso,
            last_reviewed_at: new Date().toISOString(),
            review_count: (card.review_count ?? 0) + 1,
          })
          .eq("id", personalFlashcardId)
          .eq("user_id", user.id),
      );
      revalidatePath("/", "layout");
      return { box, nextReviewAt: nextReviewIso };
    }

    const column = keyTermId ? "key_term_id" : "manual_flashcard_id";
    const cardId = (keyTermId ?? manualFlashcardId) as string;

    // RLS filters disabled terms and unpublished modules from the public card set.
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
    revalidatePath("/", "layout");
    return { box, nextReviewAt: values.next_review_at };
  });
}

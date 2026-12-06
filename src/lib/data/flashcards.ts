import "server-only";

import { cache } from "react";
import type { AuthContext } from "@/lib/auth/guards";
import { orderDeck, type DeckCard } from "@/lib/flashcards/leitner";

/**
 * Build a Leitner deck for the selected (visible) modules: enabled key terms
 * (front = term, back = definition or sentence) plus manual flashcards,
 * following each module's question_mix. RLS limits everything to visible content.
 */
export async function getDeck(
  ctx: AuthContext,
  moduleIds: string[],
  opts: { reviewAll?: boolean; stillLearningOnly?: boolean } = {},
): Promise<DeckCard[]> {
  if (moduleIds.length === 0) return [];
  const { data: modules } = await ctx.supabase
    .from("modules")
    .select("id, question_mix")
    .in("id", moduleIds.slice(0, 50))
    .eq("status", "published")
    .is("deleted_at", null);
  const autoIds = (modules ?? []).filter((m) => m.question_mix !== "manual_only").map((m) => m.id as string);
  const manualIds = (modules ?? []).filter((m) => m.question_mix !== "auto_only").map((m) => m.id as string);

  const [terms, manual, progress] = await Promise.all([
    autoIds.length
      ? ctx.supabase.from("key_terms").select("id, module_id, term, definition, sentence").in("module_id", autoIds).eq("is_enabled", true)
      : Promise.resolve({ data: [] as Record<string, unknown>[] }),
    manualIds.length
      ? ctx.supabase
          .from("manual_flashcards")
          .select("id, module_id, front, back, front_image_path, back_image_path, position")
          .in("module_id", manualIds)
          .order("position")
      : Promise.resolve({ data: [] as Record<string, unknown>[] }),
    ctx.supabase.from("flashcard_progress").select("key_term_id, manual_flashcard_id, box, next_review_at").eq("user_id", ctx.user.id),
  ]);

  const prog = new Map<string, { box: number; next_review_at: string }>();
  for (const p of progress.data ?? []) {
    if (p.key_term_id) prog.set(`t:${p.key_term_id}`, p);
    if (p.manual_flashcard_id) prog.set(`m:${p.manual_flashcard_id}`, p);
  }

  const cards: DeckCard[] = [];
  for (const t of (terms.data ?? []) as { id: string; module_id: string; term: string; definition: string | null; sentence: string | null }[]) {
    const key = `t:${t.id}`;
    cards.push({
      key,
      key_term_id: t.id,
      manual_flashcard_id: null,
      module_id: t.module_id,
      front: t.term,
      back: t.definition ?? t.sentence ?? "",
      front_image_path: null,
      back_image_path: null,
      box: prog.get(key)?.box ?? null,
      next_review_at: prog.get(key)?.next_review_at ?? null,
    });
  }
  for (const f of (manual.data ?? []) as {
    id: string; module_id: string; front: string; back: string; front_image_path: string | null; back_image_path: string | null;
  }[]) {
    const key = `m:${f.id}`;
    cards.push({
      key,
      key_term_id: null,
      manual_flashcard_id: f.id,
      module_id: f.module_id,
      front: f.front,
      back: f.back,
      front_image_path: f.front_image_path,
      back_image_path: f.back_image_path,
      box: prog.get(key)?.box ?? null,
      next_review_at: prog.get(key)?.next_review_at ?? null,
    });
  }
  return orderDeck(cards, opts);
}

/**
 * Number of visible cards due now. Progress rows can outlive module trash/draft changes.
 * Memoized per request (the nav badge and the dashboard both ask for it; the auth
 * context is one object per request, so it is a stable cache key).
 */
export const countDueFlashcards = cache(async function countDueFlashcards(ctx: AuthContext): Promise<number> {
  const dueAt = new Date().toISOString();
  const [terms, manualCards] = await Promise.all([
    ctx.supabase
      .from("flashcard_progress")
      .select(
        "id, key_term:key_terms!inner(is_enabled, module:modules!inner(id, status, deleted_at))",
        { count: "exact", head: true },
      )
      .eq("user_id", ctx.user.id)
      .lte("next_review_at", dueAt)
      .eq("key_term.is_enabled", true)
      .eq("key_term.module.status", "published")
      .is("key_term.module.deleted_at", null),
    ctx.supabase
      .from("flashcard_progress")
      .select(
        "id, manual_flashcard:manual_flashcards!inner(module:modules!inner(id, status, deleted_at))",
        { count: "exact", head: true },
      )
      .eq("user_id", ctx.user.id)
      .lte("next_review_at", dueAt)
      .eq("manual_flashcard.module.status", "published")
      .is("manual_flashcard.module.deleted_at", null),
  ]);
  return (terms.count ?? 0) + (manualCards.count ?? 0);
});

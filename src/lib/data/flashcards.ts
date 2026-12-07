import "server-only";

import { cache } from "react";
import type { ViewerContext } from "@/lib/auth/guards";
import { orderDeck, type DeckCard, type UserFlashcardType } from "@/lib/flashcards/leitner";

/**
 * Build a Leitner deck from the selected published modules and, when requested,
 * the signed-in user's private cards. Public key terms and editor-authored cards
 * remain governed by module visibility; personal cards are always owner-scoped.
 */
export async function getDeck(
  ctx: ViewerContext,
  moduleIds: string[],
  opts: {
    reviewAll?: boolean;
    stillLearningOnly?: boolean;
    personalOnly?: boolean;
    includeAllPersonal?: boolean;
  } = {},
): Promise<DeckCard[]> {
  const ids = moduleIds.slice(0, 50);
  // Guests have no saved boxes or personal cards on the server (theirs stay in the browser).
  const user = ctx.user;
  if (!user && opts.personalOnly) return [];
  if (ids.length === 0 && !opts.personalOnly) return [];

  const { data: modules } =
    !opts.personalOnly && ids.length > 0
      ? await ctx.supabase
          .from("modules")
          .select("id, question_mix")
          .in("id", ids)
          .eq("status", "published")
          .is("deleted_at", null)
      : { data: [] as { id: string; question_mix: string }[] };
  const autoIds = (modules ?? [])
    .filter((m) => m.question_mix !== "manual_only")
    .map((m) => m.id as string);
  const manualIds = (modules ?? [])
    .filter((m) => m.question_mix !== "auto_only")
    .map((m) => m.id as string);

  const emptyRows = () => Promise.resolve({ data: [] as Record<string, unknown>[] });
  const personalQuery = !user
    ? emptyRows()
    : opts.personalOnly || opts.includeAllPersonal
    ? ctx.supabase
        .from("user_flashcards")
        .select("id, module_id, card_type, front, back, choices, explanation, box, next_review_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
    : ids.length > 0
      ? ctx.supabase
          .from("user_flashcards")
          .select("id, module_id, card_type, front, back, choices, explanation, box, next_review_at")
          .eq("user_id", user.id)
          .in("module_id", ids)
          .order("created_at", { ascending: false })
      : emptyRows();

  const [terms, manual, progress, personal] = await Promise.all([
    autoIds.length
      ? ctx.supabase
          .from("key_terms")
          .select("id, module_id, term, definition, sentence")
          .in("module_id", autoIds)
          .eq("is_enabled", true)
      : emptyRows(),
    manualIds.length
      ? ctx.supabase
          .from("manual_flashcards")
          .select("id, module_id, front, back, front_image_path, back_image_path, position")
          .in("module_id", manualIds)
          .order("position")
      : emptyRows(),
    user && (autoIds.length || manualIds.length)
      ? ctx.supabase
          .from("flashcard_progress")
          .select("key_term_id, manual_flashcard_id, box, next_review_at")
          .eq("user_id", user.id)
      : emptyRows(),
    opts.personalOnly || opts.includeAllPersonal || ids.length > 0
      ? personalQuery
      : emptyRows(),
  ]);

  const prog = new Map<string, { box: number; next_review_at: string }>();
  for (const p of (progress.data ?? []) as {
    key_term_id: string | null;
    manual_flashcard_id: string | null;
    box: number;
    next_review_at: string;
  }[]) {
    if (p.key_term_id) prog.set(`t:${p.key_term_id}`, p);
    if (p.manual_flashcard_id) prog.set(`m:${p.manual_flashcard_id}`, p);
  }

  const cards: DeckCard[] = [];
  for (const t of (terms.data ?? []) as {
    id: string;
    module_id: string;
    term: string;
    definition: string | null;
    sentence: string | null;
  }[]) {
    const key = `t:${t.id}`;
    cards.push({
      key,
      key_term_id: t.id,
      manual_flashcard_id: null,
      personal_flashcard_id: null,
      module_id: t.module_id,
      card_type: "term",
      choices: [],
      explanation: null,
      front: t.term,
      back: t.definition ?? t.sentence ?? "",
      front_image_path: null,
      back_image_path: null,
      box: prog.get(key)?.box ?? null,
      next_review_at: prog.get(key)?.next_review_at ?? null,
    });
  }
  for (const f of (manual.data ?? []) as {
    id: string;
    module_id: string;
    front: string;
    back: string;
    front_image_path: string | null;
    back_image_path: string | null;
  }[]) {
    const key = `m:${f.id}`;
    cards.push({
      key,
      key_term_id: null,
      manual_flashcard_id: f.id,
      personal_flashcard_id: null,
      module_id: f.module_id,
      card_type: "basic",
      choices: [],
      explanation: null,
      front: f.front,
      back: f.back,
      front_image_path: f.front_image_path,
      back_image_path: f.back_image_path,
      box: prog.get(key)?.box ?? null,
      next_review_at: prog.get(key)?.next_review_at ?? null,
    });
  }
  for (const f of (personal.data ?? []) as {
    id: string;
    module_id: string | null;
    card_type: UserFlashcardType;
    front: string;
    back: string;
    choices: string[];
    explanation: string | null;
    box: number | null;
    next_review_at: string | null;
  }[]) {
    cards.push({
      key: `u:${f.id}`,
      key_term_id: null,
      manual_flashcard_id: null,
      personal_flashcard_id: f.id,
      module_id: f.module_id,
      card_type: f.card_type,
      choices: f.choices ?? [],
      explanation: f.explanation,
      front: f.front,
      back: f.back,
      front_image_path: null,
      back_image_path: null,
      box: f.box,
      next_review_at: f.next_review_at,
    });
  }

  return orderDeck(cards, opts);
}

/** Number of visible cards due now; private cards are owner-scoped by RLS. */
export const countDueFlashcards = cache(async function countDueFlashcards(ctx: ViewerContext): Promise<number> {
  if (!ctx.user) return 0; // a guest's due count is computed in the browser
  const dueAt = new Date().toISOString();
  const [terms, manualCards, personalCards] = await Promise.all([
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
    ctx.supabase
      .from("user_flashcards")
      .select("id", { count: "exact", head: true })
      .eq("user_id", ctx.user.id)
      .not("next_review_at", "is", null)
      .lte("next_review_at", dueAt),
  ]);
  return (terms.count ?? 0) + (manualCards.count ?? 0) + (personalCards.count ?? 0);
});

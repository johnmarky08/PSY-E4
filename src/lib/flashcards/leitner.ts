// Leitner repetition with 5 boxes.
const DAY_MS = 24 * 60 * 60 * 1000;
export const BOX_INTERVAL_DAYS: Record<number, number> = { 1: 0, 2: 1, 3: 3, 4: 7, 5: 14 };

export type ReviewResult = "know" | "learning";

export function nextReview(currentBox: number, result: ReviewResult, now = new Date()) {
  const box = result === "know" ? Math.min(Math.max(currentBox, 1) + 1, 5) : 1;
  const days = result === "know" ? BOX_INTERVAL_DAYS[box] : 0;
  return { box, nextReviewAt: new Date(now.getTime() + days * DAY_MS) };
}

export type FlashcardType = "term" | "basic" | "multiple_choice" | "fill_blank";
export type UserFlashcardType = Exclude<FlashcardType, "term">;

export type DeckCard = {
  key: string; // "t:<key_term_id>" | "m:<manual_flashcard_id>" | "u:<personal_flashcard_id>"
  key_term_id: string | null;
  manual_flashcard_id: string | null;
  personal_flashcard_id: string | null;
  module_id: string | null;
  card_type: FlashcardType;
  choices: string[];
  explanation: string | null;
  front: string;
  back: string;
  front_image_path: string | null;
  back_image_path: string | null;
  box: number | null; // null = new card
  next_review_at: string | null;
};

/**
 * Deck order (spec): due cards first (box ascending), then new cards, then —
 * only with "Review all" — the rest. "Still learning only" keeps box ≤ 2.
 */
export function orderDeck(
  cards: DeckCard[],
  opts: { reviewAll?: boolean; stillLearningOnly?: boolean; now?: Date } = {},
): DeckCard[] {
  const now = (opts.now ?? new Date()).getTime();
  let pool = cards;
  if (opts.stillLearningOnly) pool = pool.filter((c) => c.box !== null && c.box <= 2);
  const due = pool
    .filter((c) => c.box !== null && c.next_review_at !== null && Date.parse(c.next_review_at) <= now)
    .sort((a, b) => (a.box ?? 0) - (b.box ?? 0));
  const fresh = pool.filter((c) => c.box === null);
  const rest = pool
    .filter((c) => c.box !== null && (c.next_review_at === null || Date.parse(c.next_review_at) > now))
    .sort((a, b) => Date.parse(a.next_review_at ?? "") - Date.parse(b.next_review_at ?? ""));
  return opts.reviewAll ? [...due, ...fresh, ...rest] : [...due, ...fresh];
}

// Guest mode: everything a visitor without an account saves stays in this browser
// (localStorage). Quiz answer keys are NOT stored here in readable form: each attempt
// keeps the server's sealed token, and the server grades answers against it.
//
// Client-only. Every function is a safe no-op on the server.

import { nextReview, type ReviewResult } from "@/lib/flashcards/leitner";
import type { ChallengeBreakdown } from "@/lib/quiz/score";
import type { Choice, QuestionType } from "@/types/db";
import { GUEST_ATTEMPT_PREFIX } from "./ids";

const PREFIX = "psy-e4-guest-v1";
const ATTEMPTS_KEY = `${PREFIX}:attempts`;
const READING_KEY = `${PREFIX}:reading`;
const FLASHCARDS_KEY = `${PREFIX}:flashcards`;
const MAX_ATTEMPTS = 50;

/** Fired on window whenever guest progress changes (any tab-local writer). */
export const GUEST_PROGRESS_EVENT = "pq-guest-progress";

export type GuestAttemptItem = {
  id: string;
  position: number;
  type: QuestionType;
  moduleTitle: string | null;
  section_id: string | null;
  key_term_id: string | null;
  manual_question_id: string | null;
  prompt: string;
  prompt_image_path: string | null;
  choices: Choice[] | null;
  given_answer: string | null;
  is_correct: boolean | null;
  /** Revealed by the server once answered (practice) or finished (challenge). */
  correct_answer: string | null;
  correct_text: string | null;
  explanation: string | null;
};

export type GuestAttempt = {
  id: string;
  mode: "practice" | "challenge";
  status: "in_progress" | "finished";
  challenge_id: string | null;
  challenge_title: string | null;
  module_ids: string[];
  question_types: QuestionType[];
  question_count: number;
  correct_count: number;
  score: number;
  time_limit_seconds: number | null;
  started_at: string;
  finished_at: string | null;
  duration_ms: number | null;
  breakdown: ChallengeBreakdown | null;
  items: GuestAttemptItem[];
  /** Server-sealed answer key (AES-GCM); opaque to the browser. */
  sealed: string;
};

export type GuestReadingEntry = {
  percent: number;
  last_section_id: string | null;
  completed_at: string | null;
  updated_at: string;
};

export type GuestFlashcardEntry = {
  box: number;
  next_review_at: string;
  review_count: number;
  last_reviewed_at: string;
};

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked (private mode): guest progress just isn't kept.
  }
  window.dispatchEvent(new Event(GUEST_PROGRESS_EVENT));
}

// ------------------------------------------------------------------ attempts

export function newGuestAttemptId(): string {
  return `${GUEST_ATTEMPT_PREFIX}${crypto.randomUUID()}`;
}

export function getGuestAttempts(): GuestAttempt[] {
  return read<GuestAttempt[]>(ATTEMPTS_KEY, []);
}

export function getGuestAttempt(id: string): GuestAttempt | null {
  return getGuestAttempts().find((a) => a.id === id) ?? null;
}

export function saveGuestAttempt(attempt: GuestAttempt) {
  const others = getGuestAttempts().filter((a) => a.id !== attempt.id);
  write(ATTEMPTS_KEY, [attempt, ...others].slice(0, MAX_ATTEMPTS));
}

export function updateGuestAttempt(
  id: string,
  update: (attempt: GuestAttempt) => GuestAttempt,
): GuestAttempt | null {
  const current = getGuestAttempt(id);
  if (!current) return null;
  const next = update(current);
  saveGuestAttempt(next);
  return next;
}

// ------------------------------------------------------------------ reading

export function getGuestReading(): Record<string, GuestReadingEntry> {
  return read<Record<string, GuestReadingEntry>>(READING_KEY, {});
}

/** Same high-water mark rule as the server: going back never lowers progress. */
export function recordGuestReading(moduleId: string, sectionIds: string[], sectionId: string) {
  const index = sectionIds.indexOf(sectionId);
  if (index === -1 || sectionIds.length === 0) return;
  const reached = Math.min(100, Math.round(((index + 1) / sectionIds.length) * 100));
  const all = getGuestReading();
  const prev = all[moduleId];
  const percent = Math.max(reached, prev?.percent ?? 0);
  const now = new Date().toISOString();
  all[moduleId] = {
    percent,
    last_section_id: sectionId,
    completed_at: prev?.completed_at ?? (percent === 100 ? now : null),
    updated_at: now,
  };
  write(READING_KEY, all);
}

// ------------------------------------------------------------------ flashcards

export function getGuestFlashcards(): Record<string, GuestFlashcardEntry> {
  return read<Record<string, GuestFlashcardEntry>>(FLASHCARDS_KEY, {});
}

/** Leitner review of a public card ("t:<key_term_id>" or "m:<manual_flashcard_id>"). */
export function recordGuestFlashcardReview(key: string, result: ReviewResult) {
  const all = getGuestFlashcards();
  const prev = all[key];
  const { box, nextReviewAt } = nextReview(prev?.box ?? 1, result);
  all[key] = {
    box,
    next_review_at: nextReviewAt.toISOString(),
    review_count: (prev?.review_count ?? 0) + 1,
    last_reviewed_at: new Date().toISOString(),
  };
  write(FLASHCARDS_KEY, all);
  return { box, nextReviewAt: all[key].next_review_at };
}

export function countGuestDueFlashcards(now = Date.now()): number {
  return Object.values(getGuestFlashcards()).filter((c) => Date.parse(c.next_review_at) <= now).length;
}

// ------------------------------------------------------------------ hand-off

/** Progress worth bringing into an account at sign-in (attempts never carry over). */
export function hasGuestProgressToImport(): boolean {
  return Object.keys(getGuestReading()).length > 0 || Object.keys(getGuestFlashcards()).length > 0;
}

export function clearGuestImportableProgress() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(READING_KEY);
  window.localStorage.removeItem(FLASHCARDS_KEY);
  window.dispatchEvent(new Event(GUEST_PROGRESS_EVENT));
}

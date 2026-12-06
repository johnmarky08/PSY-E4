import { describe, expect, it } from "vitest";
import { gradeAnswer, typoTolerance } from "./grade";
import { challengeScore, hasPassedAssessment } from "./score";
import { buildPool } from "./pool";
import { computeQuotas, NotEnoughQuestionsError, selectAndGenerate } from "./select";
import { shuffle } from "./shuffle";
import { nextReview, orderDeck, type DeckCard } from "@/lib/flashcards/leitner";
import { weekStart } from "@/lib/dates/week";
import type { PoolTerm } from "./types";
import type { QuestionType } from "@/types/db";

const term = (i: number, extra: Partial<PoolTerm> = {}): PoolTerm => ({
  id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
  module_id: "m1",
  section_id: i % 2 ? "s1" : "s2",
  term: `Term${i}`,
  normalized: `term${i}`,
  sentence: `Term${i} is concept number ${i}.`,
  definition: null,
  hidden_types: [],
  accepted_answers: [],
  ...extra,
});

describe("grading", () => {
  it("applies typo tolerance by length", () => {
    expect(typoTolerance(4)).toBe(0);
    expect(typoTolerance(7)).toBe(1);
    expect(typoTolerance(12)).toBe(2);
    expect(gradeAnswer("identification", "habituatoin", "habituation", [])).toBe(true); // distance 2, length 11
    expect(gradeAnswer("identification", "ego", "id", [])).toBe(false);
    expect(gradeAnswer("identification", "the Id", "id", [])).toBe(true);
    expect(gradeAnswer("identification", "", "id", [])).toBe(false);
    expect(gradeAnswer("identification", "superego", "Super-ego", ["superego"])).toBe(true);
  });
  it("is exact for MC and T/F", () => {
    expect(gradeAnswer("multiple_choice", "b", "b")).toBe(true);
    expect(gradeAnswer("multiple_choice", "B", "b")).toBe(false);
    expect(gradeAnswer("true_false", "true", "true")).toBe(true);
    expect(gradeAnswer("true_false", "yes", "yes")).toBe(false);
  });
});

describe("scoring", () => {
  it("rewards speed only for correct answers", () => {
    expect(challengeScore(10, 30_000, 60, 10)).toEqual({ base: 1000, speedBonus: 250, score: 1250, max: 1500 });
    expect(challengeScore(0, 1_000, 60, 10).score).toBe(0);
    expect(challengeScore(5, 999_999, 60, 10).speedBonus).toBe(0);
  });

  it("uses the shared 60% pass mark for quiz and challenge result cues", () => {
    expect(hasPassedAssessment(3, 5)).toBe(true);
    expect(hasPassedAssessment(2, 5)).toBe(false);
    expect(hasPassedAssessment(0, 0)).toBe(false);
  });
});

describe("selection", () => {
  const terms = Array.from({ length: 8 }, (_, i) => term(i + 1));
  const types: QuestionType[] = ["multiple_choice", "identification", "true_false"];

  it("splits quotas evenly and redistributes", () => {
    const q = computeQuotas(new Map<QuestionType, number>([["multiple_choice", 1], ["identification", 10], ["true_false", 10]]), types, 9);
    expect(q.get("multiple_choice")).toBe(1);
    expect((q.get("identification") ?? 0) + (q.get("true_false") ?? 0)).toBe(8);
  });

  it("generates items without leaking ids or repeating terms early", () => {
    const { candidates, index } = buildPool({ modules: [{ id: "m1", question_mix: "auto_and_manual" }], terms, manualQuestions: [], types });
    expect(candidates).toHaveLength(24);
    const items = selectAndGenerate(candidates, index, types, 8);
    expect(items).toHaveLength(8);
    expect(new Set(items.map((i) => i.key_term_id)).size).toBe(8); // every term once before repeats
    expect(items.map((i) => i.position)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    for (const it of items) {
      if (it.type === "multiple_choice") {
        expect(it.choices?.length).toBe(4);
        expect(it.choices?.some((c) => c.id === it.correct_answer)).toBe(true);
      }
      if (it.type === "identification") expect(it.prompt).toContain("_____");
      if (it.type === "true_false") expect(["true", "false"]).toContain(it.correct_answer);
    }
  });

  it("respects hidden types and question mix", () => {
    const hidden = terms.map((t) => ({ ...t, hidden_types: ["true_false" as QuestionType] }));
    const { candidates } = buildPool({ modules: [{ id: "m1", question_mix: "auto_and_manual" }], terms: hidden, manualQuestions: [], types });
    expect(candidates.every((c) => c.type !== "true_false")).toBe(true);
    const manualOnly = buildPool({ modules: [{ id: "m1", question_mix: "manual_only" }], terms, manualQuestions: [], types });
    expect(manualOnly.candidates).toHaveLength(0);
  });

  it("throws when the pool is too small", () => {
    const { candidates, index } = buildPool({ modules: [{ id: "m1", question_mix: "auto_only" }], terms: terms.slice(0, 1), manualQuestions: [], types });
    expect(() => selectAndGenerate(candidates, index, types, 10)).toThrow(NotEnoughQuestionsError);
  });

  it("shuffle keeps all elements", () => {
    expect(shuffle([1, 2, 3, 4, 5]).sort()).toEqual([1, 2, 3, 4, 5]);
  });
});

describe("leitner", () => {
  it("moves boxes and schedules reviews", () => {
    const now = new Date("2026-01-01T00:00:00Z");
    expect(nextReview(1, "know", now).box).toBe(2);
    expect(nextReview(2, "know", now).nextReviewAt.toISOString()).toBe("2026-01-04T00:00:00.000Z");
    expect(nextReview(5, "know", now).box).toBe(5);
    expect(nextReview(4, "learning", now).box).toBe(1);
  });
  it("orders due cards first, then new cards", () => {
    const card = (key: string, box: number | null, due: string | null): DeckCard => ({
      key,
      key_term_id: key,
      manual_flashcard_id: null,
      personal_flashcard_id: null,
      module_id: "m",
      card_type: "term",
      choices: [],
      explanation: null,
      front: key,
      back: key,
      front_image_path: null,
      back_image_path: null,
      box,
      next_review_at: due,
    });
    const now = new Date("2026-01-10T00:00:00Z");
    const deck = orderDeck([card("later", 3, "2026-02-01T00:00:00Z"), card("new", null, null), card("due3", 3, "2026-01-01T00:00:00Z"), card("due1", 1, "2026-01-02T00:00:00Z")], { now });
    expect(deck.map((c) => c.key)).toEqual(["due1", "due3", "new"]);
  });
});

describe("weekStart", () => {
  it("uses Monday in Asia/Manila", () => {
    // Sunday 2026-12-06 20:00 UTC = Monday 04:00 in Manila
    expect(weekStart(new Date("2026-12-06T20:00:00Z"), "Asia/Manila")).toBe("2026-12-07");
    expect(weekStart(new Date("2026-12-06T10:00:00Z"), "Asia/Manila")).toBe("2026-11-30");
  });
});

import { distance } from "fastest-levenshtein";
import { normalizeAnswer } from "@/lib/content/normalize";
import type { QuestionType } from "@/types/db";

/** Allowed typo distance for identification answers (spec: <5 → 0, 5–9 → 1, ≥10 → 2). */
export function typoTolerance(expectedLength: number): number {
  if (expectedLength >= 10) return 2;
  if (expectedLength >= 5) return 1;
  return 0;
}

export function gradeIdentification(given: string, correct: string, accepted: readonly string[]): boolean {
  const g = normalizeAnswer(given);
  if (!g) return false;
  for (const candidate of [correct, ...accepted]) {
    const c = normalizeAnswer(candidate);
    if (!c) continue;
    if (g === c) return true;
    const tol = typoTolerance(c.length);
    if (tol > 0 && Math.abs(g.length - c.length) <= tol && distance(g, c) <= tol) return true;
  }
  return false;
}

/** Grade one answer. MC / T-F are exact matches of the choice id or 'true'/'false'. */
export function gradeAnswer(
  type: QuestionType,
  given: string | null | undefined,
  correct: string,
  accepted: readonly string[] = [],
): boolean {
  if (given === null || given === undefined) return false;
  const value = String(given).trim();
  if (!value) return false;
  switch (type) {
    case "multiple_choice":
      return value === correct;
    case "true_false":
      return value === correct && (value === "true" || value === "false");
    case "identification":
      return gradeIdentification(value, correct, accepted);
  }
}

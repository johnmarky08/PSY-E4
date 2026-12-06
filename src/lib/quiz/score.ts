// Mirrors the formula in public.finalize_attempt (SQL is the source of truth;
// this is for displaying the breakdown and for tests).

/** Shared pass mark for finished quizzes and module challenges. */
export const ASSESSMENT_PASS_PERCENT = 60;
export const MODULE_CHALLENGE_PASS_PERCENT = ASSESSMENT_PASS_PERCENT;

export function hasPassedAssessment(correctCount: number, questionCount: number): boolean {
  if (questionCount <= 0) return false;
  return Math.round((correctCount / questionCount) * 100) >= ASSESSMENT_PASS_PERCENT;
}

export function practiceScore(correctCount: number): number {
  return correctCount * 100;
}

export type ChallengeBreakdown = { base: number; speedBonus: number; score: number; max: number };

export function challengeScore(
  correctCount: number,
  durationMs: number,
  timeLimitSeconds: number,
  questionCount: number,
): ChallengeBreakdown {
  const limitMs = timeLimitSeconds * 1000;
  const remainingMs = Math.max(0, limitMs - Math.min(durationMs, limitMs));
  const base = correctCount * 100;
  const speedBonus = Math.round((correctCount * 50 * remainingMs) / limitMs);
  return { base, speedBonus, score: base + speedBonus, max: questionCount * 150 };
}

// Mirrors the formula in public.finalize_attempt (SQL is the source of truth;
// this is for displaying the breakdown and for tests).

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

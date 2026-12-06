export const MIN_CHALLENGE_TIME_SECONDS = 60;
export const MAX_CHALLENGE_TIME_SECONDS = 3600;

/** Format seconds for editable timer fields and clock displays (MM:SS). */
export function formatChallengeTimer(seconds: number): string {
  const wholeSeconds = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(wholeSeconds / 60);
  const remainder = wholeSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

/** Parse a minutes:seconds input, allowing 1–2 minute digits and exactly 2 seconds digits. */
export function parseChallengeTimerInput(value: string): number | null {
  const match = /^(\d{1,2}):([0-5]\d)$/.exec(value);
  if (!match) return null;

  const seconds = Number(match[1]) * 60 + Number(match[2]);
  if (seconds < MIN_CHALLENGE_TIME_SECONDS || seconds > MAX_CHALLENGE_TIME_SECONDS) {
    return null;
  }
  return seconds;
}

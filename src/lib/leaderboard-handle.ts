/**
 * "@username" to show under a leaderboard name, or null when there's nothing to add:
 * no username (guest view) or the name already is the username (real names off).
 */
export function leaderboardHandle(row: { name: string; username?: string | null }): string | null {
  const username = row.username?.trim();
  if (!username || username.toLowerCase() === row.name.trim().toLowerCase()) return null;
  return `@${username}`;
}

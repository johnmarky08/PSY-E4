export const TUTORIAL_PROMPT_COMPLETED_COOKIE = "pq_tutorial_prompt_completed";
export const TUTORIAL_PROMPT_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/** Schema-lag fallback: only trust a completion cookie for the signed-in account. */
export function isTutorialPromptCompletedForUser(
  cookieUserId: string | undefined,
  userId: string,
): boolean {
  return cookieUserId === userId;
}

/** Guest quiz attempts live on the device; their ids carry this prefix (never a UUID). */
export const GUEST_ATTEMPT_PREFIX = "guest-";

export function isGuestAttemptId(id: string): boolean {
  return id.startsWith(GUEST_ATTEMPT_PREFIX);
}

export const PSYCHOLOGY_COURSE_NAME = "Bachelor of Science in Psychology";

/** Normalize legacy display values without changing unrelated user-entered courses. */
export function normalizeCourseName(course?: string | null): string {
  const trimmed = course?.trim() ?? "";
  if (
    /^(?:b\.?s\.?\s+psychology|college of arts (?:&|and) sciences)$/i.test(
      trimmed,
    )
  ) {
    return PSYCHOLOGY_COURSE_NAME;
  }
  return trimmed;
}

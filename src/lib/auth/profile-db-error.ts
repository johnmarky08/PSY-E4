type DatabaseError = {
  code?: string;
  message?: string;
};

/** Detects the only profile schema field that the auth guard can safely default. */
export function isMissingTutorialPromptColumn(
  error: DatabaseError | null | undefined,
): boolean {
  return (
    (error?.code === "42703" || error?.code === "PGRST204") &&
    error.message?.includes("tutorial_prompt_completed") === true
  );
}

type PostgresError = {
  code?: string;
  message?: string;
};

/** True for a missing schema column introduced by the cross-mode theme migration. */
export function isMissingSiteThemeConnectionColumn(
  error: PostgresError | null | undefined,
): boolean {
  if (error?.code !== "42703") return false;
  const column = error.message?.match(
    /column\s+["']?([\w.]+)["']?\s+does not exist/i,
  )?.[1] ?? "";
  return /(?:^|\.)(?:light_source_mode|dark_source_mode)$/.test(column);
}

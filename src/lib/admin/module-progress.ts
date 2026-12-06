export type ModuleChallengeAttempt = {
  id: string;
  userId: string;
  moduleIds: string[];
  finished: boolean;
};

export type ModuleChallengeItem = {
  attemptId: string;
  moduleId: string | null;
  isCorrect: boolean | null;
};

export type ModuleChallengeProgress = {
  attempts: number;
  passed: boolean;
  bestPercent: number | null;
};

/** Average reading progress across all included modules, including unread modules at 0%. */
export function averageModuleReadingPercent(readingPercents: number[]): number {
  if (readingPercents.length === 0) return 0;
  const total = readingPercents.reduce(
    (sum, percent) => sum + Math.max(0, Math.min(100, percent)),
    0,
  );
  return Math.round(total / readingPercents.length);
}

/**
 * Computes per-module challenge results, including mixed-module attempts.
 * Each attempt is graded against only the questions sourced from that module.
 */
export function calculateModuleChallengeProgress(
  attempts: ModuleChallengeAttempt[],
  items: ModuleChallengeItem[],
  visibleModuleIds: ReadonlySet<string>,
  passPercent: number,
): Map<string, Map<string, ModuleChallengeProgress>> {
  const attemptById = new Map(attempts.map((attempt) => [attempt.id, attempt]));
  const itemsByAttempt = new Map<string, Map<string, { total: number; correct: number }>>();
  const attemptsWithUnmappedItems = new Set<string>();
  const progressByUser = new Map<string, Map<string, ModuleChallengeProgress>>();

  for (const item of items) {
    if (!item.moduleId) {
      attemptsWithUnmappedItems.add(item.attemptId);
      continue;
    }
    if (!visibleModuleIds.has(item.moduleId)) continue;
    const attempt = attemptById.get(item.attemptId);
    if (!attempt || !attempt.moduleIds.includes(item.moduleId)) continue;
    const attemptItems = itemsByAttempt.get(item.attemptId) ?? new Map();
    const moduleItems = attemptItems.get(item.moduleId) ?? { total: 0, correct: 0 };
    moduleItems.total += 1;
    if (item.isCorrect === true) moduleItems.correct += 1;
    attemptItems.set(item.moduleId, moduleItems);
    itemsByAttempt.set(item.attemptId, attemptItems);
  }

  for (const attempt of attempts) {
    const userProgress = progressByUser.get(attempt.userId) ?? new Map();
    const includedModules = Array.from(new Set(attempt.moduleIds)).filter((id) => visibleModuleIds.has(id));

    for (const moduleId of includedModules) {
      const existing = userProgress.get(moduleId) ?? {
        attempts: 0,
        passed: false,
        bestPercent: null,
      };
      userProgress.set(moduleId, { ...existing, attempts: existing.attempts + 1 });
    }

    if (attempt.finished && !attemptsWithUnmappedItems.has(attempt.id)) {
      const itemStats = itemsByAttempt.get(attempt.id);
      for (const moduleId of includedModules) {
        const moduleItems = itemStats?.get(moduleId);
        if (!moduleItems || moduleItems.total === 0) continue;
        const rawPercent = (moduleItems.correct / moduleItems.total) * 100;
        const percent = Math.round(rawPercent);
        const existing = userProgress.get(moduleId) ?? {
          attempts: 0,
          passed: false,
          bestPercent: null,
        };
        userProgress.set(moduleId, {
          ...existing,
          passed: existing.passed || rawPercent >= passPercent,
          bestPercent:
            existing.bestPercent === null
              ? percent
              : Math.max(existing.bestPercent, percent),
        });
      }
    }

    progressByUser.set(attempt.userId, userProgress);
  }

  return progressByUser;
}

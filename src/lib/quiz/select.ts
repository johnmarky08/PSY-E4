import type { QuestionType } from "@/types/db";
import { DistractorIndex, generateItem } from "./generate";
import { shuffle } from "./shuffle";
import type { Candidate, GeneratedItem } from "./types";

export const MIN_POOL = 5;
export const MAX_QUESTIONS = 100;

export class NotEnoughQuestionsError extends Error {
  constructor(public poolSize: number) {
    super("NOT_ENOUGH_QUESTIONS");
  }
}

/** Split `count` evenly across types; slots a type can't fill go to types with spare candidates. */
export function computeQuotas(available: Map<QuestionType, number>, types: QuestionType[], count: number) {
  const quota = new Map<QuestionType, number>(types.map((t) => [t, 0]));
  let remaining = count;
  let active = shuffle(types.filter((t) => (available.get(t) ?? 0) > 0));
  while (remaining > 0 && active.length > 0) {
    const share = Math.floor(remaining / active.length);
    let extra = remaining % active.length;
    for (const t of active) {
      const room = (available.get(t) ?? 0) - (quota.get(t) ?? 0);
      const want = share + (extra > 0 ? 1 : 0);
      if (extra > 0) extra--;
      const give = Math.min(room, want);
      quota.set(t, (quota.get(t) ?? 0) + give);
      remaining -= give;
    }
    active = active.filter((t) => (quota.get(t) ?? 0) < (available.get(t) ?? 0));
  }
  return quota;
}

const candidateTermId = (c: Candidate) => (c.kind === "term" ? c.term.id : null);

/**
 * Selection (spec): count = min(requested, pool, 100); fewer than 5 → error.
 * Shuffle within each type, avoid repeating a key term until every term has
 * been used once, then interleave and number 1..n.
 */
export function selectAndGenerate(
  candidates: Candidate[],
  index: DistractorIndex,
  types: QuestionType[],
  requested: number,
): GeneratedItem[] {
  if (candidates.length < MIN_POOL) throw new NotEnoughQuestionsError(candidates.length);
  const count = Math.min(requested, candidates.length, MAX_QUESTIONS);

  const byType = new Map<QuestionType, Candidate[]>();
  for (const t of types) byType.set(t, shuffle(candidates.filter((c) => c.type === t)));
  const quotas = computeQuotas(new Map(types.map((t) => [t, byType.get(t)!.length])), types, count);

  const usedTerms = new Set<string>();
  const picked: Candidate[] = [];
  const left = new Map(quotas);

  // round-robin across types so no single type grabs all the fresh terms first
  let progress = true;
  while (picked.length < count && progress) {
    progress = false;
    for (const t of types) {
      if ((left.get(t) ?? 0) <= 0) continue;
      const list = byType.get(t)!;
      if (list.length === 0) continue;
      let i = list.findIndex((c) => {
        const id = candidateTermId(c);
        return id === null || !usedTerms.has(id);
      });
      if (i === -1) i = 0;
      const [c] = list.splice(i, 1);
      const id = candidateTermId(c);
      if (id) usedTerms.add(id);
      picked.push(c);
      left.set(t, (left.get(t) ?? 0) - 1);
      progress = true;
    }
  }

  return shuffle(picked).map((c, i) => ({ ...generateItem(c, index), position: i + 1 }));
}

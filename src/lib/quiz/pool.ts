import type { QuestionType } from "@/types/db";
import { canGenerate, DistractorIndex } from "./generate";
import type { Candidate, PoolManualQuestion, PoolModule, PoolTerm } from "./types";

export type PoolInput = {
  modules: PoolModule[];
  /** Enabled terms of the attempt's modules (also the distractor source). */
  terms: PoolTerm[];
  /** Non-hidden manual questions of the attempt's modules. */
  manualQuestions: PoolManualQuestion[];
  types: QuestionType[];
  /** Weak-spots / retry: limit the pool to these ids. */
  onlyTermIds?: Set<string>;
  onlyManualIds?: Set<string>;
};

/**
 * Pool building (spec): each module's question_mix decides the sources.
 * Auto candidates = enabled term × requested type not hidden and generatable.
 * Manual candidates = visible manual questions whose type is requested.
 */
export function buildPool(input: PoolInput): { candidates: Candidate[]; index: DistractorIndex } {
  const mix = new Map(input.modules.map((m) => [m.id, m.question_mix]));
  const index = new DistractorIndex(input.terms);
  const types = new Set(input.types);
  const restricted = Boolean(input.onlyTermIds || input.onlyManualIds);
  const candidates: Candidate[] = [];

  for (const term of input.terms) {
    const m = mix.get(term.module_id);
    if (!m || m === "manual_only") continue;
    if (restricted && !input.onlyTermIds?.has(term.id)) continue;
    const distractors = index.countFor(term);
    for (const type of types) {
      if (term.hidden_types.includes(type)) continue;
      if (canGenerate(term, type, distractors)) candidates.push({ kind: "term", type, term });
    }
  }

  for (const q of input.manualQuestions) {
    const m = mix.get(q.module_id);
    if (!m || m === "auto_only") continue;
    if (restricted && !input.onlyManualIds?.has(q.id)) continue;
    if (types.has(q.type)) candidates.push({ kind: "manual", type: q.type, question: q });
  }

  return { candidates, index };
}

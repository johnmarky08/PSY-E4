import { containsTerm, termRegExp } from "@/lib/content/normalize";
import type { Choice, QuestionType } from "@/types/db";
import { coinFlip, shuffle } from "./shuffle";
import type { Candidate, GeneratedItem, PoolTerm } from "./types";

const BLANK = "_____";
const CHOICE_IDS = ["a", "b", "c", "d", "e", "f"];

/** Distractor source: every enabled term of the attempt's modules. */
export class DistractorIndex {
  private readonly all: PoolTerm[];
  private readonly distinctNorms: Set<string>;

  constructor(terms: PoolTerm[]) {
    this.all = terms;
    this.distinctNorms = new Set(terms.map((t) => t.normalized));
  }

  /** Number of possible distractors for a term (distinct normalized forms other than its own). */
  countFor(term: PoolTerm): number {
    return this.distinctNorms.size - (this.distinctNorms.has(term.normalized) ? 1 : 0);
  }

  /**
   * Up to `n` distractors with distinct normalized forms, preferring the same
   * section, then the same module, then other modules (random within each tier).
   */
  pick(term: PoolTerm, n: number, filter?: (t: PoolTerm) => boolean): PoolTerm[] {
    const others = this.all.filter((t) => t.normalized !== term.normalized && (!filter || filter(t)));
    const tiers = [
      shuffle(others.filter((t) => t.section_id === term.section_id)),
      shuffle(others.filter((t) => t.section_id !== term.section_id && t.module_id === term.module_id)),
      shuffle(others.filter((t) => t.module_id !== term.module_id)),
    ];
    const out: PoolTerm[] = [];
    const used = new Set<string>([term.normalized]);
    for (const tier of tiers) {
      for (const t of tier) {
        if (out.length >= n) return out;
        if (used.has(t.normalized)) continue;
        used.add(t.normalized);
        out.push(t);
      }
    }
    return out;
  }
}

/** Generation rules (spec "Generation rules for auto questions"). */
export function canGenerate(term: PoolTerm, type: QuestionType, distractors: number): boolean {
  const sentenceOk = containsTerm(term.sentence, term.term);
  const idPossible = sentenceOk || Boolean(term.definition);
  switch (type) {
    case "identification":
      return idPossible;
    case "multiple_choice":
      return idPossible && distractors >= 2;
    case "true_false":
      return idPossible && distractors >= 1;
  }
}

function blankPrompt(term: PoolTerm): string {
  if (term.sentence && containsTerm(term.sentence, term.term)) {
    return term.sentence.replace(termRegExp(term.term), BLANK);
  }
  return `Which term matches this description? "${term.definition ?? ""}"`;
}

function capitalizeFirst(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function generateTermItem(type: QuestionType, term: PoolTerm, index: DistractorIndex): Omit<GeneratedItem, "position"> {
  const base = {
    type,
    key_term_id: term.id,
    manual_question_id: null,
    section_id: term.section_id,
    prompt_image_path: null,
    explanation: term.definition ?? term.sentence,
  };

  if (type === "identification") {
    return {
      ...base,
      prompt: blankPrompt(term),
      choices: null,
      correct_answer: term.term,
      accepted_answers: term.accepted_answers,
    };
  }

  if (type === "multiple_choice") {
    const distractors = index.pick(term, 3);
    const texts = shuffle([term.term, ...distractors.map((d) => d.term)]);
    const choices: Choice[] = texts.map((text, i) => ({ id: CHOICE_IDS[i], text }));
    const correct = choices.find((c) => c.text === term.term)!;
    return { ...base, prompt: blankPrompt(term), choices, correct_answer: correct.id, accepted_answers: [] };
  }

  // true / false
  const truth = coinFlip();
  let prompt: string;
  if (term.sentence && containsTerm(term.sentence, term.term)) {
    if (truth) {
      prompt = term.sentence;
    } else {
      const [d] = index.pick(term, 1);
      const re = termRegExp(term.term);
      const match = re.exec(term.sentence);
      const atStart = match !== null && term.sentence.slice(0, match.index).trim() === "";
      prompt = term.sentence.replace(re, atStart ? capitalizeFirst(d.term) : d.term);
    }
  } else {
    const definition = term.definition ?? "";
    if (truth) {
      prompt = `${term.term}: ${definition}`;
    } else {
      const [withDef] = index.pick(term, 1, (t) => Boolean(t.definition));
      if (withDef) prompt = `${term.term}: ${withDef.definition}`;
      else {
        const [d] = index.pick(term, 1);
        prompt = `${d.term}: ${definition}`;
      }
    }
  }
  return {
    ...base,
    prompt,
    choices: null,
    correct_answer: truth ? "true" : "false",
    accepted_answers: [],
  };
}

/** Turn a selected candidate into a concrete stored question. */
export function generateItem(candidate: Candidate, index: DistractorIndex): Omit<GeneratedItem, "position"> {
  if (candidate.kind === "term") return generateTermItem(candidate.type, candidate.term, index);

  const q = candidate.question;
  const base = {
    type: q.type,
    key_term_id: null,
    manual_question_id: q.id,
    section_id: q.section_id,
    prompt: q.prompt,
    prompt_image_path: q.prompt_image_path,
    explanation: q.explanation,
  };
  switch (q.type) {
    case "multiple_choice":
      return {
        ...base,
        choices: shuffle(q.choices ?? []), // shuffled, ids kept
        correct_answer: q.correct_choice_id ?? "",
        accepted_answers: [],
      };
    case "true_false":
      return { ...base, choices: null, correct_answer: q.is_true ? "true" : "false", accepted_answers: [] };
    case "identification":
      return { ...base, choices: null, correct_answer: q.answer ?? "", accepted_answers: q.accepted_answers };
  }
}

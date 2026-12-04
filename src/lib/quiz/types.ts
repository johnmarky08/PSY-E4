import type { Choice, QuestionMix, QuestionType } from "@/types/db";

export type PoolTerm = {
  id: string;
  module_id: string;
  section_id: string;
  term: string;
  normalized: string;
  sentence: string | null;
  definition: string | null;
  hidden_types: QuestionType[];
  accepted_answers: string[];
};

export type PoolManualQuestion = {
  id: string;
  module_id: string;
  section_id: string | null;
  type: QuestionType;
  prompt: string;
  prompt_image_path: string | null;
  choices: Choice[] | null;
  correct_choice_id: string | null;
  answer: string | null;
  accepted_answers: string[];
  is_true: boolean | null;
  explanation: string | null;
};

export type PoolModule = { id: string; question_mix: QuestionMix };

export type Candidate =
  | { kind: "term"; type: QuestionType; term: PoolTerm }
  | { kind: "manual"; type: QuestionType; question: PoolManualQuestion };

/** A concrete question ready to be stored as a quiz_attempt_items row. */
export type GeneratedItem = {
  position: number;
  type: QuestionType;
  key_term_id: string | null;
  manual_question_id: string | null;
  section_id: string | null;
  prompt: string;
  prompt_image_path: string | null;
  choices: Choice[] | null;
  correct_answer: string;
  accepted_answers: string[];
  explanation: string | null;
};

// Hand-written row types used by server code. After linking a Supabase project,
// run `npm run db:types` to also generate src/types/database.ts (full schema types).

export type AppRole = "student" | "admin";
export type DifficultyLevel = "beginner" | "intermediate" | "advanced";
export type ExamPeriod = "prelims" | "midterms" | "finals";
export type ModuleStatus = "draft" | "published";
export type QuestionMix = "auto_and_manual" | "manual_only" | "auto_only";
export type QuestionType = "multiple_choice" | "identification" | "true_false";
export type TermSource = "bold" | "glossary" | "suggestion";
export type AttemptMode = "practice" | "weak_spots" | "challenge";
export type AttemptStatus = "in_progress" | "finished" | "expired";

export const QUESTION_TYPES: readonly QuestionType[] = ["multiple_choice", "identification", "true_false"];
export const EXAM_PERIODS: readonly ExamPeriod[] = ["prelims", "midterms", "finals"];
export const DIFFICULTIES: readonly DifficultyLevel[] = ["beginner", "intermediate", "advanced"];
export const QUESTION_MIXES: readonly QuestionMix[] = ["auto_and_manual", "manual_only", "auto_only"];

export type Profile = {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  course: string | null;
  year_level: number | null;
  section: string | null;
  role: AppRole;
  is_active: boolean;
  onboarded: boolean;
  tutorial_prompt_completed: boolean;
  username_changed_at: string | null;
  created_at: string;
};

export type ModuleRow = {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  subject_id: string | null;
  difficulty: DifficultyLevel | null;
  year_levels: number[];
  exam_periods: ExamPeriod[];
  cover_path: string | null;
  original_format_kind?: "docx" | "pdf" | "pptx" | null;
  original_file_path?: string | null;
  original_file_name?: string | null;
  original_file_mime_type?: string | null;
  original_file_size?: number | null;
  original_projection_path?: string | null;
  footer: unknown;
  status: ModuleStatus;
  question_mix: QuestionMix;
  published_at: string | null;
  deleted_at: string | null;
  editing_by: string | null;
  editing_heartbeat_at: string | null;
  created_at: string;
  updated_at: string;
};

export type SectionRow = {
  id: string;
  module_id: string;
  position: number;
  title: string | null;
  content: unknown;
  content_text: string;
  deleted_at: string | null;
};

export type KeyTermRow = {
  id: string;
  module_id: string;
  section_id: string;
  term: string;
  normalized: string;
  sentence: string | null;
  definition: string | null;
  source: TermSource;
  is_enabled: boolean;
  hidden_types: QuestionType[];
  accepted_answers: string[];
};

export type Choice = { id: string; text: string };

export type ManualQuestionRow = {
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
  position: number;
  is_hidden: boolean;
};

export type ManualFlashcardRow = {
  id: string;
  module_id: string;
  front: string;
  back: string;
  front_image_path: string | null;
  back_image_path: string | null;
  position: number;
};

export type ChallengeRow = {
  id: string;
  title: string;
  description: string | null;
  question_types: QuestionType[];
  question_count: number;
  time_limit_seconds: number;
  is_active: boolean;
  starts_at: string;
  ends_at: string | null;
};

export type QuizAttemptRow = {
  id: string;
  user_id: string;
  mode: AttemptMode;
  challenge_id: string | null;
  module_ids: string[];
  question_types: QuestionType[];
  question_count: number;
  time_limit_seconds: number | null;
  status: AttemptStatus;
  started_at: string;
  last_activity_at: string;
  finished_at: string | null;
  duration_ms: number | null;
  correct_count: number;
  score: number;
  week_start: string | null;
  counts_for_weekly: boolean;
};

export type QuizAttemptItemRow = {
  id: string;
  attempt_id: string;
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
  given_answer: string | null;
  is_correct: boolean | null;
  answered_at: string | null;
  time_ms: number | null;
};

/** What the browser may see of an item while an attempt is in progress. */
export type PublicAttemptItem = Pick<
  QuizAttemptItemRow,
  "id" | "position" | "type" | "prompt" | "prompt_image_path" | "choices" | "given_answer"
>;

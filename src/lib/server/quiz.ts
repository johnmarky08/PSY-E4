import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { ActionError } from "@/lib/server/action";
import { buildPool } from "@/lib/quiz/pool";
import { NotEnoughQuestionsError, selectAndGenerate } from "@/lib/quiz/select";
import type { GeneratedItem, PoolManualQuestion, PoolModule, PoolTerm } from "@/lib/quiz/types";
import type { AttemptMode, QuestionType } from "@/types/db";

const TERM_COLUMNS = "id, module_id, section_id, term, normalized, sentence, definition, hidden_types, accepted_answers";
const MANUAL_COLUMNS =
  "id, module_id, section_id, type, prompt, prompt_image_path, choices, correct_choice_id, answer, accepted_answers, is_true, explanation";

/** Only published, non-trashed modules may feed an attempt (re-read server-side; never trust client ids). */
export async function loadPublishedModules(ids: string[]): Promise<PoolModule[]> {
  if (ids.length === 0) return [];
  const { data, error } = await createAdminClient()
    .from("modules")
    .select("id, question_mix")
    .in("id", Array.from(new Set(ids)))
    .eq("status", "published")
    .is("deleted_at", null);
  if (error) throw new ActionError("INTERNAL");
  return (data ?? []) as PoolModule[];
}

export async function generateAttemptItems(opts: {
  modules: PoolModule[];
  types: QuestionType[];
  count: number;
  onlyTermIds?: Set<string>;
  onlyManualIds?: Set<string>;
}): Promise<GeneratedItem[]> {
  const ids = opts.modules.map((m) => m.id);
  if (ids.length === 0) throw new ActionError("NOT_ENOUGH_QUESTIONS", "No published modules were selected.");
  const admin = createAdminClient();
  const [terms, manual] = await Promise.all([
    admin.from("key_terms").select(TERM_COLUMNS).in("module_id", ids).eq("is_enabled", true),
    admin.from("manual_questions").select(MANUAL_COLUMNS).in("module_id", ids).eq("is_hidden", false),
  ]);
  if (terms.error || manual.error) throw new ActionError("INTERNAL");

  const { candidates, index } = buildPool({
    modules: opts.modules,
    terms: (terms.data ?? []) as PoolTerm[],
    manualQuestions: (manual.data ?? []) as PoolManualQuestion[],
    types: opts.types,
    onlyTermIds: opts.onlyTermIds,
    onlyManualIds: opts.onlyManualIds,
  });
  try {
    return selectAndGenerate(candidates, index, opts.types, opts.count);
  } catch (err) {
    if (err instanceof NotEnoughQuestionsError) {
      throw new ActionError(
        "NOT_ENOUGH_QUESTIONS",
        `Not enough questions for these settings: ${err.poolSize} available, at least 5 needed.`,
      );
    }
    throw err;
  }
}

export async function insertAttempt(attempt: {
  userId: string;
  mode: AttemptMode;
  challengeId?: string | null;
  moduleIds: string[];
  types: QuestionType[];
  timeLimitSeconds?: number | null;
  items: GeneratedItem[];
}): Promise<string> {
  const { data, error } = await createAdminClient().rpc("create_attempt", {
    p_attempt: {
      user_id: attempt.userId,
      mode: attempt.mode,
      challenge_id: attempt.challengeId ?? "",
      module_ids: attempt.moduleIds,
      question_types: attempt.types,
      question_count: attempt.items.length,
      time_limit_seconds: attempt.timeLimitSeconds ?? "",
    },
    p_items: attempt.items,
  });
  if (error || !data) {
    console.error("[insertAttempt]", error?.message);
    throw new ActionError("INTERNAL");
  }
  return data as string;
}

export async function finalizeStaleAttempts(userId: string | null): Promise<void> {
  const { error } = await createAdminClient().rpc("finalize_stale_attempts", { p_user_id: userId });
  if (error) console.error("[finalizeStaleAttempts]", error.message);
}

"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { ActionError, runAction } from "@/lib/server/action";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { gradeAnswer } from "@/lib/quiz/grade";
import { hasPassedAssessment } from "@/lib/quiz/score";
import { MAX_QUESTIONS } from "@/lib/quiz/select";
import {
  finalizeStaleAttempts,
  generateAttemptItems,
  insertAttempt,
  loadPublishedModules,
} from "@/lib/server/quiz";
import { uuid } from "@/lib/validation/common";
import { startAttemptSchema, submitAnswerSchema } from "@/lib/validation/schemas";
import type { ActionResult } from "@/lib/result";
import type { Choice, QuestionType, QuizAttemptRow } from "@/types/db";

const ALL_TYPES: QuestionType[] = ["multiple_choice", "identification", "true_false"];

/**
 * Start a practice, weak-spots or challenge attempt. Questions are generated
 * here and stored with their answers; the browser only ever gets prompts.
 */
export async function startAttempt(input: unknown): Promise<ActionResult<{ attemptId: string }>> {
  return runAction("startAttempt", async () => {
    const ctx = await requireUser();
    await enforceRateLimit("startAttemptUser", ctx.user.id);
    const v = startAttemptSchema.parse(input);
    const admin = createAdminClient();
    await finalizeStaleAttempts(ctx.user.id);

    if (v.mode === "practice") {
      const modules = await loadPublishedModules(v.moduleIds);
      const types = Array.from(new Set(v.types));
      const items = await generateAttemptItems({ modules, types, count: v.count });
      const attemptId = await insertAttempt({
        userId: ctx.user.id,
        mode: "practice",
        moduleIds: modules.map((m) => m.id),
        types,
        items,
      });
      return { attemptId };
    }

    if (v.mode === "weak_spots") {
      // Recomputed server-side (the client's list is never trusted).
      const { data: weak, error } = await ctx.supabase.rpc("get_weak_items", {
        p_module_ids: v.moduleIds ?? null,
      });
      if (error) throw new ActionError("INTERNAL");
      const rows = (weak ?? []) as { key_term_id: string | null; manual_question_id: string | null }[];
      const termIds = new Set(rows.map((r) => r.key_term_id).filter((x): x is string => Boolean(x)));
      const manualIds = new Set(rows.map((r) => r.manual_question_id).filter((x): x is string => Boolean(x)));
      if (termIds.size + manualIds.size === 0) {
        throw new ActionError("NOT_ENOUGH_QUESTIONS", "No weak spots yet — keep practicing!");
      }
      const [t, m] = await Promise.all([
        termIds.size ? admin.from("key_terms").select("module_id").in("id", [...termIds]) : { data: [] },
        manualIds.size ? admin.from("manual_questions").select("module_id").in("id", [...manualIds]) : { data: [] },
      ]);
      const moduleIds = [...(t.data ?? []), ...(m.data ?? [])].map((r) => (r as { module_id: string }).module_id);
      const modules = await loadPublishedModules(moduleIds);
      const types = Array.from(new Set(v.types));
      let items;
      try {
        items = await generateAttemptItems({ modules, types, count: v.count, onlyTermIds: termIds, onlyManualIds: manualIds });
      } catch (err) {
        if (err instanceof ActionError && err.code === "NOT_ENOUGH_QUESTIONS") {
          throw new ActionError("NOT_ENOUGH_QUESTIONS", "No weak spots yet — keep practicing!");
        }
        throw err;
      }
      const attemptId = await insertAttempt({
        userId: ctx.user.id,
        mode: "weak_spots",
        moduleIds: modules.map((x) => x.id),
        types,
        items,
      });
      return { attemptId };
    }

    // Challenge content comes from the admin configuration. Students may choose
    // a per-attempt timer within the validated 60–3600 second bounds.
    const { data: challenge } = await admin
      .from("challenges")
      .select("id, question_types, question_count, time_limit_seconds, is_active, starts_at, ends_at")
      .eq("id", v.challengeId)
      .maybeSingle();
    const now = Date.now();
    if (
      !challenge ||
      !challenge.is_active ||
      Date.parse(challenge.starts_at) > now ||
      (challenge.ends_at && Date.parse(challenge.ends_at) <= now)
    ) {
      throw new ActionError("CHALLENGE_CLOSED");
    }

    // One open attempt per challenge: finish any earlier one first.
    const { data: open } = await admin
      .from("quiz_attempts")
      .select("id")
      .eq("user_id", ctx.user.id)
      .eq("challenge_id", challenge.id)
      .eq("status", "in_progress");
    for (const a of open ?? []) await admin.rpc("finalize_attempt", { p_attempt_id: a.id });

    const { data: links } = await admin.from("challenge_modules").select("module_id").eq("challenge_id", challenge.id);
    const pool = (links ?? []).map((l) => l.module_id as string);
    // Count, timer and types always come from the challenge row; only the scope
    // (all, one module, or a mix) is the student's choice, limited to the pool.
    let scope = pool;
    if (v.moduleIds) {
      const chosen = Array.from(new Set(v.moduleIds));
      const poolSet = new Set(pool);
      if (!chosen.every((id) => poolSet.has(id))) throw new ActionError("VALIDATION");
      scope = chosen;
    }
    const modules = await loadPublishedModules(scope);
    const types = challenge.question_types as QuestionType[];
    const items = await generateAttemptItems({ modules, types, count: challenge.question_count });
    const attemptId = await insertAttempt({
      userId: ctx.user.id,
      mode: "challenge",
      challengeId: challenge.id,
      moduleIds: modules.map((x) => x.id),
      types,
      timeLimitSeconds: v.timeLimitSeconds ?? challenge.time_limit_seconds,
      items,
    });
    return { attemptId };
  });
}

/** "Retry wrong ones": a new practice attempt limited to the missed terms/questions of a finished attempt. */
export async function retryWrong(attemptId: unknown): Promise<ActionResult<{ attemptId: string }>> {
  return runAction("retryWrong", async () => {
    const ctx = await requireUser();
    await enforceRateLimit("startAttemptUser", ctx.user.id);
    const id = uuid.parse(attemptId);
    const admin = createAdminClient();
    const { data: source } = await admin
      .from("quiz_attempts")
      .select("id, user_id, mode, status, module_ids, question_types")
      .eq("id", id)
      .eq("user_id", ctx.user.id)
      .maybeSingle();
    if (!source || source.status !== "finished" || source.mode === "challenge") throw new ActionError("NOT_FOUND");

    const { data: wrong } = await admin
      .from("quiz_attempt_items")
      .select("key_term_id, manual_question_id")
      .eq("attempt_id", id)
      .eq("is_correct", false);
    const termIds = new Set((wrong ?? []).map((w) => w.key_term_id).filter((x): x is string => Boolean(x)));
    const manualIds = new Set((wrong ?? []).map((w) => w.manual_question_id).filter((x): x is string => Boolean(x)));
    if (termIds.size + manualIds.size === 0) throw new ActionError("NOT_ENOUGH_QUESTIONS", "Nothing to retry — you got everything right!");

    const modules = await loadPublishedModules(source.module_ids as string[]);
    const types = (source.question_types as QuestionType[]) ?? ALL_TYPES;
    const items = await generateAttemptItems({
      modules,
      types,
      count: Math.min(MAX_QUESTIONS, Math.max(termIds.size + manualIds.size, 5)),
      onlyTermIds: termIds,
      onlyManualIds: manualIds,
    });
    const newId = await insertAttempt({
      userId: ctx.user.id,
      mode: "practice",
      moduleIds: modules.map((m) => m.id),
      types,
      items,
    });
    return { attemptId: newId };
  });
}

type PracticeFeedback = {
  isCorrect: boolean;
  correctAnswer: string;
  correctChoiceId: string | null;
  explanation: string | null;
};

/**
 * Grade one answer on the server. First answer is final. Challenges are
 * rejected after started_at + time limit + 5 s, and get no feedback.
 */
export async function submitAnswer(
  input: unknown,
): Promise<ActionResult<{ mode: "practice"; feedback: PracticeFeedback } | { mode: "challenge"; ok: true }>> {
  return runAction("submitAnswer", async () => {
    const ctx = await requireUser();
    await enforceRateLimit("submitAnswerUser", ctx.user.id);
    const { attemptId, itemId, answer } = submitAnswerSchema.parse(input);
    const admin = createAdminClient();

    const { data: attempt } = await admin
      .from("quiz_attempts")
      .select("id, mode, status")
      .eq("id", attemptId)
      .eq("user_id", ctx.user.id)
      .maybeSingle();
    if (!attempt) throw new ActionError("NOT_FOUND");
    if (attempt.status !== "in_progress") throw new ActionError("NOT_IN_PROGRESS");

    const { data: item } = await admin
      .from("quiz_attempt_items")
      .select("id, type, choices, correct_answer, accepted_answers, explanation, is_correct")
      .eq("id", itemId)
      .eq("attempt_id", attemptId)
      .maybeSingle();
    if (!item) throw new ActionError("NOT_FOUND");
    if (item.is_correct !== null) throw new ActionError("ALREADY_ANSWERED");

    const given = (answer ?? "").trim();
    const isCorrect = gradeAnswer(item.type as QuestionType, given, item.correct_answer, item.accepted_answers ?? []);

    const { data: code, error } = await admin.rpc("record_answer", {
      p_attempt_id: attemptId,
      p_item_id: itemId,
      p_user_id: ctx.user.id,
      p_answer: given,
      p_is_correct: isCorrect,
    });
    if (error) throw new ActionError("INTERNAL");
    if (code !== "OK") throw new ActionError(code as "NOT_FOUND" | "NOT_IN_PROGRESS" | "TIME_UP" | "ALREADY_ANSWERED");

    if (attempt.mode === "challenge") return { mode: "challenge" as const, ok: true as const };

    const choices = (item.choices as Choice[] | null) ?? null;
    const correctText =
      item.type === "multiple_choice"
        ? choices?.find((c) => c.id === item.correct_answer)?.text ?? item.correct_answer
        : item.correct_answer;
    return {
      mode: "practice" as const,
      feedback: {
        isCorrect,
        correctAnswer: correctText,
        correctChoiceId: item.type === "multiple_choice" ? item.correct_answer : null,
        explanation: item.explanation ?? null,
      },
    };
  });
}

/** Finish an attempt (unanswered = wrong) and return its shared pass/fail result. */
export async function finishAttempt(
  attemptId: unknown,
): Promise<ActionResult<{ mode: QuizAttemptRow["mode"]; passed: boolean }>> {
  return runAction("finishAttempt", async () => {
    const ctx = await requireUser();
    const id = uuid.parse(attemptId);
    const admin = createAdminClient();
    const { data: attempt } = await admin
      .from("quiz_attempts")
      .select("id")
      .eq("id", id)
      .eq("user_id", ctx.user.id)
      .maybeSingle();
    if (!attempt) throw new ActionError("NOT_FOUND");

    const { data: finished, error } = await admin.rpc("finalize_attempt", { p_attempt_id: id });
    if (error) throw new ActionError("INTERNAL");
    const row = finished as QuizAttemptRow;

    if (row.mode === "challenge") {
      revalidatePath("/challenge/leaderboard");
      revalidatePath("/challenge");
    }

    return {
      mode: row.mode,
      passed: hasPassedAssessment(row.correct_count, row.question_count),
    };
  });
}

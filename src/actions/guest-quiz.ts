"use server";

import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { ActionError, runAction } from "@/lib/server/action";
import { enforceIpRateLimit } from "@/lib/security/rate-limit";
import { gradeAnswer } from "@/lib/quiz/grade";
import { challengeScore, practiceScore, type ChallengeBreakdown } from "@/lib/quiz/score";
import { MAX_QUESTIONS } from "@/lib/quiz/select";
import { generateAttemptItems, loadPublishedModules } from "@/lib/server/quiz";
import { seal, unseal } from "@/lib/guest/seal";
import { GUEST_ATTEMPT_PREFIX } from "@/lib/guest/ids";
import { questionType, uuid } from "@/lib/validation/common";
import type { ActionResult } from "@/lib/result";
import type { Choice, QuestionType } from "@/types/db";

/**
 * Guest quizzes (no account). Questions are generated exactly like an account's, but
 * nothing is stored: the browser keeps the attempt, and the answer key travels with it
 * sealed (src/lib/guest/seal.ts). Answers are graded here, so the browser never holds
 * an answer before the question is answered. Guest runs are never ranked.
 */

const SEALED_TTL_MS = 24 * 60 * 60 * 1000;
/** Same grace period the database allows account challenges. */
const CHALLENGE_GRACE_MS = 5_000;

type SealedItem = {
  type: QuestionType;
  answer: string;
  accepted: string[];
  explanation: string | null;
  choices: Choice[] | null;
};

type SealedKey = {
  id: string;
  mode: "practice" | "challenge";
  issuedAt: number;
  timeLimitSeconds: number | null;
  /** Challenge answers stay hidden while the challenge runs (same rule as accounts). */
  revealAnswers: boolean;
  items: SealedItem[];
};

export type GuestPublicItem = {
  position: number;
  type: QuestionType;
  prompt: string;
  prompt_image_path: string | null;
  choices: Choice[] | null;
  section_id: string | null;
  key_term_id: string | null;
  manual_question_id: string | null;
};

export type GuestStartedAttempt = {
  id: string;
  mode: "practice" | "challenge";
  challengeId: string | null;
  challengeTitle: string | null;
  moduleIds: string[];
  types: QuestionType[];
  timeLimitSeconds: number | null;
  startedAt: string;
  label: string | null;
  items: GuestPublicItem[];
  sealed: string;
};

const types = z.array(questionType).min(1, "Pick at least one question type.").max(3);

const guestStartSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("practice"),
    moduleIds: z.array(uuid).min(1).max(50),
    types,
    count: z.number().int().min(1).max(MAX_QUESTIONS),
    // "Retry wrong ones": limit the pool to these terms / questions.
    onlyTermIds: z.array(uuid).max(MAX_QUESTIONS).optional(),
    onlyManualIds: z.array(uuid).max(MAX_QUESTIONS).optional(),
  }),
  z.object({
    mode: z.literal("challenge"),
    challengeId: uuid,
    moduleIds: z.array(uuid).min(1).max(50).optional(),
    timeLimitSeconds: z.number().int().min(60).max(3600).optional(),
  }),
]);

const sealedToken = z.string().min(10).max(200_000);
const guestAnswerSchema = z.object({
  sealed: sealedToken,
  position: z.number().int().min(1).max(MAX_QUESTIONS),
  answer: z.string().max(300).nullable(),
});
const guestFinishSchema = z.object({
  sealed: sealedToken,
  answers: z.array(z.string().max(300).nullable()).max(MAX_QUESTIONS),
});

/** Label shown on each question (module name for one module, else the challenge title). */
async function attemptLabel(moduleIds: string[], fallback: string | null): Promise<string | null> {
  if (moduleIds.length !== 1) return fallback;
  const { data } = await createAdminClient()
    .from("modules")
    .select("title, subject:subjects(name)")
    .eq("id", moduleIds[0])
    .maybeSingle();
  if (!data) return fallback;
  const subject = Array.isArray(data.subject) ? data.subject[0] : data.subject;
  return (subject as { name?: string } | null)?.name ?? (data.title as string);
}

export async function guestStartAttempt(input: unknown): Promise<ActionResult<GuestStartedAttempt>> {
  return runAction("guestStartAttempt", async () => {
    await enforceIpRateLimit("guestStartAttemptIp");
    const v = guestStartSchema.parse(input);
    const admin = createAdminClient();

    let mode: "practice" | "challenge" = "practice";
    let challengeId: string | null = null;
    let challengeTitle: string | null = null;
    let revealAnswers = true;
    let timeLimitSeconds: number | null = null;
    let questionTypes: QuestionType[];
    let items;
    let moduleIds: string[];

    if (v.mode === "practice") {
      const modules = await loadPublishedModules(v.moduleIds);
      questionTypes = Array.from(new Set(v.types));
      const onlyTermIds = v.onlyTermIds?.length ? new Set(v.onlyTermIds) : undefined;
      const onlyManualIds = v.onlyManualIds?.length ? new Set(v.onlyManualIds) : undefined;
      const retry = Boolean(onlyTermIds || onlyManualIds);
      items = await generateAttemptItems({
        modules,
        types: questionTypes,
        count: v.count,
        onlyTermIds: retry ? (onlyTermIds ?? new Set()) : undefined,
        onlyManualIds: retry ? (onlyManualIds ?? new Set()) : undefined,
      });
      moduleIds = modules.map((m) => m.id);
    } else {
      mode = "challenge";
      const { data: challenge } = await admin
        .from("challenges")
        .select("id, title, question_types, question_count, time_limit_seconds, is_active, starts_at, ends_at")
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
      const { data: links } = await admin.from("challenge_modules").select("module_id").eq("challenge_id", challenge.id);
      const pool = (links ?? []).map((l) => l.module_id as string);
      let scope = pool;
      if (v.moduleIds) {
        const chosen = Array.from(new Set(v.moduleIds));
        const poolSet = new Set(pool);
        if (!chosen.every((id) => poolSet.has(id))) throw new ActionError("VALIDATION");
        scope = chosen;
      }
      const modules = await loadPublishedModules(scope);
      questionTypes = challenge.question_types as QuestionType[];
      items = await generateAttemptItems({ modules, types: questionTypes, count: challenge.question_count });
      moduleIds = modules.map((m) => m.id);
      challengeId = challenge.id as string;
      challengeTitle = challenge.title as string;
      timeLimitSeconds = v.timeLimitSeconds ?? (challenge.time_limit_seconds as number);
      // Accounts only see a challenge's answers after it ends; guests follow the same rule.
      revealAnswers = false;
    }

    const id = `${GUEST_ATTEMPT_PREFIX}${crypto.randomUUID()}`;
    const issuedAt = Date.now();
    const key: SealedKey = {
      id,
      mode,
      issuedAt,
      timeLimitSeconds,
      revealAnswers,
      items: items.map((i) => ({
        type: i.type,
        answer: i.correct_answer,
        accepted: i.accepted_answers,
        explanation: i.explanation,
        choices: i.choices,
      })),
    };

    return {
      id,
      mode,
      challengeId,
      challengeTitle,
      moduleIds,
      types: questionTypes,
      timeLimitSeconds,
      startedAt: new Date(issuedAt).toISOString(),
      label: await attemptLabel(moduleIds, challengeTitle),
      items: items.map((i, idx) => ({
        position: idx + 1,
        type: i.type,
        prompt: i.prompt,
        prompt_image_path: i.prompt_image_path,
        choices: i.choices,
        section_id: i.section_id,
        key_term_id: i.key_term_id,
        manual_question_id: i.manual_question_id,
      })),
      sealed: seal(key),
    };
  });
}

function openKey(token: string): SealedKey {
  const key = unseal<SealedKey>(token);
  if (!key || Date.now() - key.issuedAt > SEALED_TTL_MS) {
    throw new ActionError("NOT_IN_PROGRESS", "This quiz has expired. Start a new one.");
  }
  return key;
}

function correctText(item: SealedItem): string {
  if (item.type === "multiple_choice") return item.choices?.find((c) => c.id === item.answer)?.text ?? item.answer;
  if (item.type === "true_false") return item.answer === "true" ? "True" : "False";
  return item.answer;
}

export type GuestFeedback = {
  isCorrect: boolean;
  correctAnswer: string;
  correctChoiceId: string | null;
  explanation: string | null;
};

/** Grade one guest answer. Practice gets feedback; challenges get none until the end. */
export async function guestSubmitAnswer(
  input: unknown,
): Promise<ActionResult<{ mode: "practice"; feedback: GuestFeedback } | { mode: "challenge" }>> {
  return runAction("guestSubmitAnswer", async () => {
    await enforceIpRateLimit("guestAnswerIp");
    const { sealed, position, answer } = guestAnswerSchema.parse(input);
    const key = openKey(sealed);
    const item = key.items[position - 1];
    if (!item) throw new ActionError("NOT_FOUND");

    if (key.mode === "challenge") {
      if (
        key.timeLimitSeconds &&
        Date.now() > key.issuedAt + key.timeLimitSeconds * 1000 + CHALLENGE_GRACE_MS
      ) {
        throw new ActionError("TIME_UP");
      }
      return { mode: "challenge" as const };
    }

    const isCorrect = gradeAnswer(item.type, (answer ?? "").trim(), item.answer, item.accepted);
    return {
      mode: "practice" as const,
      feedback: {
        isCorrect,
        correctAnswer: correctText(item),
        correctChoiceId: item.type === "multiple_choice" ? item.answer : null,
        explanation: item.explanation,
      },
    };
  });
}

export type GuestFinishedAttempt = {
  correctCount: number;
  score: number;
  durationMs: number;
  finishedAt: string;
  breakdown: ChallengeBreakdown | null;
  /** Per item, in order. Answers are null while a challenge's answers stay hidden. */
  items: {
    isCorrect: boolean;
    correctAnswer: string | null;
    correctText: string | null;
    explanation: string | null;
  }[];
  answersHidden: boolean;
};

/** Grade a whole guest attempt (unanswered = wrong) and score it like an account's. */
export async function guestFinishAttempt(input: unknown): Promise<ActionResult<GuestFinishedAttempt>> {
  return runAction("guestFinishAttempt", async () => {
    await enforceIpRateLimit("guestAnswerIp");
    const { sealed, answers } = guestFinishSchema.parse(input);
    const key = openKey(sealed);

    const graded = key.items.map((item, idx) => {
      const given = (answers[idx] ?? "").trim();
      return given ? gradeAnswer(item.type, given, item.answer, item.accepted) : false;
    });
    const correctCount = graded.filter(Boolean).length;
    const elapsed = Math.max(1_000, Date.now() - key.issuedAt);
    const durationMs = key.timeLimitSeconds ? Math.min(elapsed, key.timeLimitSeconds * 1000) : elapsed;

    let score = practiceScore(correctCount);
    let breakdown: ChallengeBreakdown | null = null;
    if (key.mode === "challenge" && key.timeLimitSeconds) {
      breakdown = challengeScore(correctCount, durationMs, key.timeLimitSeconds, key.items.length);
      score = breakdown.score;
    }

    return {
      correctCount,
      score,
      durationMs,
      finishedAt: new Date().toISOString(),
      breakdown,
      answersHidden: !key.revealAnswers,
      items: key.items.map((item, idx) => ({
        isCorrect: graded[idx],
        correctAnswer: key.revealAnswers ? item.answer : null,
        correctText: key.revealAnswers ? correctText(item) : null,
        explanation: key.revealAnswers ? item.explanation : null,
      })),
    };
  });
}

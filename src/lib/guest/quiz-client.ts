// Guest quiz flow in the browser: the server generates and grades, the device keeps it.
import { guestFinishAttempt, guestStartAttempt, guestSubmitAnswer, type GuestFeedback } from "@/actions/guest-quiz";
import { getGuestAttempt, saveGuestAttempt, updateGuestAttempt, type GuestAttempt } from "./store";

type Failure = { ok: false; message: string };

export type GuestStartInput =
  | {
      mode: "practice";
      moduleIds: string[];
      types: GuestAttempt["question_types"];
      count: number;
      onlyTermIds?: string[];
      onlyManualIds?: string[];
    }
  | { mode: "challenge"; challengeId: string; moduleIds?: string[]; timeLimitSeconds?: number };

export async function startGuestQuiz(input: GuestStartInput): Promise<{ ok: true; attemptId: string } | Failure> {
  const res = await guestStartAttempt(input);
  if (!res.ok) return { ok: false, message: res.message };
  const a = res.data;
  saveGuestAttempt({
    id: a.id,
    mode: a.mode,
    status: "in_progress",
    challenge_id: a.challengeId,
    challenge_title: a.challengeTitle,
    module_ids: a.moduleIds,
    question_types: a.types,
    question_count: a.items.length,
    correct_count: 0,
    score: 0,
    time_limit_seconds: a.timeLimitSeconds,
    started_at: a.startedAt,
    finished_at: null,
    duration_ms: null,
    breakdown: null,
    sealed: a.sealed,
    items: a.items.map((i) => ({
      id: `${a.id}-${i.position}`,
      position: i.position,
      type: i.type,
      moduleTitle: a.label,
      section_id: i.section_id,
      key_term_id: i.key_term_id,
      manual_question_id: i.manual_question_id,
      prompt: i.prompt,
      prompt_image_path: i.prompt_image_path,
      choices: i.choices,
      given_answer: null,
      is_correct: null,
      correct_answer: null,
      correct_text: null,
      explanation: null,
    })),
  });
  return { ok: true, attemptId: a.id };
}

export async function answerGuestQuiz(
  attemptId: string,
  itemId: string,
  answer: string,
): Promise<
  | { ok: true; mode: "practice"; feedback: GuestFeedback }
  | { ok: true; mode: "challenge" }
  | (Failure & { timeUp?: boolean })
> {
  const attempt = getGuestAttempt(attemptId);
  if (!attempt) return { ok: false, message: "This quiz session was not found." };
  if (attempt.status !== "in_progress") return { ok: false, message: "This quiz has already finished." };
  const item = attempt.items.find((i) => i.id === itemId);
  if (!item) return { ok: false, message: "Question not found." };
  if (item.given_answer !== null) return { ok: false, message: "This question was already answered." };

  const given = answer.trim();
  const res = await guestSubmitAnswer({ sealed: attempt.sealed, position: item.position, answer: given });
  if (!res.ok) return { ok: false, message: res.message, timeUp: res.code === "TIME_UP" || res.code === "NOT_IN_PROGRESS" };

  const result = res.data;
  updateGuestAttempt(attemptId, (a) => ({
    ...a,
    items: a.items.map((i) =>
      i.id !== itemId
        ? i
        : result.mode === "practice"
          ? {
              ...i,
              given_answer: given,
              is_correct: result.feedback.isCorrect,
              correct_answer: result.feedback.correctChoiceId ?? result.feedback.correctAnswer,
              correct_text: result.feedback.correctAnswer,
              explanation: result.feedback.explanation,
            }
          : { ...i, given_answer: given },
    ),
  }));
  return result.mode === "practice"
    ? { ok: true, mode: "practice", feedback: result.feedback }
    : { ok: true, mode: "challenge" };
}

export async function finishGuestQuiz(attemptId: string): Promise<{ ok: true; attempt: GuestAttempt } | Failure> {
  const attempt = getGuestAttempt(attemptId);
  if (!attempt) return { ok: false, message: "This quiz session was not found." };
  if (attempt.status === "finished") return { ok: true, attempt };

  const res = await guestFinishAttempt({
    sealed: attempt.sealed,
    answers: attempt.items.map((i) => i.given_answer),
  });
  if (!res.ok) return { ok: false, message: res.message };
  const done = res.data;
  const finished = updateGuestAttempt(attemptId, (a) => ({
    ...a,
    status: "finished",
    correct_count: done.correctCount,
    score: done.score,
    finished_at: done.finishedAt,
    duration_ms: done.durationMs,
    breakdown: done.breakdown,
    items: a.items.map((i, idx) => {
      const graded = done.items[idx];
      if (!graded) return i;
      return {
        ...i,
        is_correct: graded.isCorrect,
        correct_answer: graded.correctAnswer ?? i.correct_answer,
        correct_text: graded.correctText ?? i.correct_text,
        explanation: graded.explanation ?? i.explanation,
      };
    }),
  }));
  return finished ? { ok: true, attempt: finished } : { ok: false, message: "Quiz results could not be saved." };
}

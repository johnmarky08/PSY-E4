"use client";

import React, { useMemo, useState, useSyncExternalStore, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  Lock,
  RotateCcw,
  Target,
  Trophy,
  XCircle,
} from "lucide-react";
import { retryWrong, startAttempt } from "@/actions/quiz";
import { CountUp } from "@/components/ui/MotionPrimitives";
import type {
  EnrichedResultItem,
  PreviewTermWithModule,
} from "@/lib/data/practice";
import type { ResultsData } from "@/lib/data/quiz";
import { formatDuration } from "@/lib/dates/week";
import {
  createPreviewAttempt,
  finishPreviewAttempt,
  getPreviewAttemptById,
  getPreviewBreakdown,
} from "@/lib/preview-store";
import type { QuestionType } from "@/types/db";
import { GuestPrompt } from "@/components/guest/GuestMode";
import { startGuestQuiz } from "@/lib/guest/quiz-client";
import { getGuestAttempt } from "@/lib/guest/store";

type DisplayResults = Omit<ResultsData, "items"> & {
  items: EnrichedResultItem[] | null;
};

export function ResultsView({
  data,
  isPreviewMode = false,
  isGuestAttempt = false,
  isGuest = false,
  previewTerms = [],
}: {
  data: DisplayResults;
  isPreviewMode?: boolean;
  /** A guest attempt (device-only): retries start new guest quizzes. */
  isGuestAttempt?: boolean;
  /** No account: challenge runs are unranked, so show the join prompt. */
  isGuest?: boolean;
  previewTerms?: PreviewTermWithModule[];
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<"all" | "missed" | "correct">("all");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [retryAllPending, startRetryAllTransition] = useTransition();
  const [retryMissedPending, startRetryMissedTransition] = useTransition();
  const pending = retryAllPending || retryMissedPending;

  const { attempt, items, breakdown } = data;
  const isChallenge = attempt.mode === "challenge";
  const pct = attempt.question_count
    ? Math.round((attempt.correct_count / attempt.question_count) * 100)
    : 0;
  const missedCount = Math.max(0, attempt.question_count - attempt.correct_count);

  const encouragement =
    pct >= 80
      ? "Strong recall! Keep building on your momentum."
      : pct >= 50
        ? "Good progress. Review the items below to lock every concept in."
        : "Every attempt is a chance to learn.";

  const filteredItems = useMemo(() => {
    if (!items) return null;
    if (filter === "missed") return items.filter((i) => !i.is_correct);
    if (filter === "correct") return items.filter((i) => i.is_correct);
    return items;
  }, [filter, items]);

  function handleTryAgain() {
    setErrorMsg(null);
    startRetryAllTransition(async () => {
      if (isGuestAttempt) {
        const types = ((attempt.question_types as QuestionType[])?.length
          ? attempt.question_types
          : ["multiple_choice", "identification", "true_false"]) as QuestionType[];
        const created =
          isChallenge && attempt.challenge_id
            ? await startGuestQuiz({
                mode: "challenge",
                challengeId: attempt.challenge_id,
                timeLimitSeconds: attempt.time_limit_seconds ?? undefined,
              })
            : await startGuestQuiz({
                mode: "practice",
                moduleIds: (attempt.module_ids as string[]) ?? [],
                types,
                count: attempt.question_count || 10,
              });
        if (!created.ok) {
          setErrorMsg(created.message);
          return;
        }
        router.push(isChallenge ? `/challenge/${created.attemptId}` : `/practice/${created.attemptId}`);
        return;
      }
      if (isPreviewMode) {
        const modIds = (attempt.module_ids as string[])?.length
          ? (attempt.module_ids as string[])
          : Array.from(new Set(previewTerms.map((t) => t.module_id))).slice(0, 1);
        const types = ((attempt.question_types as QuestionType[])?.length
          ? attempt.question_types
          : ["multiple_choice", "identification", "true_false"]) as QuestionType[];

        const created = createPreviewAttempt({
          mode: attempt.mode,
          moduleIds: modIds,
          types,
          count: attempt.question_count || 10,
          terms: previewTerms,
          timeLimitSeconds: attempt.time_limit_seconds,
          challengeId: attempt.challenge_id,
          challengeTitle: data.challenge?.title ?? null,
        });
        if (!created.ok) {
          setErrorMsg(created.message);
          return;
        }
        router.push(
          isChallenge
            ? `/challenge/${created.attemptId}`
            : `/practice/${created.attemptId}`,
        );
        return;
      }

      if (isChallenge && attempt.challenge_id) {
        const res = await startAttempt({
          mode: "challenge",
          challengeId: attempt.challenge_id,
          timeLimitSeconds: attempt.time_limit_seconds ?? undefined,
        });
        if (!res.ok) {
          setErrorMsg(res.message);
          return;
        }
        router.push(`/challenge/${res.data.attemptId}`);
        return;
      }

      const modIds = (attempt.module_ids as string[]) ?? [];
      const types = ((attempt.question_types as QuestionType[])?.length
        ? attempt.question_types
        : ["multiple_choice", "identification", "true_false"]) as QuestionType[];

      const res = await startAttempt({
        mode: "practice",
        moduleIds: modIds,
        types,
        count: attempt.question_count || 10,
      });
      if (!res.ok) {
        setErrorMsg(res.message);
        return;
      }
      router.push(`/practice/${res.data.attemptId}`);
    });
  }

  function handleRetryMissed() {
    setErrorMsg(null);
    startRetryMissedTransition(async () => {
      if (isGuestAttempt) {
        const missed = (items ?? []).filter((i) => !i.is_correct);
        const onlyTermIds = Array.from(new Set(missed.map((i) => i.key_term_id).filter((x): x is string => Boolean(x))));
        const onlyManualIds = Array.from(
          new Set(missed.map((i) => i.manual_question_id).filter((x): x is string => Boolean(x))),
        );
        if (onlyTermIds.length + onlyManualIds.length === 0) {
          setErrorMsg("Nothing to retry — you got everything right!");
          return;
        }
        const created = await startGuestQuiz({
          mode: "practice",
          moduleIds: (attempt.module_ids as string[]) ?? [],
          types: ((attempt.question_types as QuestionType[])?.length
            ? attempt.question_types
            : ["multiple_choice", "identification", "true_false"]) as QuestionType[],
          count: Math.min(100, Math.max(5, onlyTermIds.length + onlyManualIds.length)),
          onlyTermIds,
          onlyManualIds,
        });
        if (!created.ok) {
          setErrorMsg(created.message);
          return;
        }
        router.push(`/practice/${created.attemptId}`);
        return;
      }
      if (isPreviewMode) {
        const missedTermIds = new Set(
          (items ?? [])
            .filter((i) => !i.is_correct && i.key_term_id)
            .map((i) => i.key_term_id as string),
        );
        const modIds = (attempt.module_ids as string[]) ?? [];
        const created = createPreviewAttempt({
          mode: "practice",
          moduleIds: modIds,
          types: (attempt.question_types as QuestionType[]) ?? [
            "multiple_choice",
            "identification",
            "true_false",
          ],
          count: Math.max(5, missedTermIds.size),
          terms: previewTerms,
          onlyTermIds: missedTermIds.size ? missedTermIds : undefined,
        });
        if (!created.ok) {
          setErrorMsg(created.message);
          return;
        }
        router.push(`/practice/${created.attemptId}`);
        return;
      }

      const res = await retryWrong(attempt.id);
      if (!res.ok) {
        setErrorMsg(res.message);
        return;
      }
      router.push(`/practice/${res.data.attemptId}`);
    });
  }

  return (
    <div className="min-h-[calc(100dvh-4rem)] w-full max-w-full overflow-x-clip bg-[#0B220E] px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <div className="mx-auto max-w-3xl space-y-5">
        {/* TOP SUMMARY CARD (Quiz Results.png top card) */}
        <section
          data-sr="scale" suppressHydrationWarning
          aria-label="Quiz summary"
          className="rounded-3xl border border-[#ddead1] bg-white p-6 text-center shadow-card sm:p-9"
        >
          {/* SVG-free Conic Gradient Percentage Ring */}
          <div
            data-pq-theme-progress-ring=""
            className="mx-auto flex h-28 w-28 items-center justify-center rounded-full p-2.5 sm:h-32 sm:w-32"
            style={{ "--pq-progress-angle": `${pct * 3.6}deg` } as React.CSSProperties}
          >
            <div className="flex h-full w-full items-center justify-center rounded-full bg-white">
              <CountUp
                value={pct}
                suffix="%"
                className="text-2xl font-bold text-[#0F2E12] sm:text-3xl"
              />
            </div>
          </div>

          <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#245A1F] sm:text-xs">
            {isChallenge
              ? "Challenge Complete"
              : attempt.mode === "weak_spots"
                ? "Weak Spots Complete"
                : "Practice Complete"}
          </p>

          <h1 className="mt-1.5 text-2xl font-bold text-[#0F2E12] sm:text-4xl">
            {attempt.correct_count} of {attempt.question_count} correct
          </h1>

          {/* Challenge Speed-Bonus Breakdown */}
          {breakdown && (
            <div className="mx-auto mt-4 inline-flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-[#c7ddb5] bg-[#EEF3E9] px-4 py-2 text-xs font-semibold text-[#0F2E12] sm:text-sm">
              <span className="inline-flex items-center gap-1 text-[#245A1F]">
                <Trophy className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                <span>{breakdown.score} pts</span>
              </span>
              <span className="text-[#849669]" aria-hidden="true">
                |
              </span>
              <span className="font-medium text-[#4b6043]">
                Base {breakdown.base} + Speed {breakdown.speedBonus}
              </span>
              {attempt.duration_ms !== null && (
                <>
                  <span className="text-[#849669]" aria-hidden="true">
                    |
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-[#4b6043]">
                    <Clock className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                    <span>{formatDuration(attempt.duration_ms)}</span>
                  </span>
                </>
              )}
            </div>
          )}

          <p className="mt-2.5 text-xs text-[#606F49] sm:text-sm">
            {encouragement}
          </p>

          {errorMsg && (
            <div
              role="alert"
              className="mx-auto mt-4 flex max-w-md items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-800"
            >
              <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
            <button
              type="button"
              disabled={pending}
              onClick={handleTryAgain}
              aria-busy={retryAllPending}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#245A1F] px-5 py-2.5 text-xs font-semibold text-white transition-all active:scale-[0.98] hover:bg-[#3F7A2E] disabled:opacity-50 sm:text-sm cursor-pointer"
            >
              {retryAllPending ? (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
              ) : (
                <RotateCcw className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              )}
              <span>Try Again</span>
            </button>

            {!isChallenge && missedCount > 0 && missedCount < attempt.question_count && (
              <button
                type="button"
                disabled={pending}
                onClick={handleRetryMissed}
                aria-busy={retryMissedPending}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#87ab69] bg-[#EEF3E9] px-4 py-2.5 text-xs font-semibold text-[#0F2E12] transition-colors hover:bg-[#E2F0DA] disabled:opacity-50 sm:text-sm cursor-pointer"
              >
                {retryMissedPending ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#245A1F]" strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Target className="h-4 w-4 text-[#245A1F]" strokeWidth={2} aria-hidden="true" />
                )}
                <span>Retry {missedCount} missed</span>
              </button>
            )}

            <Link
              href={isChallenge ? "/challenge" : "/practice"}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#c7ddb5] bg-white px-5 py-2.5 text-xs font-semibold text-[#0F2E12] transition-colors hover:bg-[#F4F7F1] sm:text-sm cursor-pointer"
            >
              {isChallenge ? "Back to Challenge" : "Back to Practice"}
            </Link>
          </div>
        </section>

        {(isGuest || isGuestAttempt) && isChallenge && (
          <GuestPrompt
            title="This Run Isn't on the Leaderboard"
            message={
              isGuest
                ? "Guest challenge runs are practice only. Create an account or log in to join the leaderboard with your next run."
                : "This run was played as a guest on this device, so it isn't ranked. Your next challenge run counts."
            }
          />
        )}

        {/* REVIEW YOUR ANSWERS CARD (Quiz Results.png bottom card) */}
        <section
          data-sr="up" suppressHydrationWarning
          aria-labelledby="review-answers-heading"
          className="rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-8"
        >
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <h2
              id="review-answers-heading"
              className="text-lg font-bold text-[#0F2E12] sm:text-xl"
            >
              Review Your Answers
            </h2>

            {items && items.length > 0 && (
              <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-[#EEF3E9] p-1">
                {(
                  [
                    { id: "all", label: `All (${items.length})` },
                    { id: "missed", label: `Missed (${missedCount})` },
                    { id: "correct", label: `Correct (${attempt.correct_count})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`min-h-8 rounded-lg px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                      filter === tab.id
                        ? "bg-[#245A1F] text-white"
                        : "text-[#245A1F] hover:bg-white/70"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {items === null ? (
            <div className="mt-5 rounded-2xl border border-[#ddead1] bg-[#F8FAF6] p-6 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EEF3E9] text-[#245A1F]">
                <Lock className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
              </div>
              <p className="mt-3 text-sm font-bold text-[#0F2E12]">
                Challenge Answer Key Is Protected
              </p>
              <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#606F49] sm:text-sm">
                Answers are hidden
                {data.answersRevealAt
                  ? ` until ${new Date(data.answersRevealAt).toLocaleString("en-US", { timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short" })}`
                  : " while this challenge is active"}{" "}
                so every classmate competes fairly.
              </p>
            </div>
          ) : filteredItems && filteredItems.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#606F49] sm:text-sm">
              No questions match this filter.
            </p>
          ) : (
            <ol className="mt-4 divide-y divide-[#EEF3E9]">
              {(filteredItems ?? []).map((i) => {
                const correctText =
                  i.type === "multiple_choice"
                    ? (i.choices?.find((c) => c.id === i.correct_answer)?.text ??
                      i.correct_answer)
                    : i.type === "true_false"
                      ? i.correct_answer === "true"
                        ? "True"
                        : "False"
                      : i.correct_answer;

                const givenText = !i.given_answer
                  ? "No answer"
                  : i.type === "multiple_choice"
                    ? (i.choices?.find((c) => c.id === i.given_answer)?.text ??
                      i.given_answer)
                    : i.type === "true_false"
                      ? i.given_answer === "true"
                        ? "True"
                        : "False"
                      : i.given_answer;

                return (
                  <li key={i.id} className="py-5 first:pt-2 last:pb-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center rounded-full bg-[#E8F1E3] px-3 py-1 text-xs font-semibold text-[#245A1F]">
                        {i.moduleTitle ?? data.challenge?.title ?? "Module"}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          i.is_correct
                            ? "bg-[#E6F0DF] text-[#245A1F]"
                            : "bg-red-50 text-red-700"
                        }`}
                      >
                        {i.is_correct ? (
                          <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
                        )}
                        <span>{i.is_correct ? "Correct" : "Missed"}</span>
                      </span>
                    </div>

                    <p className="mt-2.5 text-sm font-bold leading-snug text-[#0F2E12] sm:text-base">
                      {i.prompt}
                    </p>

                    <div className="mt-2 space-y-1 text-xs sm:text-sm">
                      <p className="text-[#606F49]">
                        Your answer:{" "}
                        <span
                          className={
                            i.is_correct
                              ? "font-semibold text-[#245A1F]"
                              : "font-medium text-[#4b6043]"
                          }
                        >
                          {givenText}
                        </span>
                      </p>
                      <p className="text-[#606F49]">
                        Correct answer:{" "}
                        <span className="font-semibold text-[#0F2E12]">
                          {correctText}
                        </span>
                      </p>
                    </div>

                    {i.explanation && (
                      <p className="mt-2 rounded-xl bg-[#F8FAF6] px-3 py-2 text-xs leading-relaxed text-[#4b6043]">
                        {i.explanation}
                      </p>
                    )}

                    {i.link && (
                      <div className="mt-2.5">
                        <Link
                          href={i.link}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#245A1F] transition-colors hover:text-[#0F2E12] hover:underline sm:text-sm cursor-pointer"
                        >
                          <span>Review the Section</span>
                          <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                        </Link>
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}

const noopSub = () => () => {};
function useMounted() {
  return useSyncExternalStore(
    noopSub,
    () => true,
    () => false,
  );
}

export function QuizResultsHost({
  attemptId,
  expectedMode,
  serverResults,
  isPreviewMode,
  isGuestAttempt = false,
  isGuest = false,
  previewTerms,
}: {
  attemptId: string;
  expectedMode: "practice" | "challenge";
  serverResults: DisplayResults | null;
  isPreviewMode: boolean;
  isGuestAttempt?: boolean;
  isGuest?: boolean;
  previewTerms: PreviewTermWithModule[];
}) {
  const mounted = useMounted();

  if (!isPreviewMode && serverResults) {
    return <ResultsView data={serverResults} isPreviewMode={false} />;
  }

  if (!mounted) {
    return <div className="min-h-[70dvh] bg-[#0B220E]" />;
  }

  if (isGuestAttempt) {
    const guest = getGuestAttempt(attemptId);
    if (!guest || guest.status !== "finished") {
      return (
        <div className="min-h-[60dvh] bg-[#0B220E] px-4 py-16 text-center text-white">
          <p className="text-base font-semibold">
            {guest ? "This quiz isn't finished yet." : "Quiz results not found on this device."}
          </p>
          <Link
            href={guest ? `/${expectedMode}/${guest.id}` : expectedMode === "challenge" ? "/challenge" : "/practice"}
            className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#245A1F] px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
          >
            <span>{guest ? "Back to the Quiz" : expectedMode === "challenge" ? "Back to Challenge Center" : "Back to Practice Center"}</span>
          </Link>
        </div>
      );
    }
    // Challenge answers stay hidden while the challenge runs (as for accounts).
    const answersHidden = guest.mode === "challenge" && guest.items.some((i) => i.correct_answer === null);
    const guestDisplay: DisplayResults = {
      attempt: {
        id: guest.id,
        user_id: "guest",
        mode: guest.mode,
        challenge_id: guest.challenge_id,
        module_ids: guest.module_ids,
        question_types: guest.question_types,
        question_count: guest.question_count,
        correct_count: guest.correct_count,
        score: guest.score,
        time_limit_seconds: guest.time_limit_seconds,
        started_at: guest.started_at,
        last_activity_at: guest.finished_at ?? guest.started_at,
        finished_at: guest.finished_at,
        duration_ms: guest.duration_ms,
        status: "finished",
        counts_for_weekly: false,
        week_start: guest.started_at.slice(0, 10),
      },
      breakdown: guest.breakdown,
      challenge: guest.challenge_id
        ? { id: guest.challenge_id, title: guest.challenge_title ?? "Timed challenge", ends_at: null }
        : null,
      answersRevealAt: null,
      items: answersHidden
        ? null
        : guest.items.map((i) => ({
            id: i.id,
            attempt_id: guest.id,
            position: i.position,
            type: i.type,
            key_term_id: i.key_term_id,
            manual_question_id: i.manual_question_id,
            section_id: i.section_id,
            prompt: i.prompt,
            prompt_image_path: i.prompt_image_path,
            choices: i.choices,
            correct_answer: i.correct_answer ?? "",
            accepted_answers: [],
            explanation: i.explanation,
            given_answer: i.given_answer,
            is_correct: i.is_correct,
            answered_at: guest.finished_at,
            time_ms: null,
            link: null,
            moduleTitle: i.moduleTitle,
          })),
    };
    return <ResultsView data={guestDisplay} isGuestAttempt isGuest={isGuest} />;
  }

  let stored = getPreviewAttemptById(attemptId);
  if (stored && stored.status !== "finished") {
    stored = finishPreviewAttempt(attemptId);
  }

  if (!stored) {
    return (
      <div className="min-h-[60dvh] bg-[#0B220E] px-4 py-16 text-center text-white">
        <p className="text-base font-semibold">Quiz results not found.</p>
        <Link
          href={expectedMode === "challenge" ? "/challenge" : "/practice"}
          className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#245A1F] px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
        >
          <span>
            {expectedMode === "challenge"
              ? "Back to Challenge Center"
              : "Back to Practice Center"}
          </span>
        </Link>
      </div>
    );
  }

  const display: DisplayResults = {
    attempt: {
      id: stored.id,
      user_id: "preview",
      mode: stored.mode,
      challenge_id: stored.challenge_id,
      module_ids: stored.module_ids,
      question_types: stored.question_types,
      question_count: stored.question_count,
      correct_count: stored.correct_count,
      score: stored.score,
      time_limit_seconds: stored.time_limit_seconds,
      started_at: stored.started_at,
      last_activity_at: stored.finished_at ?? stored.started_at,
      finished_at: stored.finished_at,
      duration_ms: stored.duration_ms,
      status: "finished",
      counts_for_weekly: false,
      week_start: "2026-11-30",
    },
    breakdown: getPreviewBreakdown(stored),
    challenge: stored.challenge_id
      ? {
          id: stored.challenge_id,
          title: stored.challenge_title ?? "Timed challenge",
          ends_at: null,
        }
      : null,
    answersRevealAt: null,
    items: stored.items.map((i) => ({
      id: i.id,
      attempt_id: stored.id,
      position: i.position,
      type: i.type,
      key_term_id: i.key_term_id,
      manual_question_id: null,
      section_id: i.section_id,
      prompt: i.prompt,
      prompt_image_path: i.prompt_image_path,
      choices: i.choices,
      correct_answer: i.correct_answer,
      accepted_answers: i.accepted_answers,
      explanation: i.explanation,
      given_answer: i.given_answer,
      is_correct: i.is_correct,
      answered_at: stored.finished_at,
      time_ms: null,
      link: i.section_id
        ? `/study/${i.moduleSlug}?s=${i.section_id}`
        : `/study/${i.moduleSlug}`,
      moduleTitle: i.moduleTitle,
    })),
  };

  return (
    <ResultsView
      data={display}
      isPreviewMode
      previewTerms={previewTerms}
    />
  );
}

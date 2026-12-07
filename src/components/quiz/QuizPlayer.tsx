"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Layers,
  LayoutGrid,
  Loader2,
  Send,
  Target,
  Trophy,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from "lucide-react";
import { finishAttempt, submitAnswer } from "@/actions/quiz";
import { answerGuestQuiz, finishGuestQuiz } from "@/lib/guest/quiz-client";
import { getGuestAttempt } from "@/lib/guest/store";
import { AnimatedContentSwap, BlurText } from "@/components/ui/MotionPrimitives";
import type { PreviewTermWithModule } from "@/lib/data/practice";
import { hasPassedAssessment } from "@/lib/quiz/score";
import { moduleImageUrl } from "@/lib/images/url";
import {
  createPreviewAttempt,
  finishPreviewAttempt,
  getPreviewAttemptById,
  submitPreviewAnswer,
} from "@/lib/preview-store";
import type { PublicAttemptItem, QuestionType } from "@/types/db";

type QuizSound =
  | "quiz-start"
  | "question-turn"
  | "challenge-complete"
  | "assessment-not-passed"
  | "answer-correct"
  | "answer-incorrect";

type Feedback = {
  isCorrect: boolean;
  correctAnswer: string;
  correctChoiceId: string | null;
  explanation: string | null;
};

export type QuizPlayItem = PublicAttemptItem & {
  moduleTitle?: string | null;
};

function formatTypeHeading(t: QuestionType) {
  switch (t) {
    case "multiple_choice":
      return "MULTIPLE CHOICE";
    case "true_false":
      return "TRUE OR FALSE";
    case "identification":
      return "IDENTIFICATION";
  }
}

function formatClock(seconds: number | null) {
  if (seconds === null) return "--:--";
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

const quizAudioPlayers = new Map<QuizSound, HTMLAudioElement>();
const finalizingQuizAttempts = new Set<string>();

function playQuizAudio(sound: QuizSound, enabled: boolean) {
  if (!enabled || typeof window === "undefined") return;
  let player = quizAudioPlayers.get(sound);
  if (!player) {
    player = new Audio(`/sounds/challenge/${sound}.ogg`);
    player.preload = "auto";
    player.volume = sound === "question-turn"
      ? 0.22
      : sound === "challenge-complete"
        ? 0.38
        : sound === "assessment-not-passed"
          ? 0.32
          : sound === "quiz-start"
            ? 0.28
            : 0.22;
    quizAudioPlayers.set(sound, player);
  }
  try {
    player.currentTime = 0;
  } catch {
    // Some browsers wait for metadata before seeking; play() will load the clip.
  }
  void player.play().catch(() => {
    // Autoplay policies may reject the initial cue. The sound toggle can retry
    // playback from a user gesture without interrupting the quiz.
  });
}

function stopQuizAudio() {
  quizAudioPlayers.forEach((player) => {
    player.pause();
    try {
      player.currentTime = 0;
    } catch {
      // Ignore clips whose media metadata has not loaded yet.
    }
  });
}

function playAssessmentResultCue(passed: boolean, enabled: boolean) {
  playQuizAudio(passed ? "challenge-complete" : "assessment-not-passed", enabled);
}

function playPracticeAnswerCue(isCorrect: boolean, enabled: boolean) {
  playQuizAudio(isCorrect ? "answer-correct" : "answer-incorrect", enabled);
}

function useCountdown(deadline: string | null): number | null {
  const end = useMemo(() => (deadline ? Date.parse(deadline) : null), [deadline]);
  // null on the server and during hydration so SSR and first client render match
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!end) return;
    const first = setTimeout(() => setNow(Date.now()), 0);
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [end]);
  if (!end || now === null) return null;
  return Math.max(0, Math.round((end - now) / 1000));
}

export function QuizPlayer({
  attemptId,
  items,
  mode,
  deadline,
  challengeTitle,
  isPreviewMode = false,
  isGuestAttempt = false,
}: {
  attemptId: string;
  items: QuizPlayItem[];
  mode: "practice" | "weak_spots" | "challenge";
  deadline: string | null;
  challengeTitle?: string | null;
  isPreviewMode?: boolean;
  /** Guest attempt: kept on the device, graded by the server against its sealed key. */
  isGuestAttempt?: boolean;
}) {
  const router = useRouter();
  const isChallenge = mode === "challenge";

  const firstOpen = useMemo(
    () => Math.max(0, items.findIndex((i) => i.given_answer === null)),
    [items],
  );

  const [index, setIndex] = useState(firstOpen);
  const [typedAnswer, setTypedAnswer] = useState("");
  const [selectedByItem, setSelectedByItem] = useState<Record<string, string>>(
    () =>
      Object.fromEntries(
        items
          .filter((i) => i.given_answer !== null)
          .map((i) => [i.id, i.given_answer as string]),
      ),
  );
  const [feedbackByItem, setFeedbackByItem] = useState<Record<string, Feedback>>(
    {},
  );
  const [answeredIds, setAnsweredIds] = useState<Set<string>>(
    () => new Set(items.filter((i) => i.given_answer !== null).map((i) => i.id)),
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [soundsEnabled, setSoundsEnabled] = useState(true);
  /** Challenge overview: answered/unanswered grid, the only place a challenge is submitted. */
  const [overviewOpen, setOverviewOpen] = useState(false);
  const quizStartSoundPlayedRef = useRef(false);
  const previousQuestionIndexRef = useRef(index);

  const item = items[index];
  const remaining = useCountdown(deadline);

  useEffect(() => () => {
    finalizingQuizAttempts.delete(attemptId);
  }, [attemptId]);

  const toggleSounds = () => {
    const enabled = !soundsEnabled;
    setSoundsEnabled(enabled);
    if (enabled) {
      // The toggle is a user gesture, so it can unlock audio when autoplay was blocked.
      playQuizAudio("quiz-start", true);
    } else {
      stopQuizAudio();
    }
  };

  useEffect(() => {
    if (quizStartSoundPlayedRef.current) return;
    quizStartSoundPlayedRef.current = true;
    playQuizAudio("quiz-start", soundsEnabled);
  }, [soundsEnabled]);

  useEffect(() => {
    if (previousQuestionIndexRef.current === index) return;
    previousQuestionIndexRef.current = index;
    playQuizAudio("question-turn", soundsEnabled);
  }, [index, soundsEnabled]);

  const finishAttemptAndNavigate = useCallback(async () => {
    if (finalizingQuizAttempts.has(attemptId)) return;
    finalizingQuizAttempts.add(attemptId);
    setError(null);

    try {
      if (isGuestAttempt) {
        const finished = await finishGuestQuiz(attemptId);
        if (!finished.ok) {
          finalizingQuizAttempts.delete(attemptId);
          setError(finished.message);
          return;
        }
        playAssessmentResultCue(
          hasPassedAssessment(finished.attempt.correct_count, finished.attempt.question_count),
          soundsEnabled,
        );
      } else if (isPreviewMode) {
        const finished = finishPreviewAttempt(attemptId);
        if (!finished) {
          finalizingQuizAttempts.delete(attemptId);
          setError("Quiz results could not be saved. Please try again.");
          return;
        }
        playAssessmentResultCue(
          hasPassedAssessment(finished.correct_count, finished.question_count),
          soundsEnabled,
        );
      } else {
        const result = await finishAttempt(attemptId);
        if (!result.ok) {
          finalizingQuizAttempts.delete(attemptId);
          setError(result.message);
          return;
        }
        playAssessmentResultCue(result.data.passed, soundsEnabled);
      }

      router.push(
        isChallenge
          ? `/challenge/${attemptId}/results`
          : `/practice/${attemptId}/results`,
      );
    } catch {
      finalizingQuizAttempts.delete(attemptId);
      setError("Quiz could not be finished just now. Please try again.");
    }
  }, [attemptId, isChallenge, isGuestAttempt, isPreviewMode, router, soundsEnabled]);

  const finalizeAndRedirect = useCallback(() => {
    startTransition(async () => {
      await finishAttemptAndNavigate();
    });
  }, [finishAttemptAndNavigate]);

  // Auto-finalize timed challenge when countdown hits 0
  useEffect(() => {
    if (isChallenge && remaining === 0) {
      finalizeAndRedirect();
    }
  }, [finalizeAndRedirect, isChallenge, remaining]);

  const goNextOrFinish = useCallback(() => {
    setError(null);
    if (index >= items.length - 1) {
      // Challenges end on the overview, where the student can revisit skipped questions.
      if (isChallenge) setOverviewOpen(true);
      else finalizeAndRedirect();
      return;
    }
    setTypedAnswer("");
    setIndex((prev) => Math.min(prev + 1, items.length - 1));
  }, [finalizeAndRedirect, index, isChallenge, items.length]);

  /** After a challenge answer: go to the next unanswered question, or the overview when none is left. */
  const afterChallengeAnswer = useCallback(
    (answeredId: string, thenOverview: boolean) => {
      setTypedAnswer("");
      const answered = new Set(answeredIds).add(answeredId);
      const next = thenOverview
        ? -1
        : items.findIndex((it, j) => j > index && !answered.has(it.id));
      if (next === -1) setOverviewOpen(true);
      else setIndex(next);
    },
    [answeredIds, index, items],
  );

  const jumpToQuestion = useCallback((target: number) => {
    setError(null);
    setTypedAnswer("");
    setOverviewOpen(false);
    setIndex(target);
  }, []);

  const submitValue = useCallback(
    (rawValue: string, thenOverview = false) => {
      if (!item || answeredIds.has(item.id)) return;
      setError(null);
      setSelectedByItem((prev) => ({ ...prev, [item.id]: rawValue }));

      startTransition(async () => {
        if (isGuestAttempt) {
          const res = await answerGuestQuiz(attemptId, item.id, rawValue);
          if (!res.ok) {
            setError(res.message);
            if (res.timeUp) await finishAttemptAndNavigate();
            return;
          }
          setAnsweredIds((prev) => new Set(prev).add(item.id));
          if (res.mode === "practice") {
            playPracticeAnswerCue(res.feedback.isCorrect, soundsEnabled);
            setFeedbackByItem((prev) => ({ ...prev, [item.id]: res.feedback }));
          } else {
            afterChallengeAnswer(item.id, thenOverview);
          }
          return;
        }
        if (isPreviewMode) {
          const res = submitPreviewAnswer({
            attemptId,
            itemId: item.id,
            answer: rawValue,
          });
          if (!res.ok) {
            setError(res.message);
            return;
          }
          setAnsweredIds((prev) => new Set(prev).add(item.id));
          if (res.mode === "practice" && res.feedback) {
            playPracticeAnswerCue(res.feedback.isCorrect, soundsEnabled);
            setFeedbackByItem((prev) => ({
              ...prev,
              [item.id]: res.feedback!,
            }));
          } else if (isChallenge) {
            afterChallengeAnswer(item.id, thenOverview);
          }
          return;
        }

        const res = await submitAnswer({
          attemptId,
          itemId: item.id,
          answer: rawValue,
        });
        if (!res.ok) {
          setError(res.message);
          if (res.code === "TIME_UP" || res.code === "NOT_IN_PROGRESS") {
            await finishAttemptAndNavigate();
          }
          return;
        }
        setAnsweredIds((prev) => new Set(prev).add(item.id));
        if (res.data.mode === "practice") {
          const fb = res.data.feedback;
          playPracticeAnswerCue(fb.isCorrect, soundsEnabled);
          setFeedbackByItem((prev) => ({
            ...prev,
            [item.id]: fb,
          }));
        } else {
          afterChallengeAnswer(item.id, thenOverview);
        }
      });
    },
    [
      afterChallengeAnswer,
      answeredIds,
      attemptId,
      isChallenge,
      isGuestAttempt,
      isPreviewMode,
      item,
      finishAttemptAndNavigate,
      soundsEnabled,
    ],
  );

  if (!item) {
    return (
      <div className="mx-auto max-w-xl px-4 py-14 text-center">
        <p className="text-sm text-[#606F49]">No questions found for this attempt.</p>
        <Link
          href={isChallenge ? "/challenge" : "/practice"}
          className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#245A1F] px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          <span>Back</span>
        </Link>
      </div>
    );
  }

  const isDone = answeredIds.has(item.id);
  const currentFeedback = feedbackByItem[item.id] ?? null;
  const chosenValue = selectedByItem[item.id] ?? null;
  const img = moduleImageUrl(item.prompt_image_path);
  const progressPercent = Math.round(((index + 1) / items.length) * 100);
  const isLastQuestion = index === items.length - 1;
  const badgeTitle =
    item.moduleTitle ?? challengeTitle ?? "Psychology Module";

  const handlePrimaryNext = () => {
    // If identification has typed text not yet submitted, grade it first!
    if (!isDone && item.type === "identification" && typedAnswer.trim()) {
      submitValue(typedAnswer.trim());
      return;
    }
    goNextOrFinish();
  };

  const openOverview = () => {
    setError(null);
    // Typed but not yet submitted identification answers are saved before leaving.
    if (!isDone && item.type === "identification" && typedAnswer.trim()) {
      submitValue(typedAnswer.trim(), true);
      return;
    }
    setOverviewOpen(true);
  };

  const answeredCount = items.filter((q) => answeredIds.has(q.id)).length;
  const unansweredCount = items.length - answeredCount;
  const firstUnanswered = items.findIndex((q) => !answeredIds.has(q.id));
  const showOverview = isChallenge && overviewOpen;

  return (
    <div className="min-h-[calc(100dvh-4rem)] w-full max-w-full overflow-x-clip bg-[#0B220E] px-4 py-5 sm:px-6 sm:py-9 lg:px-8">
      <div className="mx-auto max-w-2xl">
        {/* TOP MODE & TIMER STRIP (Practice Quiz.png & Challenge quiz.png) */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F0DF] px-3.5 py-1.5 text-xs font-semibold text-[#0F2E12]">
              {isChallenge ? (
                <>
                  <Trophy
                    className="h-3.5 w-3.5 text-[#245A1F]"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  <span>Timed Challenge</span>
                </>
              ) : mode === "weak_spots" ? (
                <>
                  <Target
                    className="h-3.5 w-3.5 text-[#245A1F]"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  <span>Weak Spots</span>
                </>
              ) : (
                <>
                  <Layers
                    className="h-3.5 w-3.5 text-[#245A1F]"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  <span>Practice Quiz</span>
                </>
              )}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {isChallenge && deadline ? (
              <span
                aria-live="polite"
                className={`inline-flex items-center gap-1.5 font-mono text-base font-bold sm:text-lg ${
                  remaining !== null && remaining <= 20
                    ? "pq-quiz-timer-warning"
                    : "pq-quiz-timer"
                }`}
              >
                <Clock className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                <span>{formatClock(remaining)}</span>
              </span>
            ) : (
              <span className="text-xs font-medium text-[#97A97C] sm:text-sm">
                Take your time
              </span>
            )}

            <button
              type="button"
              onClick={toggleSounds}
              aria-label={`${soundsEnabled ? "Mute" : "Enable"} quiz sounds`}
              aria-pressed={soundsEnabled}
              title={`${soundsEnabled ? "Mute" : "Enable"} quiz sounds`}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-[#163B19] px-2.5 text-xs font-semibold text-[#DCEBCA] transition-colors hover:border-[#A9C78B]/50 hover:bg-[#1C4720] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A9C78B]"
            >
              {soundsEnabled ? (
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <VolumeX className="h-4 w-4" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">Sound {soundsEnabled ? "on" : "off"}</span>
            </button>

            {isChallenge ? (
              !showOverview && (
                <button
                  type="button"
                  disabled={pending}
                  onClick={openOverview}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-white/12 bg-[#163B19] px-3 py-1.5 text-xs font-semibold text-[#DCEBCA] transition-all active:scale-[0.98] hover:bg-[#245A1F] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                >
                  <LayoutGrid className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                  <span>Overview</span>
                </button>
              )
            ) : answeredIds.size > 0 && !isLastQuestion && (
              <button
                type="button"
                disabled={pending}
                onClick={finalizeAndRedirect}
                className="rounded-lg border border-white/12 bg-[#163B19] px-3 py-1.5 text-xs font-semibold text-[#DCEBCA] transition-all active:scale-[0.98] hover:bg-[#245A1F] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                Finish Early
              </button>
            )}
          </div>
        </div>

        {showOverview ? (
          <section
            aria-labelledby="quiz-overview-heading"
            className="rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-8"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#245A1F] sm:text-xs">
                Overview
              </span>
              <span className="text-xs font-medium text-[#606F49] sm:text-sm">
                {answeredCount} of {items.length} answered
              </span>
            </div>

            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#E8F1E3]">
              <div
                className="h-full rounded-full bg-[#245A1F] transition-all duration-300"
                style={{ width: `${Math.round((answeredCount / items.length) * 100)}%` }}
              />
            </div>

            <h1
              id="quiz-overview-heading"
              className="mt-5 text-xl font-bold leading-snug text-[#0F2E12] sm:text-2xl"
            >
              Review before submitting
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-[#606F49] sm:text-sm">
              {unansweredCount > 0
                ? `${unansweredCount} ${unansweredCount === 1 ? "question is" : "questions are"} still unanswered and will count as wrong. Tap a question to answer it.`
                : "Every question is answered. Submit when you're ready."}{" "}
              Answers you&apos;ve already given are final.
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-medium text-[#4b6043] sm:text-xs">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded bg-[#245A1F]" aria-hidden="true" />
                Answered ({answeredCount})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded border border-dashed border-[#97A97C] bg-[#FAFDF8]" aria-hidden="true" />
                Unanswered ({unansweredCount})
              </span>
            </div>

            <ol className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-8">
              {items.map((q, qIdx) => {
                const answered = answeredIds.has(q.id);
                return (
                  <li key={q.id}>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => jumpToQuestion(qIdx)}
                      aria-label={`Question ${qIdx + 1}, ${answered ? "answered" : "unanswered"}`}
                      className={`flex h-11 w-full items-center justify-center rounded-xl border text-sm font-bold transition-all active:scale-[0.97] disabled:opacity-60 cursor-pointer ${
                        answered
                          ? "border-[#245A1F] bg-[#245A1F] text-white hover:bg-[#3F7A2E]"
                          : "border-dashed border-[#97A97C] bg-[#FAFDF8] text-[#4b6043] hover:border-[#245A1F] hover:bg-[#EEF3E9]"
                      }`}
                    >
                      {qIdx + 1}
                    </button>
                  </li>
                );
              })}
            </ol>

            {error && (
              <div
                role="alert"
                className="mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
              >
                <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <div className="mt-7 flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                disabled={pending}
                onClick={() =>
                  jumpToQuestion(firstUnanswered === -1 ? index : firstUnanswered)
                }
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#ddead1] bg-[#F8FAF6] px-4 py-2 text-xs font-semibold text-[#4b6043] transition-colors hover:bg-[#EEF3E9] sm:text-sm cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                <span>{firstUnanswered === -1 ? "Back to Questions" : "Answer Unanswered"}</span>
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={finalizeAndRedirect}
                className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#245A1F] px-5 py-3 text-sm font-semibold text-white transition-all active:scale-[0.98] hover:bg-[#3F7A2E] disabled:opacity-50 cursor-pointer"
              >
                {pending ? (
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Send className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                )}
                <span>Submit Challenge</span>
              </button>
            </div>
          </section>
        ) : (
        /* ELEVATED WHITE QUESTION CARD (Practice Quiz.png & Challenge quiz.png) */
        <section
          aria-label="Quiz question"
          className="rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-8"
        >
          {/* Question Type + Counter */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#245A1F] sm:text-xs">
              {formatTypeHeading(item.type)}
            </span>
            <span className="text-xs font-medium text-[#606F49] sm:text-sm">
              Question {index + 1} of {items.length}
            </span>
          </div>

          {/* Progress Bar */}
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#E8F1E3]">
            <div
              className="h-full rounded-full bg-[#245A1F] transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          {/* Module / Subject Pill */}
          <AnimatedContentSwap swapKey={item.id} direction="forward">
            <div className="mt-5">
              <span className="inline-flex items-center rounded-full bg-[#E8F1E3] px-3.5 py-1 text-xs font-semibold text-[#245A1F]">
                {badgeTitle}
              </span>
            </div>

            {/* Question Prompt */}
            <BlurText
              as="h1"
              text={item.prompt}
              triggerKey={item.id}
              staggerMs={18}
              className="mt-4 block text-xl font-bold leading-snug text-[#0F2E12] sm:text-2xl"
            />
          </AnimatedContentSwap>

          {img && (
            <div className="mt-4 overflow-hidden rounded-2xl border border-[#ddead1] bg-[#F8FAF6]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img}
                alt="Question figure"
                loading="lazy"
                className="mx-auto max-h-72 w-auto object-contain"
              />
            </div>
          )}

          {/* ANSWER CONTROLS */}
          <div className="mt-6 space-y-2.5">
            {item.type === "multiple_choice" &&
              (item.choices ?? []).map((choice, cIdx) => {
                // Choices may be shuffled: letter them by position so A, B, C, D always read in order.
                const letter = String.fromCharCode(65 + cIdx);
                const isSelected = chosenValue === choice.id;
                const isRevealedCorrect =
                  Boolean(currentFeedback) &&
                  currentFeedback?.correctChoiceId === choice.id;
                const isRevealedWrong =
                  Boolean(currentFeedback) &&
                  isSelected &&
                  !currentFeedback?.isCorrect;

                let cardStyle =
                  "border-[#c7ddb5] bg-[#FAFDF8] text-[#0F2E12] hover:border-[#245A1F] hover:bg-[#EEF3E9]/60";
                if (isRevealedCorrect) {
                  cardStyle =
                    "border-[#245A1F] bg-[#E6F0DF] text-[#0F2E12] ring-1 ring-[#245A1F]";
                } else if (isRevealedWrong) {
                  cardStyle = "border-red-300 bg-red-50/90 text-red-950";
                } else if (isSelected) {
                  cardStyle =
                    "border-[#245A1F] bg-[#EEF3E9] text-[#0F2E12] ring-1 ring-[#245A1F]";
                }

                return (
                  <button
                    key={choice.id}
                    type="button"
                    disabled={isDone || pending}
                    onClick={() => submitValue(choice.id)}
                    className={`flex min-h-14 w-full items-center gap-3.5 rounded-2xl border px-4 py-3.5 text-left text-sm transition-all sm:text-base ${cardStyle} ${
                      isDone ? "cursor-default" : "cursor-pointer active:scale-[0.99]"
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                        isRevealedCorrect
                          ? "border-[#245A1F] bg-[#245A1F] text-white"
                          : isRevealedWrong
                            ? "border-red-500 bg-red-500 text-white"
                            : isSelected
                              ? "border-[#245A1F] bg-[#245A1F] text-white"
                              : "border-[#97A97C] bg-white"
                      }`}
                    >
                      {(isRevealedCorrect || (isSelected && !isRevealedWrong)) && (
                        <Check className="h-3 w-3" strokeWidth={2.6} aria-hidden="true" />
                      )}
                      {isRevealedWrong && (
                        <X className="h-3 w-3" strokeWidth={2.8} aria-hidden="true" />
                      )}
                    </span>
                    <span className="shrink-0 font-bold text-[#0F2E12]">
                      {letter}.
                    </span>
                    <span className="min-w-0 flex-1 break-words leading-snug">
                      {choice.text}
                    </span>
                  </button>
                );
              })}

            {item.type === "true_false" &&
              (["true", "false"] as const).map((val) => {
                const label = val === "true" ? "True" : "False";
                const isSelected = chosenValue === val;
                const isRevealedCorrect =
                  Boolean(currentFeedback) &&
                  currentFeedback?.correctAnswer.toLowerCase() === val;
                const isRevealedWrong =
                  Boolean(currentFeedback) &&
                  isSelected &&
                  !currentFeedback?.isCorrect;

                let cardStyle =
                  "border-[#c7ddb5] bg-[#FAFDF8] text-[#0F2E12] hover:border-[#245A1F] hover:bg-[#EEF3E9]/60";
                if (isRevealedCorrect) {
                  cardStyle =
                    "border-[#245A1F] bg-[#E6F0DF] text-[#0F2E12] ring-1 ring-[#245A1F]";
                } else if (isRevealedWrong) {
                  cardStyle = "border-red-300 bg-red-50/90 text-red-950";
                } else if (isSelected) {
                  cardStyle =
                    "border-[#245A1F] bg-[#EEF3E9] text-[#0F2E12] ring-1 ring-[#245A1F]";
                }

                return (
                  <button
                    key={val}
                    type="button"
                    disabled={isDone || pending}
                    onClick={() => submitValue(val)}
                    className={`flex min-h-14 w-full items-center gap-3.5 rounded-2xl border px-4 py-3.5 text-left text-sm font-medium transition-all sm:text-base ${cardStyle} ${
                      isDone ? "cursor-default" : "cursor-pointer active:scale-[0.99]"
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                        isRevealedCorrect
                          ? "border-[#245A1F] bg-[#245A1F] text-white"
                          : isRevealedWrong
                            ? "border-red-500 bg-red-500 text-white"
                            : isSelected
                              ? "border-[#245A1F] bg-[#245A1F] text-white"
                              : "border-[#97A97C] bg-white"
                      }`}
                    >
                      {(isRevealedCorrect || (isSelected && !isRevealedWrong)) && (
                        <Check className="h-3 w-3" strokeWidth={2.6} aria-hidden="true" />
                      )}
                      {isRevealedWrong && (
                        <X className="h-3 w-3" strokeWidth={2.8} aria-hidden="true" />
                      )}
                    </span>
                    <span>{label}</span>
                  </button>
                );
              })}

            {item.type === "identification" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!isDone && typedAnswer.trim()) {
                    submitValue(typedAnswer.trim());
                  } else if (isDone) {
                    goNextOrFinish();
                  }
                }}
                className="space-y-3"
              >
                <input
                  type="text"
                  value={isDone ? (chosenValue ?? "") : typedAnswer}
                  onChange={(e) => setTypedAnswer(e.target.value)}
                  maxLength={300}
                  disabled={isDone || pending}
                  placeholder="Type your answer..."
                  aria-label="Your answer"
                  className="min-h-13 w-full rounded-2xl border border-[#c7ddb5] bg-[#FAFDF8] px-4 py-3 text-sm font-medium text-[#0F2E12] placeholder:text-[#606F49] focus:border-[#245A1F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245A1F]/15 sm:text-base"
                />
                {!isDone && typedAnswer.trim().length > 0 && (
                  <button
                    type="submit"
                    disabled={pending}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#245A1F] bg-[#EEF3E9] px-4 py-2 text-xs font-semibold text-[#0F2E12] transition-colors hover:bg-[#E2F0DA] sm:text-sm cursor-pointer"
                  >
                    <Check className="h-4 w-4 text-[#245A1F]" strokeWidth={2} aria-hidden="true" />
                    <span>Submit Answer</span>
                  </button>
                )}
              </form>
            )}
          </div>

          {/* IMMEDIATE FORMATIVE FEEDBACK (Practice & Weak Spots only) */}
          {currentFeedback && (
            <div
              role="status"
              className={`mt-5 rounded-2xl border p-4 ${
                currentFeedback.isCorrect
                  ? "border-[#95bb72] bg-[#EEF3E9] text-[#0F2E12]"
                  : "border-amber-200 bg-amber-50/90 text-amber-950"
              }`}
            >
              <div className="flex items-start gap-2.5">
                {currentFeedback.isCorrect ? (
                  <CheckCircle2
                    className="mt-0.5 h-5 w-5 shrink-0 text-[#245A1F]"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                ) : (
                  <XCircle
                    className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                )}
                <div className="min-w-0 text-xs leading-relaxed sm:text-sm">
                  <p className="font-bold">
                    {currentFeedback.isCorrect
                      ? "Correct!"
                      : `Correct answer: ${currentFeedback.correctAnswer}`}
                  </p>
                  {currentFeedback.explanation && (
                    <p className="mt-1 opacity-90">{currentFeedback.explanation}</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
            >
              <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {/* CARD FOOTER: "You can skip a question." + "Next question ->" */}
          <div className="mt-7 flex items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2">
              {index > 0 ? (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    setError(null);
                    setTypedAnswer("");
                    setIndex((i) => Math.max(0, i - 1));
                  }}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#ddead1] bg-[#F8FAF6] px-3 py-1.5 text-xs font-semibold text-[#4b6043] transition-colors hover:bg-[#EEF3E9] cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                  <span>Previous</span>
                </button>
              ) : (
                <p className="text-xs leading-snug text-[#606F49] sm:text-sm">
                  {isDone ? "Answer recorded." : "You can skip a question."}
                </p>
              )}
            </div>

            <button
              type="button"
              disabled={pending}
              onClick={handlePrimaryNext}
              className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#245A1F] px-5 py-3 text-sm font-semibold text-white transition-all active:scale-[0.98] hover:bg-[#3F7A2E] disabled:opacity-50 cursor-pointer"
            >
              {pending && (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
              )}
              <span>
                {isLastQuestion ? (isChallenge ? "Review & Submit" : "Finish Quiz") : "Next Question"}
              </span>
              <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        </section>
        )}
      </div>
    </div>
  );
}

const noopSubscribe = () => () => {};
function useClientMounted() {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

/**
 * Host wrapper that resolves either real Supabase `serverPlay` data or
 * client-side preview-mode `localStorage` attempts seamlessly.
 */
export function QuizPlayHost({
  attemptId,
  expectedMode,
  serverPlay,
  isPreviewMode,
  isGuestAttempt = false,
  previewTerms,
}: {
  attemptId: string;
  expectedMode: "practice" | "challenge";
  isGuestAttempt?: boolean;
  serverPlay: {
    attempt: {
      id: string;
      mode: "practice" | "weak_spots" | "challenge";
      status: string;
    };
    items: QuizPlayItem[];
    deadline: string | null;
    challenge: { id: string; title: string } | null;
  } | null;
  isPreviewMode: boolean;
  previewTerms: PreviewTermWithModule[];
}) {
  const mounted = useClientMounted();

  if (!isPreviewMode && serverPlay) {
    return (
      <QuizPlayer
        attemptId={serverPlay.attempt.id}
        items={serverPlay.items}
        mode={serverPlay.attempt.mode}
        deadline={serverPlay.deadline}
        challengeTitle={serverPlay.challenge?.title ?? null}
        isPreviewMode={false}
      />
    );
  }

  if (!mounted) {
    return <div className="min-h-[calc(100dvh-4rem)] bg-[#0B220E]" />;
  }

  if (isGuestAttempt) {
    const guest = getGuestAttempt(attemptId);
    if (!guest || guest.status === "finished") {
      return (
        <div className="min-h-[60dvh] bg-[#0B220E] px-4 py-16 text-center text-white">
          <p className="text-base font-semibold">
            {guest ? "This quiz is already finished." : "This quiz session was not found on this device."}
          </p>
          <Link
            href={
              guest
                ? `/${guest.mode === "challenge" ? "challenge" : "practice"}/${guest.id}/results`
                : expectedMode === "challenge"
                  ? "/challenge"
                  : "/practice"
            }
            className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#245A1F] px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            <span>{guest ? "See Results" : "Start a New Quiz"}</span>
          </Link>
        </div>
      );
    }
    return (
      <QuizPlayer
        attemptId={guest.id}
        items={guest.items.map((i) => ({
          id: i.id,
          position: i.position,
          type: i.type,
          prompt: i.prompt,
          prompt_image_path: i.prompt_image_path,
          choices: i.choices,
          given_answer: i.given_answer,
          moduleTitle: i.moduleTitle,
        }))}
        mode={guest.mode}
        deadline={
          guest.mode === "challenge" && guest.time_limit_seconds
            ? new Date(Date.parse(guest.started_at) + guest.time_limit_seconds * 1000).toISOString()
            : null
        }
        challengeTitle={guest.challenge_title}
        isGuestAttempt
      />
    );
  }

  let stored = getPreviewAttemptById(attemptId);
  if (!stored && previewTerms.length > 0) {
    const allModuleIds = Array.from(new Set(previewTerms.map((t) => t.module_id)));
    const created = createPreviewAttempt({
      mode: expectedMode,
      moduleIds: allModuleIds.slice(0, 2),
      types: ["multiple_choice", "identification", "true_false"],
      count: expectedMode === "challenge" ? 8 : 10,
      terms: previewTerms,
      timeLimitSeconds: expectedMode === "challenge" ? 120 : null,
      challengeTitle: expectedMode === "challenge" ? "Timed challenge" : null,
    });
    if (created.ok) {
      stored = getPreviewAttemptById(created.attemptId);
    }
  }

  if (!stored) {
    return (
      <div className="min-h-[60dvh] bg-[#0B220E] px-4 py-16 text-center text-white">
        <p className="text-base font-semibold">This quiz session was not found.</p>
        <Link
          href={expectedMode === "challenge" ? "/challenge" : "/practice"}
          className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#245A1F] px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          <span>Start a New Quiz</span>
        </Link>
      </div>
    );
  }

  const deadline =
    stored.mode === "challenge" && stored.time_limit_seconds
      ? new Date(
          Date.parse(stored.started_at) + stored.time_limit_seconds * 1000,
        ).toISOString()
      : null;

  return (
    <QuizPlayer
      attemptId={stored.id}
      items={stored.items.map((i) => ({
        id: i.id,
        position: i.position,
        type: i.type,
        prompt: i.prompt,
        prompt_image_path: i.prompt_image_path,
        choices: i.choices,
        given_answer: i.given_answer,
        moduleTitle: i.moduleTitle,
      }))}
      mode={stored.mode}
      deadline={deadline}
      challengeTitle={stored.challenge_title}
      isPreviewMode
    />
  );
}

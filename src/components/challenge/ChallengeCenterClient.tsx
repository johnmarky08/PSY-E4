"use client";

import React, { useMemo, useState, useSyncExternalStore, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Award,
  Clock,
  Crown,
  List,
  Loader2,
  Sparkles,
  Trophy,
  Zap,
} from "lucide-react";
import { startAttempt } from "@/actions/quiz";
import { AnimatedSelect } from "@/components/ui/AnimatedSelect";
import {
  AnimatedContentSwap,
  CountUp,
  GlidingTabs,
} from "@/components/ui/MotionPrimitives";
import type { ChallengeCenterPayload } from "@/lib/data/practice";
import type { LeaderboardRow } from "@/lib/data/quiz";
import {
  createPreviewAttempt,
  getPreviewAttempts,
  getPreviewProfileOverrides,
} from "@/lib/preview-store";
import type { QuestionType } from "@/types/db";

function formatTimerLabel(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function formatDurationSec(ms: number) {
  const totalSeconds = Math.max(1, Math.round(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
}

function formatQuestionTypesList(types: QuestionType[]) {
  const labels: Record<QuestionType, string> = {
    multiple_choice: "Multiple choice",
    identification: "Identification",
    true_false: "True or false",
  };
  return types.map((t) => labels[t] ?? t).join(", ");
}

const noopSub = () => () => {};
function useHydrated() {
  return useSyncExternalStore(
    noopSub,
    () => true,
    () => false,
  );
}

export function ChallengeCenterClient({
  data,
  initialChallengeId,
  leaderboardOnly = false,
}: {
  data: ChallengeCenterPayload;
  initialChallengeId?: string;
  leaderboardOnly?: boolean;
}) {
  const router = useRouter();
  const hydrated = useHydrated();
  const [pending, startTransition] = useTransition();

  const [selectedId, setSelectedId] = useState<string>(() => {
    if (
      initialChallengeId &&
      data.challenges.some((c) => c.id === initialChallengeId)
    ) {
      return initialChallengeId;
    }
    return data.challenges[0]?.id ?? "";
  });

  const [activeTab, setActiveTab] = useState<"overall" | "selected" | "weekly">(
    "overall",
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedChallenge = useMemo(
    () =>
      data.challenges.find((c) => c.id === selectedId) ??
      data.challenges[0] ??
      null,
    [data.challenges, selectedId],
  );

  // Merge local preview challenge scores into leaderboard standings when in preview mode
  const activeBoardRows: LeaderboardRow[] = useMemo(() => {
    const base =
      activeTab === "overall"
        ? data.overallBoard
        : activeTab === "weekly"
          ? data.weeklyBoard
          : selectedChallenge
            ? (data.challengeBoards[selectedChallenge.id] ?? data.overallBoard)
            : data.overallBoard;

    if (!data.isPreviewMode || !hydrated) return base;

    const finishedChallenges = getPreviewAttempts().filter(
      (a) =>
        a.mode === "challenge" &&
        a.status === "finished" &&
        (activeTab !== "selected" ||
          !selectedChallenge ||
          a.challenge_id === selectedChallenge.id),
    );
    if (finishedChallenges.length === 0) return base;

    const targetAttempt =
      activeTab === "weekly"
        ? finishedChallenges[finishedChallenges.length - 1]
        : [...finishedChallenges].sort(
            (a, b) =>
              b.score - a.score || (a.duration_ms ?? 0) - (b.duration_ms ?? 0),
          )[0];

    if (!targetAttempt) return base;

    const overrides = getPreviewProfileOverrides();
    const myName = overrides.display_name || overrides.username || "asantos";

    const merged = [
      ...base.filter((r) => !r.is_me),
      {
        rank: 0,
        user_id: "preview-me",
        name: myName,
        avatar_url: overrides.avatar_url ?? null,
        score: targetAttempt.score,
        duration_ms: targetAttempt.duration_ms ?? 60_000,
        is_me: true,
      },
    ].sort((a, b) => b.score - a.score || a.duration_ms - b.duration_ms);

    return merged.map((r, i) => ({ ...r, rank: i + 1 }));
  }, [
    activeTab,
    data.challengeBoards,
    data.isPreviewMode,
    data.overallBoard,
    data.weeklyBoard,
    hydrated,
    selectedChallenge,
  ]);

  const myRow = useMemo(
    () => activeBoardRows.find((r) => r.is_me) ?? null,
    [activeBoardRows],
  );

  const topThree = activeBoardRows.slice(0, 3);

  function handleStartChallenge() {
    if (!selectedChallenge) return;
    setErrorMsg(null);

    startTransition(async () => {
      if (data.isPreviewMode) {
        const modIds = selectedChallenge.moduleIds.length
          ? selectedChallenge.moduleIds
          : Array.from(new Set(data.previewTerms.map((t) => t.module_id)));

        const created = createPreviewAttempt({
          mode: "challenge",
          moduleIds: modIds,
          types: selectedChallenge.question_types as QuestionType[],
          count: selectedChallenge.question_count,
          terms: data.previewTerms,
          timeLimitSeconds: selectedChallenge.time_limit_seconds,
          challengeId: selectedChallenge.id,
          challengeTitle: selectedChallenge.title,
        });
        if (!created.ok) {
          setErrorMsg(created.message);
          return;
        }
        router.push(`/challenge/${created.attemptId}`);
        return;
      }

      const res = await startAttempt({
        mode: "challenge",
        challengeId: selectedChallenge.id,
      });
      if (!res.ok) {
        setErrorMsg(res.message);
        return;
      }
      router.push(`/challenge/${res.data.attemptId}`);
    });
  }

  return (
    <div className="w-full max-w-full overflow-x-clip">
      {/* CHALLENGE CENTER HERO */}
      <section data-pq-page-header className="pq-page-header-snap relative overflow-hidden bg-[#0F2E12] px-4 pb-12 pt-6 text-white sm:px-6 sm:pb-18 sm:pt-9 lg:px-8">
        <div
          aria-hidden="true"
          data-sr-parallax="0.26"
          className="pointer-events-none absolute -inset-y-10 inset-x-0"
          style={{
            backgroundImage:
              "radial-gradient(circle at 80% 25%, rgba(169,199,139,0.22) 0%, transparent 48%), linear-gradient(135deg, #0F2E12 0%, #1C4A1E 58%, #2E6B27 100%)",
          }}
        />
        <div className="relative mx-auto max-w-7xl" data-sr="up">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#CFE1B9] sm:text-xs">
            Challenge Center
          </p>
          <h1 className="mt-2 text-2xl font-bold leading-tight text-white sm:text-4xl lg:text-[2.5rem]">
            {leaderboardOnly ? "Class Leaderboard" : "Ready for the clock?"}
          </h1>
          <p className="mt-2 max-w-xl text-xs leading-relaxed text-[#DCEBCA] sm:text-sm">
            {leaderboardOnly
              ? "Compare overall, module-specific, and weekly sprint standings."
              : "Test what you've learned under exam-like pressure."}
          </p>
        </div>
      </section>

      {/* ELEVATED WORKSPACE SHEET */}
      <div className="relative z-10 -mt-5 w-full max-w-full rounded-t-[26px] border-t border-[#ddead1] bg-[#FCFDFB] px-4 pb-12 pt-5 shadow-sheet sm:mx-auto sm:-mt-10 sm:max-w-7xl sm:rounded-none sm:border-0 sm:bg-transparent sm:px-6 sm:pt-0 sm:shadow-none lg:px-8">
        {errorMsg && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50/95 px-4 py-3 text-xs font-medium text-red-800 sm:text-sm"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div
          className={
            leaderboardOnly
              ? "mx-auto max-w-3xl"
              : "grid grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:gap-6"
          }
        >
          {/* TIMED CHALLENGE LAUNCHER CARD (No snap on first content so Hero & Header stay freely scrollable) */}
          {!leaderboardOnly && (
            <section
              data-sr="left"
              aria-labelledby="timed-challenge-heading"
              className="min-w-0 overflow-hidden rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-7 lg:sticky lg:top-22 lg:col-span-5"
            >
              <div className="flex items-center gap-2.5">
                <Clock
                  className="h-5 w-5 shrink-0 text-[#245A1F]"
                  strokeWidth={2}
                  aria-hidden="true"
                />
                <h2
                  id="timed-challenge-heading"
                  className="text-lg font-bold text-[#0F2E12] sm:text-xl"
                >
                  Timed Challenge
                </h2>
              </div>

              <p className="mt-1.5 text-xs leading-relaxed text-[#606F49] sm:text-sm">
                Answers stay hidden until the end — just like a real exam.
              </p>

              {data.challenges.length === 0 ? (
                <p className="mt-5 rounded-2xl border border-[#ddead1] bg-[#F8FAF6] p-4 text-xs text-[#606F49]">
                  No timed challenges are published yet.
                </p>
              ) : (
                <>
                  <div className="mt-5">
                    <label
                      htmlFor="challenge-topic-select"
                      className="block text-xs font-semibold text-[#4b6043] sm:text-sm"
                    >
                      Challenge topic
                    </label>
                    <div className="mt-2">
                      <AnimatedSelect
                        id="challenge-topic-select"
                        ariaLabel="Challenge topic"
                        value={selectedChallenge?.id ?? ""}
                        onChange={setSelectedId}
                        options={data.challenges.map((c) => ({
                          value: c.id,
                          label: c.topicLabel,
                        }))}
                      />
                    </div>
                  </div>

                  {selectedChallenge && (
                    <AnimatedContentSwap
                      swapKey={selectedChallenge.id}
                      direction="fade"
                      className="mt-4 rounded-2xl border border-[#b3cf99] bg-[#E8F1E3]/80 p-4"
                    >
                      <div className="flex flex-wrap items-center gap-4 text-sm text-[#0F2E12]">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock
                            className="h-4 w-4 text-[#245A1F]"
                            strokeWidth={2}
                            aria-hidden="true"
                          />
                          <span>
                            <strong className="font-bold">
                              {formatTimerLabel(
                                selectedChallenge.time_limit_seconds,
                              )}
                            </strong>{" "}
                            timer
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <List
                            className="h-4 w-4 text-[#245A1F]"
                            strokeWidth={2}
                            aria-hidden="true"
                          />
                          <span>
                            <strong className="font-bold">
                              {selectedChallenge.question_count}
                            </strong>{" "}
                            questions
                          </span>
                        </span>
                      </div>

                      <p className="mt-2.5 text-xs leading-relaxed text-[#4b6043]">
                        Question types:{" "}
                        {formatQuestionTypesList(
                          selectedChallenge.question_types as QuestionType[],
                        )}
                        .
                      </p>

                      {selectedChallenge.best && (
                        <p className="mt-2 text-xs font-semibold text-[#245A1F]">
                          Personal best: {selectedChallenge.best.score} pts
                          {selectedChallenge.playedThisWeek
                            ? " · Weekly entry recorded"
                            : ""}
                        </p>
                      )}
                    </AnimatedContentSwap>
                  )}

                  <div className="mt-5">
                    <button
                      type="button"
                      disabled={pending || !selectedChallenge}
                      onClick={handleStartChallenge}
                      className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#245A1F] px-5 py-3 text-sm font-semibold text-white transition-all duration-200 active:scale-[0.98] hover:bg-[#3F7A2E] disabled:opacity-45 cursor-pointer"
                    >
                      {pending && (
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                      )}
                      <span>Start challenge</span>
                      <ArrowRight
                        className="h-4 w-4"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                    </button>
                  </div>

                  <p className="mt-4 text-xs leading-relaxed text-[#606F49]">
                    Unanswered questions count as wrong. Your best score appears
                    on the main board; only your first attempt each week counts
                    on the weekly board.
                  </p>
                </>
              )}
            </section>
          )}

          {/* LEADERBOARD CARD (Snaps ONLY when 2nd card on /challenge, NEVER when first content on /challenge/leaderboard) */}
          <section
            data-sr="right"
            aria-labelledby="leaderboard-card-heading"
            className={`${leaderboardOnly ? "" : "pq-section-snap "}min-w-0 rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-7 ${
              leaderboardOnly ? "" : "lg:col-span-7"
            }`}
          >
            <div className="pq-sticky-handoff bg-white/95 pb-3 pt-0.5 backdrop-blur-md">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Trophy
                    className="h-5 w-5 shrink-0 text-[#245A1F]"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  <h2
                    id="leaderboard-card-heading"
                    className="text-lg font-bold text-[#0F2E12] sm:text-xl"
                  >
                    Leaderboard
                  </h2>
                </div>

                {!leaderboardOnly && (
                  <Link
                    href="/challenge/leaderboard"
                    className="text-xs font-semibold text-[#245A1F] hover:underline"
                  >
                    Full board
                  </Link>
                )}
              </div>

              {/* Gliding Tabs: Overall | Selected module | This week */}
              <div className="mt-3.5">
                <GlidingTabs
                  ariaLabel="Leaderboard view"
                  size="sm"
                  variant="moss"
                  items={
                    [
                      { id: "overall", label: "Overall" },
                      { id: "selected", label: "Selected module" },
                      { id: "weekly", label: "This week" },
                    ] as const
                  }
                  value={activeTab}
                  onChange={setActiveTab}
                />
              </div>
            </div>

            {leaderboardOnly &&
              data.challenges.length > 0 &&
              activeTab === "selected" && (
                <div className="mt-4 max-w-xs">
                  <AnimatedSelect
                    size="sm"
                    variant="subtle"
                    ariaLabel="Choose challenge topic"
                    value={selectedChallenge?.id ?? ""}
                    onChange={setSelectedId}
                    options={data.challenges.map((c) => ({
                      value: c.id,
                      label: c.topicLabel,
                    }))}
                  />
                </div>
              )}

            {data.isPreviewMode && (
              <p className="mt-3.5 text-xs leading-relaxed text-[#606F49]">
                Demo standings include sample students. Your own scores are saved
                only on this device.
              </p>
            )}

            <AnimatedContentSwap
              swapKey={`${activeTab}:${selectedChallenge?.id ?? "all"}`}
              direction="fade"
            >
              {activeBoardRows.length === 0 ? (
                /* ANIMATED LEADERBOARD IDLE STATE */
                <div className="mt-4 overflow-hidden rounded-2xl border border-[#ddead1] bg-[#F8FAF6] px-5 py-8 text-center sm:px-6 sm:py-10">
                  <div className="relative mx-auto flex h-16 w-16 items-center justify-center">
                    <span
                      aria-hidden="true"
                      className="pq-halo-pulse absolute inset-0 rounded-full bg-[#9BE086]/25 blur-md"
                    />
                    <span
                      aria-hidden="true"
                      className="pq-orbit-ring absolute -inset-1.5 rounded-full border border-dashed border-[#87ab69]/55"
                    />
                    <span className="pq-lb-idle-trophy relative flex h-14 w-14 items-center justify-center rounded-2xl border border-[#c7ddb5] bg-white text-[#245A1F] shadow-2xs">
                      <Trophy className="h-6 w-6" strokeWidth={1.9} aria-hidden="true" />
                    </span>
                  </div>

                  <h3 className="mt-4 text-base font-bold text-[#0F2E12] sm:text-lg">
                    The podium is wide open
                  </h3>
                  <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-[#606F49] sm:text-sm">
                    {activeTab === "weekly"
                      ? "No timed challenge scores posted yet this week. Complete a sprint to claim #1."
                      : "No timed challenge scores posted on this board yet. Be the first on the podium!"}
                  </p>

                  {/* Idle Ghost Podium Preview */}
                  <div
                    aria-hidden="true"
                    className="mx-auto mt-6 grid max-w-xs grid-cols-3 items-end gap-2.5 px-2"
                  >
                    <div className="pq-lb-idle-pillar flex flex-col items-center gap-1.5 [animation-delay:120ms]">
                      <span className="text-[11px] font-bold text-[#606F49]">#2</span>
                      <div className="h-11 w-full rounded-t-xl border border-dashed border-[#c7ddb5] bg-white/75" />
                    </div>
                    <div className="pq-lb-idle-pillar flex flex-col items-center gap-1.5">
                      <Crown className="h-4 w-4 text-[#3F7A2E]" strokeWidth={2} />
                      <span className="text-xs font-extrabold text-[#245A1F]">#1</span>
                      <div className="h-16 w-full rounded-t-xl border border-[#95bb72] bg-[#EEF3E9]/90" />
                    </div>
                    <div className="pq-lb-idle-pillar flex flex-col items-center gap-1.5 [animation-delay:240ms]">
                      <span className="text-[11px] font-bold text-[#606F49]">#3</span>
                      <div className="h-9 w-full rounded-t-xl border border-dashed border-[#c7ddb5] bg-white/75" />
                    </div>
                  </div>

                  {leaderboardOnly && (
                    <div className="mt-6">
                      <Link
                        href="/challenge"
                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#245A1F] px-5 py-2.5 text-xs font-semibold text-white shadow-2xs transition-all active:scale-[0.98] hover:bg-[#3F7A2E] sm:text-sm"
                      >
                        <Zap className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                        <span>Start a timed challenge</span>
                      </Link>
                    </div>
                  )}
                </div>
              ) : (
                <div className="mt-4 space-y-4">
                  {/* ANIMATED TOP-3 PODIUM STAGE */}
                  {(leaderboardOnly || topThree.length >= 2) && (
                    <div className="grid grid-cols-3 items-end gap-2 rounded-2xl border border-[#ddead1] bg-[#F8FAF6] p-3.5 pt-5 sm:gap-3.5 sm:p-5">
                      {[1, 0, 2].map((slotIdx, visualOrder) => {
                        const entry = topThree[slotIdx];
                        const rankNum = slotIdx + 1;
                        const heightClass =
                          rankNum === 1
                            ? "h-20 sm:h-24"
                            : rankNum === 2
                              ? "h-14 sm:h-16"
                              : "h-11 sm:h-13";

                        if (!entry) {
                          return (
                            <div
                              key={`empty-slot-${rankNum}`}
                              className="flex flex-col items-center justify-end gap-1.5 opacity-55"
                            >
                              <span className="flex h-8 w-8 items-center justify-center rounded-full border border-dashed border-[#c7ddb5] text-[11px] font-bold text-[#606F49]">
                                #{rankNum}
                              </span>
                              <span className="text-[11px] font-medium text-[#728359]">
                                Open
                              </span>
                              <div
                                className={`w-full rounded-t-xl border border-dashed border-[#c7ddb5] bg-white/60 ${heightClass}`}
                              />
                            </div>
                          );
                        }

                        const initial = (entry.name || "?")
                          .trim()
                          .charAt(0)
                          .toUpperCase();

                        return (
                          <div
                            key={`podium-${entry.user_id}-${rankNum}`}
                            style={{ animationDelay: `${visualOrder * 85}ms` }}
                            className="pq-podium-rise flex min-w-0 flex-col items-center justify-end text-center"
                          >
                            <div className="relative mb-1.5">
                              {rankNum === 1 && (
                                <Crown
                                  className="pq-lb-crown mx-auto mb-0.5 h-4 w-4 text-[#245A1F]"
                                  strokeWidth={2.2}
                                  aria-hidden="true"
                                />
                              )}
                              <span
                                className={`mx-auto flex items-center justify-center rounded-full font-bold shadow-2xs ${
                                  rankNum === 1
                                    ? "h-11 w-11 bg-[#245A1F] text-sm text-white ring-2 ring-[#9BE086]/60"
                                    : "h-9 w-9 border border-[#c7ddb5] bg-white text-xs text-[#0F2E12]"
                                }`}
                              >
                                {entry.avatar_url ? (
                                  /* eslint-disable-next-line @next/next/no-img-element */
                                  <img
                                    src={entry.avatar_url}
                                    alt=""
                                    className="h-full w-full rounded-full object-cover"
                                  />
                                ) : (
                                  initial
                                )}
                              </span>
                            </div>

                            <p className="w-full truncate px-1 text-xs font-bold text-[#0F2E12]">
                              {entry.name}
                            </p>
                            <p className="text-[11px] font-semibold text-[#245A1F]">
                              <CountUp value={entry.score} /> pts
                            </p>

                            <div
                              className={`mt-2 flex w-full flex-col items-center justify-center rounded-t-xl border px-1.5 ${heightClass} ${
                                rankNum === 1
                                  ? "border-[#245A1F] bg-[#245A1F] text-white"
                                  : "border-[#c7ddb5] bg-[#EEF3E9] text-[#0F2E12]"
                              }`}
                            >
                              <Award
                                className={`h-4 w-4 ${
                                  rankNum === 1
                                    ? "text-[#DCEBCA]"
                                    : "text-[#245A1F]"
                                }`}
                                strokeWidth={2}
                                aria-hidden="true"
                              />
                              <span className="mt-0.5 text-[10px] font-bold uppercase tracking-wider opacity-90">
                                #{rankNum} · {formatDurationSec(entry.duration_ms)}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* STAGGERED RANKED LIST */}
                  <ol className="divide-y divide-[#EEF3E9]">
                    {activeBoardRows.map((row, rIdx) => {
                      const initial = (row.name || "?")
                        .trim()
                        .charAt(0)
                        .toUpperCase();
                      return (
                        <li
                          key={`${row.rank}-${row.user_id}`}
                          style={{
                            animationDelay: `${Math.min(rIdx, 8) * 45}ms`,
                          }}
                          className={`pq-lb-row flex items-center justify-between gap-3 py-3.5 text-sm ${
                            row.is_me
                              ? "-mx-3 rounded-2xl bg-[#EEF3E9] px-3 font-semibold"
                              : ""
                          }`}
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-3">
                            <span className="w-7 shrink-0 text-xs font-bold text-[#606F49] sm:text-sm">
                              #{row.rank}
                            </span>

                            {row.avatar_url ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={row.avatar_url}
                                alt=""
                                className="h-8 w-8 shrink-0 rounded-full object-cover"
                              />
                            ) : (
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#A6B98B] text-xs font-bold text-[#0F2E12]">
                                {initial}
                              </span>
                            )}

                            <div className="min-w-0 flex-1">
                              <p className="break-words font-bold leading-snug text-[#0F2E12]">
                                {row.name}
                                {row.is_me && (
                                  <span className="ml-1.5 inline-flex items-center gap-1 rounded-full bg-[#245A1F] px-2 py-0.5 text-[10px] font-bold text-white">
                                    <Sparkles
                                      className="h-2.5 w-2.5 text-[#DCEBCA]"
                                      strokeWidth={2.2}
                                      aria-hidden="true"
                                    />
                                    <span>You</span>
                                  </span>
                                )}
                              </p>
                              <p className="text-[11px] text-[#606F49]">
                                {formatDurationSec(row.duration_ms)}
                              </p>
                            </div>
                          </div>

                          <span className="shrink-0 whitespace-nowrap font-bold text-[#245A1F]">
                            <CountUp value={row.score} /> pts
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              )}
            </AnimatedContentSwap>

            <p className="mt-4 border-t border-[#EEF3E9] pt-3.5 text-xs text-[#606F49]">
              {myRow
                ? `Your rank: #${myRow.rank} with ${myRow.score} pts.`
                : "Finish a challenge to see your rank here."}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

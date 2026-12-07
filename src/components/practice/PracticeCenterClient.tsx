"use client";

import React, { useEffect, useMemo, useState, useSyncExternalStore, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckSquare,
  Layers,
  LayoutGrid,
  Loader2,
  Sparkles,
  Square,
  Target,
} from "lucide-react";
import { startAttempt } from "@/actions/quiz";
import { GuestPrompt } from "@/components/guest/GuestMode";
import { startGuestQuiz } from "@/lib/guest/quiz-client";
import { AnimatedSelect } from "@/components/ui/AnimatedSelect";
import { CountUp } from "@/components/ui/MotionPrimitives";
import type {
  PracticeCenterPayload,
  WeakSpotItem,
} from "@/lib/data/practice";
import {
  createPreviewAttempt,
  getPreviewFlashcardState,
  getPreviewModuleMutations,
  getPreviewWeakTerms,
  isPreviewModuleHiddenFromStudents,
  MODULES_MUTATED_EVENT,
} from "@/lib/preview-store";
import type { QuestionType } from "@/types/db";

const QUESTION_TYPE_OPTIONS: { value: QuestionType; label: string }[] = [
  { value: "multiple_choice", label: "Multiple Choice" },
  { value: "identification", label: "Identification" },
  { value: "true_false", label: "True or False" },
];

const QUESTION_COUNT_OPTIONS = [5, 10, 15, 20, 25, 30];
/** Same bounds as the server's startAttempt schema. */
const MIN_QUESTIONS = 1;
const MAX_QUESTIONS = 100;

const emptySubscribe = () => () => {};
function useIsHydrated() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

export function PracticeCenterClient({
  data,
  initialModuleParam,
  focusWeakSpotsOnly = false,
}: {
  data: PracticeCenterPayload;
  initialModuleParam?: string;
  focusWeakSpotsOnly?: boolean;
}) {
  const router = useRouter();
  const hydrated = useIsHydrated();
  const [isPending, startTransition] = useTransition();
  const [mutationTick, setMutationTick] = useState(0);

  useEffect(() => {
    const onMutated = () => setMutationTick((t) => t + 1);
    window.addEventListener(MODULES_MUTATED_EVENT, onMutated);
    window.addEventListener("storage", onMutated);
    return () => {
      window.removeEventListener(MODULES_MUTATED_EVENT, onMutated);
      window.removeEventListener("storage", onMutated);
    };
  }, []);

  const effectiveModules = useMemo(() => {
    void mutationTick;
    if (!data.isPreviewMode || !hydrated) return data.modules;
    const mut = getPreviewModuleMutations();
    return data.modules
      .filter((m) => !isPreviewModuleHiddenFromStudents(m.id))
      .map((m) => {
        const edit = mut.editsById[m.id];
        return edit?.title ? { ...m, title: edit.title } : m;
      });
  }, [data.isPreviewMode, data.modules, hydrated, mutationTick]);

  const initialSelectedModuleIds = useMemo(() => {
    if (initialModuleParam) {
      const match = effectiveModules.find(
        (m) => m.slug === initialModuleParam || m.id === initialModuleParam,
      );
      if (match) return [match.id];
    }
    return effectiveModules[0] ? [effectiveModules[0].id] : [];
  }, [effectiveModules, initialModuleParam]);

  const [selectedModuleIds, setSelectedModuleIds] = useState<string[]>(
    initialSelectedModuleIds,
  );
  const [selectedTypes, setSelectedTypes] = useState<QuestionType[]>([
    "multiple_choice",
    "identification",
    "true_false",
  ]);
  const [questionCount, setQuestionCount] = useState<number>(10);
  // Raw text of the count field, so users can type freely before it is validated.
  const [questionCountInput, setQuestionCountInput] = useState("10");
  const questionCountError = (() => {
    const t = questionCountInput.trim();
    if (!t) return "Enter a number of questions.";
    if (!/^\d+$/.test(t)) return "Use a whole number.";
    const n = Number(t);
    if (n < MIN_QUESTIONS || n > MAX_QUESTIONS) return `Choose between ${MIN_QUESTIONS} and ${MAX_QUESTIONS}.`;
    return null;
  })();
  const setCount = (n: number) => {
    setQuestionCount(n);
    setQuestionCountInput(String(n));
  };
  const [flashcardModuleId, setFlashcardModuleId] = useState<string>(() => {
    if (initialModuleParam) {
      const match = effectiveModules.find(
        (m) => m.slug === initialModuleParam || m.id === initialModuleParam,
      );
      if (match) return match.id;
    }
    return effectiveModules[0]?.id ?? "all";
  });
  const [stillLearningOnly, setStillLearningOnly] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Merge server weak spots with local preview weak spots when in preview mode
  const effectiveWeakSpots: WeakSpotItem[] = useMemo(() => {
    void mutationTick;
    if (!data.isPreviewMode || !hydrated) return data.weakSpots;
    const validIds = new Set(effectiveModules.map((m) => m.id));
    const local = getPreviewWeakTerms(
      data.previewTerms
        .filter((t) => validIds.has(t.module_id))
        .map((t) => ({
          id: t.id,
          term: t.term,
          module_id: t.module_id,
          moduleTitle: t.moduleTitle,
        })),
    );
    const slugMap = new Map(effectiveModules.map((m) => [m.id, m.slug]));
    const titleMap = new Map(effectiveModules.map((m) => [m.id, m.title]));
    return local.map((w) => ({
      key_term_id: w.key_term_id,
      manual_question_id: null,
      label: w.label,
      misses: w.misses,
      moduleId: w.module_id,
      moduleTitle: titleMap.get(w.module_id) ?? w.moduleTitle,
      moduleSlug: slugMap.get(w.module_id) ?? null,
    }));
  }, [data.isPreviewMode, data.previewTerms, data.weakSpots, effectiveModules, hydrated, mutationTick]);

  // Estimate available question pool for selected modules & question types
  const availableQuestionsCount = useMemo(() => {
    const chosenSet = new Set(selectedModuleIds);
    const totalBaseTerms = effectiveModules
      .filter((m) => chosenSet.has(m.id))
      .reduce((sum, m) => sum + m.termCount, 0);
    return totalBaseTerms * selectedTypes.length;
  }, [effectiveModules, selectedModuleIds, selectedTypes]);

  // Compute flashcard count for the chosen module & "Still learning" filter
  const selectedFlashcardCount = useMemo(() => {
    const targetMods =
      flashcardModuleId === "all"
        ? effectiveModules
        : effectiveModules.filter((m) => m.id === flashcardModuleId);

    if (!stillLearningOnly) {
      return targetMods.reduce((sum, m) => sum + m.flashcardCount, 0);
    }

    if (data.isPreviewMode && hydrated) {
      const state = getPreviewFlashcardState();
      const modSet = new Set(targetMods.map((m) => m.id));
      const matching = data.previewTerms.filter((t) => {
        if (!modSet.has(t.module_id)) return false;
        const st = state[`t:${t.id}`];
        return !st || st.box <= 1;
      });
      return matching.length;
    }

    const learningTotal = targetMods.reduce(
      (sum, m) => sum + m.stillLearningCount,
      0,
    );
    return learningTotal || targetMods.reduce((sum, m) => sum + m.flashcardCount, 0);
  }, [
    data.isPreviewMode,
    data.previewTerms,
    effectiveModules,
    flashcardModuleId,
    hydrated,
    stillLearningOnly,
  ]);

  function toggleModule(id: string) {
    setErrorMsg(null);
    setSelectedModuleIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function toggleQuestionType(type: QuestionType) {
    setErrorMsg(null);
    setSelectedTypes((prev) => {
      if (prev.includes(type)) {
        return prev.length > 1 ? prev.filter((t) => t !== type) : prev;
      }
      return [...prev, type];
    });
  }

  function handleStartPractice() {
    setErrorMsg(null);
    if (selectedModuleIds.length === 0) {
      setErrorMsg("Choose at least one module to build your quiz.");
      return;
    }
    if (selectedTypes.length === 0) {
      setErrorMsg("Choose at least one question type.");
      return;
    }
    if (questionCountError) {
      setErrorMsg(`Number of questions: ${questionCountError}`);
      return;
    }

    startTransition(async () => {
      if (data.isPreviewMode) {
        const created = createPreviewAttempt({
          mode: "practice",
          moduleIds: selectedModuleIds,
          types: selectedTypes,
          count: questionCount,
          terms: data.previewTerms,
        });
        if (!created.ok) {
          setErrorMsg(created.message);
          return;
        }
        router.push(`/practice/${created.attemptId}`);
        return;
      }

      if (data.isGuest) {
        // Guests: generated and graded by the server, kept on this device.
        const created = await startGuestQuiz({
          mode: "practice",
          moduleIds: selectedModuleIds,
          types: selectedTypes,
          count: questionCount,
        });
        if (!created.ok) {
          setErrorMsg(created.message);
          return;
        }
        router.push(`/practice/${created.attemptId}`);
        return;
      }

      const res = await startAttempt({
        mode: "practice",
        moduleIds: selectedModuleIds,
        types: selectedTypes,
        count: questionCount,
      });
      if (!res.ok) {
        setErrorMsg(res.message);
        return;
      }
      router.push(`/practice/${res.data.attemptId}`);
    });
  }

  function handleStartWeakSpots(scopedModuleId?: string) {
    setErrorMsg(null);
    startTransition(async () => {
      if (data.isPreviewMode) {
        const filteredWeak = scopedModuleId
          ? effectiveWeakSpots.filter((w) => w.moduleId === scopedModuleId)
          : effectiveWeakSpots;

        if (filteredWeak.length === 0) {
          setErrorMsg(
            "No weak spots yet — finish a practice quiz first and any missed terms will appear here.",
          );
          return;
        }

        const modIds = Array.from(
          new Set(
            filteredWeak
              .map((w) => w.moduleId)
              .filter((x): x is string => Boolean(x)),
          ),
        );
        const termIds = new Set(
          filteredWeak
            .map((w) => w.key_term_id)
            .filter((x): x is string => Boolean(x)),
        );

        const created = createPreviewAttempt({
          mode: "weak_spots",
          moduleIds: modIds.length ? modIds : data.modules.map((m) => m.id),
          types: ["multiple_choice", "identification", "true_false"],
          count: Math.max(5, termIds.size * 2),
          terms: data.previewTerms,
          onlyTermIds: termIds,
        });
        if (!created.ok) {
          setErrorMsg(created.message);
          return;
        }
        router.push(`/practice/${created.attemptId}`);
        return;
      }

      const res = await startAttempt({
        mode: "weak_spots",
        moduleIds: scopedModuleId ? [scopedModuleId] : undefined,
        types: ["multiple_choice", "identification", "true_false"],
        count: 15,
      });
      if (!res.ok) {
        setErrorMsg(res.message);
        return;
      }
      router.push(`/practice/${res.data.attemptId}`);
    });
  }

  const flashcardTargetHref = useMemo(() => {
    const sp = new URLSearchParams();
    if (flashcardModuleId === "all") {
      sp.set("module", "all");
    } else {
      const mod = data.modules.find((m) => m.id === flashcardModuleId);
      if (mod) sp.set("module", mod.slug);
    }
    if (stillLearningOnly) sp.set("learning", "1");
    const qs = sp.toString();
    return qs ? `/practice/flashcards?${qs}` : "/practice/flashcards";
  }, [data.modules, flashcardModuleId, stillLearningOnly]);

  if (focusWeakSpotsOnly) {
    return (
      <div className="w-full max-w-full overflow-x-clip sm:pb-14">
        <section data-pq-page-header className="relative overflow-hidden bg-[#0F2E12] px-4 pb-11 pt-5 text-white sm:px-6 sm:pb-16 sm:pt-8 lg:px-8">
          <div
            aria-hidden="true"
            data-sr-parallax="0.24" suppressHydrationWarning
            className="pq-page-header-glow pointer-events-none absolute -inset-y-8 inset-x-0"
            style={{
              backgroundImage:
                "radial-gradient(circle at 82% 24%, rgba(169,199,139,0.18) 0%, transparent 45%), linear-gradient(135deg, #0F2E12 0%, #173F1A 58%, #245A1F 100%)",
            }}
          />
          <div className="relative mx-auto max-w-5xl space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#CFE1B9]">
              Practice Center
            </p>
            <h1 className="text-2xl font-bold leading-tight text-white sm:text-4xl">
              Your Weak Spots
            </h1>
            <p className="max-w-xl text-xs leading-relaxed text-[#CFE1B9] sm:text-sm">
              Focus on terms you missed in an earlier quiz. Correct answers remove
              terms from this list automatically.
            </p>
          </div>
        </section>

        <div className="relative z-10 -mt-5 w-full max-w-full rounded-t-[26px] border-t border-[#ddead1] bg-[#FCFDFB] px-4 pb-12 pt-6 shadow-sheet sm:mx-auto sm:-mt-9 sm:max-w-5xl sm:rounded-3xl sm:border sm:p-8 sm:shadow-card">
          {data.isGuest ? (
            <GuestPrompt
              title="Weak Spots Need an Account"
              message="Your weak-spot list is built from every quiz you take, across devices. Create an account or log in to start tracking the terms you miss. You can keep practicing as a guest meanwhile."
            />
          ) : (
          <>
          {errorMsg && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50/90 px-4 py-3 text-xs font-medium text-red-800 sm:text-sm"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex flex-col justify-between gap-4 border-b border-[#EEF3E9] pb-5 sm:flex-row sm:items-center">
            <div>
              <p className="text-lg font-bold text-[#0F2E12] sm:text-xl">
                {effectiveWeakSpots.length}{" "}
                {effectiveWeakSpots.length === 1 ? "term" : "terms"} to revisit
              </p>
              <p className="mt-0.5 text-xs text-[#606F49]">
                Answer each missed term right on your next practice session to clear it.
              </p>
            </div>
            <button
              type="button"
              disabled={isPending || effectiveWeakSpots.length === 0}
              onClick={() => handleStartWeakSpots()}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#245A1F] px-5 py-2.5 text-sm font-semibold text-white transition-all hover:bg-[#3F7A2E] disabled:opacity-45 cursor-pointer"
            >
              {isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
              ) : (
                <Target className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              )}
              <span>Practice Weak Spots</span>
            </button>
          </div>

          {effectiveWeakSpots.length === 0 ? (
            <div className="py-12 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF3E9] text-[#245A1F]">
                <Check className="h-6 w-6" strokeWidth={2.2} aria-hidden="true" />
              </div>
              <h2 className="mt-3 text-base font-bold text-[#0F2E12]">
                Zero Weak Spots Right Now
              </h2>
              <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#606F49] sm:text-sm">
                Take a practice quiz from any module. Any terms you miss will gather
                here for targeted spaced review.
              </p>
              <Link
                href="/practice"
                className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#c7ddb5] bg-white px-5 py-2.5 text-xs font-semibold text-[#245A1F] transition-colors hover:bg-[#EEF3E9] sm:text-sm cursor-pointer"
              >
                <span>Build a Practice Quiz</span>
                <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <ul className="mt-5 divide-y divide-[#EEF3E9]">
              {effectiveWeakSpots.map((w, idx) => (
                <li
                  key={w.key_term_id ?? w.manual_question_id ?? idx}
                  className="flex flex-col justify-between gap-2.5 py-3.5 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0F2E12]">{w.label}</p>
                    <p className="mt-0.5 text-xs text-[#606F49]">
                      {w.moduleTitle ?? "Psychology module"} · Missed {w.misses}{" "}
                      {w.misses === 1 ? "time" : "times"}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {w.moduleSlug && (
                      <Link
                        href={`/study/${w.moduleSlug}`}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#ddead1] bg-[#F8FAF6] px-3 py-1.5 text-xs font-semibold text-[#245A1F] transition-colors hover:bg-[#EEF3E9] cursor-pointer"
                      >
                        <span>Review Module</span>
                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-full overflow-x-clip sm:pb-14">
      {/* PRACTICE CENTER HERO (Inspired by Practice Centerpng.png + Pattern 6 Parallax) */}
      <section data-pq-page-header className="relative overflow-hidden bg-[#0F2E12] px-4 pb-12 pt-6 text-white sm:px-6 sm:pb-18 sm:pt-9 lg:px-8">
        <div
          aria-hidden="true"
          data-sr-parallax="0.26" suppressHydrationWarning
          className="pq-page-header-glow pointer-events-none absolute -inset-y-10 inset-x-0"
          style={{
            backgroundImage:
              "radial-gradient(circle at 82% 24%, rgba(169,199,139,0.20) 0%, transparent 46%), linear-gradient(135deg, #0F2E12 0%, #173F1A 56%, #245A1F 100%)",
          }}
        />
        <div className="relative mx-auto max-w-7xl" data-sr="up" suppressHydrationWarning>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#CFE1B9] sm:text-xs">
            Practice Center
          </p>
          <h1 className="mt-2 text-2xl font-bold leading-tight text-white sm:text-4xl lg:text-[2.5rem]">
            Make It Stick.
          </h1>
          <p className="mt-2 max-w-xl text-xs leading-relaxed text-[#CFE1B9] sm:text-sm">
            No timer and no ranking. Practice as often as you need.
          </p>
          <div className="mt-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F0DF] px-3.5 py-1.5 text-xs font-semibold text-[#0F2E12]">
              <Sparkles
                className="h-3.5 w-3.5 text-[#245A1F]"
                strokeWidth={2}
                aria-hidden="true"
              />
              <span>Made from Your Modules</span>
            </span>
          </div>
        </div>
      </section>

      {/* ELEVATED WORKSPACE SHEET: Stacked Cards on Mobile -> 12-Col Split on Desktop */}
      <div className="relative z-10 -mt-5 w-full max-w-full rounded-t-[26px] border-t border-[#ddead1] bg-[#FCFDFB] px-4 pb-12 pt-5 shadow-sheet sm:mx-auto sm:-mt-10 sm:max-w-7xl sm:rounded-[30px] sm:border-0 sm:bg-transparent sm:px-6 sm:pt-10 sm:shadow-none lg:px-8">
        {errorMsg && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50/95 px-4 py-3 text-xs font-medium text-red-800 shadow-2xs sm:text-sm"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              strokeWidth={2}
              aria-hidden="true"
            />
            <span>{errorMsg}</span>
          </div>
        )}


        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:gap-6">
          {/* QUIZ BUILDER: steps 1-3 and Start Quiz in one card, so it's clear they all
              build the quiz. Desktop: modules left, settings right. Phones: 1 -> 2 -> 3. */}
          <section
            data-sr="up" suppressHydrationWarning
            aria-labelledby="build-quiz-heading"
            className="min-w-0 overflow-hidden rounded-2xl border border-[#ddead1] bg-white shadow-card lg:col-span-12"
          >
            <div className="flex items-center gap-3 bg-[#0F2E12] px-4 py-4 text-white sm:px-5">
              <Layers
                className="h-5 w-5 shrink-0 text-[#A9C78B]"
                strokeWidth={2}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <h2
                  id="build-quiz-heading"
                  className="text-sm font-bold text-white sm:text-base"
                >
                  Build a Practice Quiz
                </h2>
                <p className="mt-0.5 text-[11px] leading-snug text-[#CFE1B9] sm:text-xs">
                  Three steps: choose modules, question types and length, then start.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 p-4 sm:p-5 lg:grid-cols-12 lg:gap-8">
              <div className="min-w-0 lg:col-span-7 xl:col-span-8">

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2
                      id="practice-module-selection-heading"
                      className="text-sm font-bold text-[#0F2E12] sm:text-base"
                    >
                      1. Choose One or More Modules
                    </h2>
                    <p className="mt-0.5 text-xs text-[#606F49]">
                      Select the content your quiz should draw from.
                    </p>
                  </div>
                  {effectiveModules.length > 1 && (
                    <div className="flex items-center gap-2.5 text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => setSelectedModuleIds(effectiveModules.map((module) => module.id))}
                        className="cursor-pointer text-[#245A1F] hover:underline"
                      >
                        Select All
                      </button>
                      <span className="text-[#c7ddb5]" aria-hidden="true">|</span>
                      <button
                        type="button"
                        onClick={() => setSelectedModuleIds([])}
                        className="cursor-pointer text-[#606F49] hover:text-[#0F2E12] hover:underline"
                      >
                        Clear
                      </button>
                    </div>
                  )}
                </div>

                {effectiveModules.length === 0 ? (
                  <div className="mt-3 rounded-xl border border-[#ddead1] bg-[#F8FAF6] p-4 text-center text-xs text-[#606F49] sm:text-sm">
                    No published modules are available yet.
                  </div>
                ) : (
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
                    {effectiveModules.map((module) => {
                      const checked = selectedModuleIds.includes(module.id);
                      return (
                        <button
                          key={module.id}
                          type="button"
                          role="checkbox"
                          aria-checked={checked}
                          onClick={() => toggleModule(module.id)}
                          className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                            checked
                              ? "border-[#b3cf99] bg-[#EEF3E9]"
                              : "border-[#ddead1] bg-[#FAFDF8] hover:bg-[#F4F7F1]"
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <span
                              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                                checked
                                  ? "border-[#245A1F] bg-[#245A1F] text-white"
                                  : "border-[#97A97C] bg-white text-transparent"
                              }`}
                            >
                              <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                            </span>
                            <span className="min-w-0 break-words text-sm font-medium leading-snug text-[#0F2E12]">
                              {module.title}
                            </span>
                          </span>
                          <span className="shrink-0 whitespace-nowrap text-xs font-medium text-[#606F49]">
                            {module.sectionCount} {module.sectionCount === 1 ? "section" : "sections"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="min-w-0 border-t border-[#EEF3E9] pt-6 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0 xl:col-span-4">

              {/* Step 2: Choose question types (Mobile 2-row pill layout matching Practice Centerpng.png) */}
              <div>
                <h3 className="text-sm font-bold text-[#0F2E12] sm:text-base">
                  2. Choose Question Types
                </h3>
                <p className="mt-0.5 text-xs text-[#606F49]">
                  Pick the kinds of questions to include.
                </p>
                <div className="mt-3 flex flex-col items-start gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
                  {(() => {
                    const renderTypePill = (
                      opt: (typeof QUESTION_TYPE_OPTIONS)[number],
                    ) => {
                      const active = selectedTypes.includes(opt.value);
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="checkbox"
                          aria-checked={active}
                          onClick={() => toggleQuestionType(opt.value)}
                          className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border px-4 py-2.5 text-[13px] font-semibold transition-all active:scale-[0.98] cursor-pointer sm:text-sm ${
                            active
                              ? "border-[#245A1F] bg-[#245A1F] text-white shadow-2xs"
                              : "border-[#c7ddb5] bg-[#F8FAF6] text-[#0F2E12] hover:bg-[#EEF3E9]"
                          }`}
                        >
                          {active ? (
                            <CheckSquare
                              className="h-4 w-4 shrink-0 text-[#DCEBCA]"
                              strokeWidth={2}
                              aria-hidden="true"
                            />
                          ) : (
                            <Square
                              className="h-4 w-4 shrink-0 text-[#606F49]"
                              strokeWidth={2}
                              aria-hidden="true"
                            />
                          )}
                          <span className="whitespace-nowrap">{opt.label}</span>
                        </button>
                      );
                    };

                    return (
                      <>
                        {renderTypePill(QUESTION_TYPE_OPTIONS[0])}
                        <div className="flex flex-wrap items-center gap-2.5">
                          {QUESTION_TYPE_OPTIONS.slice(1).map((opt) =>
                            renderTypePill(opt),
                          )}
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>

              {/* Step 3: Number of questions */}
              <div className="mt-6">
                <label
                  htmlFor="practice-question-count"
                  className="block text-sm font-bold text-[#0F2E12] sm:text-base"
                >
                  3. Number of Questions
                </label>
                <p className="mt-0.5 text-xs text-[#606F49]">
                  How long should this quiz be?
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <input
                    id="practice-question-count"
                    type="number"
                    inputMode="numeric"
                    min={MIN_QUESTIONS}
                    max={MAX_QUESTIONS}
                    step={1}
                    value={questionCountInput}
                    aria-invalid={Boolean(questionCountError)}
                    aria-describedby="practice-question-count-help"
                    onChange={(e) => {
                      const raw = e.target.value;
                      setQuestionCountInput(raw);
                      const n = Number(raw);
                      if (/^\d+$/.test(raw) && n >= MIN_QUESTIONS && n <= MAX_QUESTIONS) setQuestionCount(n);
                    }}
                    onBlur={() => {
                      // Snap out-of-range or partial input back to something valid.
                      const n = Math.round(Number(questionCountInput));
                      if (!Number.isFinite(n) || questionCountInput.trim() === "") setCount(questionCount);
                      else setCount(Math.min(MAX_QUESTIONS, Math.max(MIN_QUESTIONS, n)));
                    }}
                    className={`min-h-11 w-28 rounded-xl border bg-[#FAFDF8] px-3.5 py-2 text-sm font-semibold text-[#0F2E12] focus:bg-white focus:outline-none focus:ring-2 ${
                      questionCountError
                        ? "border-red-400 focus:border-red-500 focus:ring-red-200"
                        : "border-[#c7ddb5] focus:border-[#245A1F] focus:ring-[#245A1F]/15"
                    }`}
                  />
                  <span className="text-xs font-medium text-[#606F49]">questions</span>
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quick picks">
                    {QUESTION_COUNT_OPTIONS.map((n) => {
                      const selected = questionCountInput.trim() === String(n);
                      return (
                        <button
                          key={n}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => setCount(n)}
                          className={`pq-question-count-preset min-h-9 min-w-10 rounded-lg border px-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                            selected
                              ? "border-[#245A1F] bg-[#245A1F] text-white"
                              : "border-[#c7ddb5] bg-white text-[#245A1F] hover:bg-[#EEF3E9]"
                          }`}
                        >
                          {n}
                        </button>
                      );
                    })}
                  </div>
                </div>
                {questionCountError ? (
                  <p id="practice-question-count-help" className="mt-1.5 text-xs font-medium text-red-700">
                    {questionCountError}
                  </p>
                ) : (
                  <p id="practice-question-count-help" className="mt-1.5 text-xs text-[#606F49]">
                    Type any number from {MIN_QUESTIONS} to {MAX_QUESTIONS}, or pick a preset.
                    {questionCount > availableQuestionsCount && availableQuestionsCount > 0
                      ? ` Only ${availableQuestionsCount} are available, so the quiz will use all of them.`
                      : ""}
                  </p>
                )}
                {/* Question pool callout: the live size of the pool these settings draw from. */}
                <div
                  role="status"
                  aria-live="polite"
                  className={`pq-question-availability-card mt-3 flex items-center gap-3 rounded-2xl border px-3.5 py-3 ${
                    availableQuestionsCount === 0
                      ? "border-amber-200 bg-amber-50 dark:border-amber-400/30 dark:bg-amber-400/10"
                      : "border-[#b3cf99] bg-gradient-to-r from-[#E6F1DC] via-[#F3F8EE] to-white dark:border-[#8BD97C]/25 dark:from-[#1E3A22] dark:via-[#17301A] dark:to-transparent"
                  }`}
                >
                  <span
                    className={`pq-question-availability-icon grid h-10 w-10 shrink-0 place-items-center rounded-xl shadow-2xs ${
                      availableQuestionsCount === 0
                        ? "bg-amber-500 text-white"
                        : "bg-[#245A1F] text-white dark:bg-[#3F7A2E]"
                    }`}
                  >
                    {availableQuestionsCount === 0 ? (
                      <AlertCircle className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <Sparkles className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-baseline gap-x-1.5 leading-tight">
                      <CountUp
                        value={availableQuestionsCount}
                        className={`pq-question-availability-count text-2xl font-bold tabular-nums ${
                          availableQuestionsCount === 0
                            ? "text-amber-800 dark:text-amber-200"
                            : "text-[#0F2E12] dark:text-[#ECF6E5]"
                        }`}
                      />
                      <span
                        className={`pq-question-availability-label text-xs font-semibold sm:text-sm ${
                          availableQuestionsCount === 0
                            ? "text-amber-800 dark:text-amber-200"
                            : "text-[#245A1F] dark:text-[#9BE086]"
                        }`}
                      >
                        {availableQuestionsCount === 1 ? "question" : "questions"} available
                      </span>
                    </p>
                    <p className="pq-question-availability-note mt-0.5 text-[11px] text-[#606F49] sm:text-xs dark:text-[#B5C99A]">
                      {availableQuestionsCount === 0
                        ? "Choose a module and question type to build a quiz."
                        : "with these selections"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Start quiz CTA */}
              <div className="mt-6">
                <button
                  type="button"
                  disabled={isPending || selectedModuleIds.length === 0 || Boolean(questionCountError)}
                  onClick={handleStartPractice}
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#245A1F] px-5 py-3 text-sm font-semibold text-white transition-all duration-200 active:scale-[0.98] hover:bg-[#3F7A2E] disabled:opacity-45 cursor-pointer"
                >
                  {isPending ? (
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  ) : null}
                  <span>Start Quiz</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
              </div>
            </div>
          </section>

          {/* STUDY TOOLS: flashcards and weak-spot review, separate from the quiz builder */}
          <div className="grid min-w-0 grid-cols-1 gap-5 md:grid-cols-2 lg:col-span-12">

            {/* CARD 2: FLASHCARDS (Practice Centerpng.png middle card) */}
            <section
              data-sr="up" suppressHydrationWarning
              aria-labelledby="flashcards-card-heading"
              className="rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-7"
            >
              <div className="flex items-center gap-2.5">
                <LayoutGrid
                  className="h-5 w-5 shrink-0 text-[#245A1F]"
                  strokeWidth={2}
                  aria-hidden="true"
                />
                <h2
                  id="flashcards-card-heading"
                  className="text-lg font-bold text-[#0F2E12] sm:text-xl"
                >
                  Flashcards
                </h2>
              </div>

              <p className="mt-2.5 text-xs leading-relaxed text-[#606F49] sm:text-sm">
                Flip a card, then mark whether you know it. Cards you&apos;re still
                learning return sooner.
              </p>

              <div className="mt-4">
                <label
                  htmlFor="flashcards-module-select"
                  className="block text-xs font-semibold text-[#4b6043] sm:text-sm"
                >
                  Choose a Module
                </label>
                <div className="mt-2">
                  <AnimatedSelect
                    id="flashcards-module-select"
                    ariaLabel="Choose a flashcard module"
                    value={flashcardModuleId}
                    onChange={setFlashcardModuleId}
                    options={[
                      { value: "all", label: "All Modules" },
                      ...effectiveModules.map((mod) => ({
                        value: mod.id,
                        label: mod.title,
                      })),
                    ]}
                  />
                </div>
              </div>

              <label className="mt-4 flex min-h-10 items-center gap-2.5 text-xs font-medium text-[#0F2E12] sm:text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={stillLearningOnly}
                  onChange={(e) => setStillLearningOnly(e.target.checked)}
                  className="h-4 w-4 rounded border-[#97A97C] accent-[#245A1F] cursor-pointer"
                />
                <span>Review Only &ldquo;Still Learning&rdquo; Cards</span>
              </label>

              <div className="mt-4">
                <Link
                  href={flashcardTargetHref}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#dce6d5] bg-white px-4 py-2.5 text-xs font-bold text-[#0F2E12] shadow-news transition-all hover:border-[#87ab69] hover:bg-[#EEF3E9] sm:text-sm cursor-pointer"
                >
                  <span>
                    Review {selectedFlashcardCount}{" "}
                    {selectedFlashcardCount === 1 ? "card" : "cards"}
                  </span>
                  <ArrowRight className="h-4 w-4 text-[#245A1F]" strokeWidth={2} aria-hidden="true" />
                </Link>
              </div>
            </section>

            {/* CARD 3: YOUR WEAK SPOTS (Pattern 5 Zoom-on-Scroll + Pattern 3 Scale Reveal) */}
            <section
              data-sr="scale" suppressHydrationWarning
              aria-labelledby="weak-spots-heading"
              className="overflow-hidden rounded-3xl border border-[#ddead1] bg-white shadow-card"
            >
              <div
                data-sr-zoom="" suppressHydrationWarning
                data-sr-zoom-min="0.97"
                data-sr-zoom-max="1.015"
                className="p-5 sm:p-7"
              >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Target
                    className="h-5 w-5 shrink-0 text-[#245A1F]"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  <h2
                    id="weak-spots-heading"
                    className="text-lg font-bold text-[#0F2E12] sm:text-xl"
                  >
                    Your Weak Spots
                  </h2>
                </div>
                {effectiveWeakSpots.length > 0 && (
                  <Link
                    href="/practice/weak-spots"
                    className="text-xs font-semibold text-[#245A1F] hover:underline cursor-pointer"
                  >
                    View List
                  </Link>
                )}
              </div>

              <p className="mt-2.5 text-xs leading-relaxed text-[#606F49] sm:text-sm">
                Focus on terms you missed in an earlier quiz. Correct answers
                remove terms from this list.
              </p>

              {data.isGuest ? (
                <GuestPrompt
                  compact
                  className="mt-4"
                  title="Needs an Account"
                  message="Create an account or log in to track the terms you miss."
                />
              ) : (
              <>
              <p className="mt-4 text-sm font-medium text-[#0F2E12]">
                <strong className="font-bold">{effectiveWeakSpots.length}</strong>{" "}
                {effectiveWeakSpots.length === 1 ? "term" : "terms"} to revisit
              </p>

              {effectiveWeakSpots.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {effectiveWeakSpots.slice(0, 5).map((w, idx) => (
                    <span
                      key={w.key_term_id ?? w.manual_question_id ?? idx}
                      className="inline-flex items-center rounded-full bg-[#EEF3E9] px-3 py-1 text-xs font-medium text-[#245A1F]"
                    >
                      {w.label}
                    </span>
                  ))}
                  {effectiveWeakSpots.length > 5 && (
                    <span className="inline-flex items-center rounded-full bg-[#F4F7F1] px-2.5 py-1 text-xs font-medium text-[#606F49]">
                      +{effectiveWeakSpots.length - 5} more
                    </span>
                  )}
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleStartWeakSpots()}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#c7ddb5] bg-white px-4 py-2.5 text-xs font-semibold text-[#245A1F] transition-colors hover:bg-[#EEF3E9] disabled:opacity-50 sm:text-sm cursor-pointer"
                >
                  <span>Practice Weak Spots</span>
                </button>
              </div>
              </>
              )}
              </div>
            </section>
          </div>
        </div>


      </div>
    </div>
  );
}

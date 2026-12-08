"use client";

import React, { useEffect, useState, useTransition } from "react";
import { ModuleWorkspaceTabs } from "@/components/admin/ModuleWorkspaceTabs";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BarChart3,
  Check,
  Eye,
  EyeOff,
  Layers,
  LayoutGrid,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  createFlashcard,
  deleteFlashcard,
} from "@/actions/flashcards";
import {
  createQuestion,
  deleteQuestion,
  previewAutoQuestions,
  setQuestionHidden,
} from "@/actions/questions";
import { AnimatedSelect } from "@/components/ui/AnimatedSelect";
import type { AdminQuestionsPayload } from "@/lib/data/admin-loader";
import type { GeneratedItem } from "@/lib/quiz/types";
import type { QuestionType } from "@/types/db";
import { dialog } from "@/components/ui/Dialog";

export function ModuleAssessmentClient({
  data,
  initialSection = "questions",
}: {
  data: AdminQuestionsPayload;
  initialSection?: "questions" | "flashcards";
}) {
  const router = useRouter();
  const [subTab, setSubTab] = useState<"questions" | "flashcards">(
    initialSection,
  );
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [deletingQuestionId, setDeletingQuestionId] = useState<string | null>(null);
  const [deletingFlashcardId, setDeletingFlashcardId] = useState<string | null>(null);
  const [awaitingQuestionRefresh, setAwaitingQuestionRefresh] = useState(false);
  const [awaitingFlashcardRefresh, setAwaitingFlashcardRefresh] = useState(false);

  useEffect(() => {
    if (!deletingQuestionId || !awaitingQuestionRefresh) return;
    if (data.manualQuestions.some((question) => question.id === deletingQuestionId)) return;

    const frame = window.requestAnimationFrame(() => {
      setDeletingQuestionId(null);
      setAwaitingQuestionRefresh(false);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [awaitingQuestionRefresh, data.manualQuestions, deletingQuestionId]);

  useEffect(() => {
    if (!deletingFlashcardId || !awaitingFlashcardRefresh) return;
    if (data.manualFlashcards.some((flashcard) => flashcard.id === deletingFlashcardId)) return;

    const frame = window.requestAnimationFrame(() => {
      setDeletingFlashcardId(null);
      setAwaitingFlashcardRefresh(false);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [awaitingFlashcardRefresh, data.manualFlashcards, deletingFlashcardId]);

  // Manual Question Form
  const [qType, setQType] = useState<QuestionType>("multiple_choice");
  const [qSectionId, setQSectionId] = useState<string>("");
  const [qPrompt, setQPrompt] = useState("");
  const [qExplanation, setQExplanation] = useState("");
  const [choiceA, setChoiceA] = useState("");
  const [choiceB, setChoiceB] = useState("");
  const [choiceC, setChoiceC] = useState("");
  const [choiceD, setChoiceD] = useState("");
  const [correctChoiceId, setCorrectChoiceId] = useState<"a" | "b" | "c" | "d">(
    "a",
  );
  const [identAnswer, setIdentAnswer] = useState("");
  const [tfAnswer, setTfAnswer] = useState<boolean>(true);

  // Auto-Question Sample Preview
  const [autoSamples, setAutoSamples] = useState<GeneratedItem[]>([]);

  // Manual Flashcard Form
  const [fcFront, setFcFront] = useState("");
  const [fcBack, setFcBack] = useState("");

  function handleCreateQuestion(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (data.isPreviewMode) {
      setNotice("Manual question staged in preview.");
      setQPrompt("");
      return;
    }

    startTransition(async () => {
      let payload: Record<string, unknown> = {
        moduleId: data.moduleId,
        sectionId: qSectionId || null,
        prompt: qPrompt.trim(),
        explanation: qExplanation.trim() || null,
        type: qType,
      };

      if (qType === "multiple_choice") {
        const choices = [
          { id: "a", text: choiceA.trim() },
          { id: "b", text: choiceB.trim() },
          ...(choiceC.trim() ? [{ id: "c", text: choiceC.trim() }] : []),
          ...(choiceD.trim() ? [{ id: "d", text: choiceD.trim() }] : []),
        ];
        payload = { ...payload, choices, correctChoiceId };
      } else if (qType === "identification") {
        payload = {
          ...payload,
          answer: identAnswer.trim(),
          acceptedAnswers: [],
        };
      } else {
        payload = { ...payload, isTrue: tfAnswer };
      }

      const res = await createQuestion(payload);
      if (!res.ok) {
        setError(res.message);
        return;
      }
      setQPrompt("");
      setQExplanation("");
      setChoiceA("");
      setChoiceB("");
      setChoiceC("");
      setChoiceD("");
      setIdentAnswer("");
      setNotice("Question added.");
      router.refresh();
    });
  }

  function handlePreviewAuto() {
    setError(null);
    if (data.isPreviewMode) {
      setNotice(
        `${data.autoTermCount * 3} automatic questions are generated from your ${data.autoTermCount} enabled bold terms.`,
      );
      return;
    }
    startTransition(async () => {
      const res = await previewAutoQuestions({
        moduleId: data.moduleId,
        count: 5,
      });
      if (!res.ok) {
        setError(res.message);
        return;
      }
      setAutoSamples(res.data.items);
    });
  }

  function handleCreateFlashcard(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (data.isPreviewMode) {
      setNotice("Manual flashcard staged in preview.");
      setFcFront("");
      setFcBack("");
      return;
    }

    startTransition(async () => {
      const res = await createFlashcard({
        moduleId: data.moduleId,
        front: fcFront.trim(),
        back: fcBack.trim(),
      });
      if (!res.ok) {
        setError(res.message);
        return;
      }
      setFcFront("");
      setFcBack("");
      setNotice("Flashcard added.");
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      {/* MODULE EDITOR TOP BAR */}
      <section data-pq-page-header className="rounded-3xl border border-[#3F7A2E]/50 bg-[#0F2E12] p-5 text-white shadow-card sm:p-7">
        <h1 className="text-2xl font-bold leading-tight text-white sm:text-3xl">
          {data.moduleTitle}
        </h1>
        <p className="mt-1 text-xs text-[#CFE1B9] sm:text-sm">
          {data.autoTermCount} enabled key terms automatically generate quiz
          questions &amp; flashcards. Add custom items below anytime.
        </p>

        <ModuleWorkspaceTabs moduleId={data.moduleId} active="questions" />
      </section>

      {/* SUB-SWITCHER: MANUAL QUESTIONS vs MANUAL FLASHCARDS */}
      <div className="inline-flex items-center rounded-2xl border border-[#ddead1] bg-white p-1 shadow-2xs">
        <button
          type="button"
          onClick={() => setSubTab("questions")}
          className={`inline-flex min-h-9 items-center gap-2 rounded-xl px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
            subTab === "questions"
              ? "bg-[#245A1F] text-white"
              : "text-[#0F2E12] hover:bg-[#F4F7F1]"
          }`}
        >
          <Layers className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          <span>Questions ({data.manualQuestions.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab("flashcards")}
          className={`inline-flex min-h-9 items-center gap-2 rounded-xl px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
            subTab === "flashcards"
              ? "bg-[#245A1F] text-white"
              : "text-[#0F2E12] hover:bg-[#F4F7F1]"
          }`}
        >
          <LayoutGrid className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          <span>Flashcards ({data.manualFlashcards.length})</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
        >
          <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {pending && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-2xl border border-[#ddead1] bg-[#F8FAF6] px-4 py-3 text-xs font-semibold text-[#245A1F]"
        >
          <Loader2 className="h-4 w-4 shrink-0 animate-spin" strokeWidth={2} aria-hidden="true" />
          <span>Saving assessment changes…</span>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-2xl border border-[#95bb72] bg-[#EEF3E9] px-4 py-3 text-xs font-semibold text-[#0F2E12]"
        >
          <Check className="h-4 w-4 shrink-0 text-[#245A1F]" strokeWidth={2.2} aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {subTab === "questions" ? (
        <div className="space-y-5">
          {/* AUTO-GENERATED PREVIEW SAMPLER */}
          <section className="rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#0F2E12]">
                  Auto-Generated Question Pool
                </h2>
                <p className="mt-0.5 text-xs text-[#606F49]">
                  {data.autoTermCount} bold terms enabled across sections.
                </p>
              </div>
              <button
                type="button"
                disabled={pending}
                onClick={handlePreviewAuto}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#c7ddb5] bg-[#EEF3E9] px-3.5 py-1.5 text-xs font-semibold text-[#0F2E12] hover:bg-[#E2F0DA] cursor-pointer"
              >
                <Sparkles
                  className="h-3.5 w-3.5 text-[#245A1F]"
                  strokeWidth={2}
                  aria-hidden="true"
                />
                <span>Sample 5 Auto Questions</span>
              </button>
            </div>

            {autoSamples.length > 0 && (
              <ul className="mt-4 divide-y divide-[#EEF3E9] rounded-2xl border border-[#ddead1] bg-[#FAFDF8] px-4 py-2">
                {autoSamples.map((s, idx) => (
                  <li key={idx} className="py-3 text-xs sm:text-sm">
                    <span className="font-bold uppercase text-[#245A1F]">
                      {s.type.replace("_", " ")}:
                    </span>{" "}
                    <span className="font-medium text-[#0F2E12]">
                      {s.prompt}
                    </span>
                    <p className="mt-0.5 text-xs text-[#606F49]">
                      Answer: <strong>{s.correct_answer}</strong>
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* ADD MANUAL QUESTION */}
          <section className="rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-7">
            <h2 className="text-lg font-bold text-[#0F2E12]">
              Add Custom Question
            </h2>
            <form onSubmit={handleCreateQuestion} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#4b6043]">
                    Question Type
                  </label>
                  <div className="mt-1.5">
                    <AnimatedSelect
                      size="sm"
                      ariaLabel="Question type"
                      value={qType}
                      onChange={(val) => setQType(val as QuestionType)}
                      options={[
                        { value: "multiple_choice", label: "Multiple Choice" },
                        { value: "identification", label: "Identification" },
                        { value: "true_false", label: "True or False" },
                      ]}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4b6043]">
                    Linked Section (Optional)
                  </label>
                  <div className="mt-1.5">
                    <AnimatedSelect
                      size="sm"
                      ariaLabel="Linked section"
                      value={qSectionId}
                      onChange={setQSectionId}
                      options={[
                        { value: "", label: "General Module" },
                        ...data.sections.map((s, idx) => ({
                          value: s.id,
                          label: s.title ?? `Section ${idx + 1}`,
                        })),
                      ]}
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4b6043]">
                  Question Prompt *
                </label>
                <textarea
                  rows={2}
                  required
                  value={qPrompt}
                  onChange={(e) => setQPrompt(e.target.value)}
                  placeholder="Write your question..."
                  className="mt-1.5 w-full rounded-xl border border-[#c7ddb5] bg-white p-3 text-sm text-[#0F2E12]"
                />
              </div>

              {qType === "multiple_choice" && (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {[
                    { id: "a" as const, val: choiceA, set: setChoiceA },
                    { id: "b" as const, val: choiceB, set: setChoiceB },
                    { id: "c" as const, val: choiceC, set: setChoiceC },
                    { id: "d" as const, val: choiceD, set: setChoiceD },
                  ].map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center gap-2 rounded-xl border border-[#ddead1] bg-[#FAFDF8] px-3 py-2"
                    >
                      <input
                        type="radio"
                        name="correct-choice"
                        checked={correctChoiceId === c.id}
                        onChange={() => setCorrectChoiceId(c.id)}
                        className="accent-[#245A1F] cursor-pointer"
                      />
                      <span className="text-xs font-bold uppercase text-[#0F2E12]">
                        {c.id}.
                      </span>
                      <input
                        type="text"
                        required={c.id === "a" || c.id === "b"}
                        placeholder={`Option ${c.id.toUpperCase()}`}
                        value={c.val}
                        onChange={(e) => c.set(e.target.value)}
                        className="min-h-8 flex-1 bg-transparent text-xs text-[#0F2E12] focus:outline-none sm:text-sm"
                      />
                    </div>
                  ))}
                </div>
              )}

              {qType === "identification" && (
                <div>
                  <label className="block text-xs font-semibold text-[#4b6043]">
                    Correct Answer *
                  </label>
                  <input
                    type="text"
                    required
                    value={identAnswer}
                    onChange={(e) => setIdentAnswer(e.target.value)}
                    className="mt-1.5 min-h-10 w-full rounded-xl border border-[#c7ddb5] bg-white px-3.5 text-sm text-[#0F2E12]"
                  />
                </div>
              )}

              {qType === "true_false" && (
                <div className="flex items-center gap-4">
                  <label className="inline-flex items-center gap-2 text-sm font-medium text-[#0F2E12] cursor-pointer">
                    <input
                      type="radio"
                      checked={tfAnswer === true}
                      onChange={() => setTfAnswer(true)}
                      className="accent-[#245A1F] cursor-pointer"
                    />
                    <span>True</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-sm font-medium text-[#0F2E12] cursor-pointer">
                    <input
                      type="radio"
                      checked={tfAnswer === false}
                      onChange={() => setTfAnswer(false)}
                      className="accent-[#245A1F] cursor-pointer"
                    />
                    <span>False</span>
                  </label>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#4b6043]">
                  Explanation (Shown After Practice Answer)
                </label>
                <input
                  type="text"
                  value={qExplanation}
                  onChange={(e) => setQExplanation(e.target.value)}
                  placeholder="Optional rationale..."
                  className="mt-1.5 min-h-10 w-full rounded-xl border border-[#c7ddb5] bg-white px-3.5 text-sm text-[#0F2E12]"
                />
              </div>

              <button
                type="submit"
                disabled={pending}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#245A1F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3F7A2E] sm:text-sm cursor-pointer"
              >
                {pending ? (
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Plus className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                )}
                <span>Add Question</span>
              </button>
            </form>

            {data.manualQuestions.length > 0 && (
              <ul className="mt-6 divide-y divide-[#EEF3E9] border-t border-[#EEF3E9] pt-4">
                {data.manualQuestions.map((q) => (
                  <li
                    key={q.id}
                    className="flex items-start justify-between gap-3 py-3.5"
                  >
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold uppercase text-[#245A1F]">
                        {q.type.replace("_", " ")}
                        {q.is_hidden ? " · Hidden" : ""}
                      </span>
                      <p className="mt-0.5 text-sm font-semibold text-[#0F2E12]">
                        {q.prompt}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={q.is_hidden ? "Unhide" : "Hide"}
                        onClick={() =>
                          startTransition(async () => {
                            await setQuestionHidden({
                              id: q.id,
                              hidden: !q.is_hidden,
                            });
                            router.refresh();
                          })
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#ddead1] text-[#4b6043] hover:bg-[#EEF3E9] cursor-pointer"
                      >
                        {q.is_hidden ? (
                          <EyeOff className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={pending || deletingQuestionId !== null || deletingFlashcardId !== null}
                        aria-busy={deletingQuestionId === q.id}
                        aria-label="Delete question"
                        onClick={() =>
                          startTransition(async () => {
                            const ok = await dialog.confirm({
                              title: "Delete Question?",
                              message: "This custom question will be permanently deleted. This can't be undone.",
                              confirmLabel: "Delete Question",
                              tone: "danger",
                            });
                            if (!ok) return;
                            setDeletingQuestionId(q.id);
                            setAwaitingQuestionRefresh(false);
                            let waitingForRefresh = false;
                            try {
                              const result = await deleteQuestion(q.id);
                              if (!result.ok) {
                                setError(result.message);
                                return;
                              }
                              waitingForRefresh = true;
                              setAwaitingQuestionRefresh(true);
                              router.refresh();
                            } finally {
                              if (!waitingForRefresh) setDeletingQuestionId(null);
                            }
                          })
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E8F1E3] text-[#245A1F] hover:bg-red-100 hover:text-red-700 cursor-pointer"
                      >
                        {deletingQuestionId === q.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
                        ) : (
                          <Trash2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : (
        /* MANUAL FLASHCARDS PANEL */
        <section className="rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-7">
          <h2 className="text-lg font-bold text-[#0F2E12]">
            Add Custom Flashcard
          </h2>
          <form onSubmit={handleCreateFlashcard} className="mt-4 space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#4b6043]">
                Front of Card *
              </label>
              <input
                type="text"
                required
                maxLength={500}
                value={fcFront}
                onChange={(e) => setFcFront(e.target.value)}
                placeholder="Concept or question..."
                className="mt-1.5 min-h-10 w-full rounded-xl border border-[#c7ddb5] bg-white px-3.5 text-sm text-[#0F2E12]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4b6043]">
                Back of Card *
              </label>
              <textarea
                rows={3}
                required
                maxLength={1000}
                value={fcBack}
                onChange={(e) => setFcBack(e.target.value)}
                placeholder="Definition or explanation..."
                className="mt-1.5 w-full rounded-xl border border-[#c7ddb5] bg-white p-3 text-sm text-[#0F2E12]"
              />
            </div>

            <button
              type="submit"
              disabled={pending}
              aria-busy={pending}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#245A1F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3F7A2E] sm:text-sm cursor-pointer"
            >
              {pending ? (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
              ) : (
                <Plus className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
              )}
              <span>Add Flashcard</span>
            </button>
          </form>

          {data.manualFlashcards.length > 0 && (
            <ul className="mt-6 divide-y divide-[#EEF3E9] border-t border-[#EEF3E9] pt-4">
              {data.manualFlashcards.map((fc) => (
                <li
                  key={fc.id}
                  className="flex items-start justify-between gap-3 py-3.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0F2E12]">
                      {fc.front}
                    </p>
                    <p className="mt-0.5 text-xs text-[#606F49]">{fc.back}</p>
                  </div>
                  <button
                    type="button"
                    disabled={pending || deletingQuestionId !== null || deletingFlashcardId !== null}
                    aria-busy={deletingFlashcardId === fc.id}
                    aria-label="Delete flashcard"
                    onClick={() =>
                      startTransition(async () => {
                        const ok = await dialog.confirm({
                          title: "Delete Flashcard?",
                          message: `"${fc.front}" will be permanently deleted. This can't be undone.`,
                          confirmLabel: "Delete Flashcard",
                          tone: "danger",
                        });
                        if (!ok) return;
                        setDeletingFlashcardId(fc.id);
                        setAwaitingFlashcardRefresh(false);
                        let waitingForRefresh = false;
                        try {
                          const result = await deleteFlashcard(fc.id);
                          if (!result.ok) {
                            setError(result.message);
                            return;
                          }
                          waitingForRefresh = true;
                          setAwaitingFlashcardRefresh(true);
                          router.refresh();
                        } finally {
                          if (!waitingForRefresh) setDeletingFlashcardId(null);
                        }
                      })
                    }
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#E8F1E3] text-[#245A1F] hover:bg-red-100 hover:text-red-700 cursor-pointer"
                  >
                    {deletingFlashcardId === fc.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <Trash2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

export function ModuleReportClient({
  moduleId,
  moduleTitle,
  missedTerms,
}: {
  moduleId: string;
  moduleTitle: string;
  missedTerms: {
    key_term_id: string;
    term: string;
    answers: number;
    misses: number;
    miss_rate: number;
  }[];
}) {
  return (
    <div className="space-y-5">
      <section data-pq-page-header className="rounded-3xl border border-[#3F7A2E]/50 bg-[#0F2E12] p-5 text-white shadow-card sm:p-7">
        <h1 className="text-2xl font-bold leading-tight text-white sm:text-3xl">
          {moduleTitle}
        </h1>
        <p className="mt-1 text-xs text-[#CFE1B9] sm:text-sm">
          90-day student miss-rate analytics for key terms in this module.
        </p>

        <ModuleWorkspaceTabs moduleId={moduleId} active="report" />
      </section>

      <section className="rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-7">
        <div className="flex items-center gap-2.5">
          <BarChart3
            className="h-5 w-5 text-[#245A1F]"
            strokeWidth={2}
            aria-hidden="true"
          />
          <h2 className="text-lg font-bold text-[#0F2E12]">
            Most Missed Terms (Last 90 Days)
          </h2>
        </div>

        {missedTerms.length === 0 ? (
          <p className="py-10 text-center text-xs text-[#606F49] sm:text-sm">
            Not enough student quiz responses recorded yet for this module.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-[#EEF3E9]">
            {missedTerms.map((row) => (
              <li
                key={row.key_term_id}
                className="flex flex-wrap items-center justify-between gap-3 py-3.5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#0F2E12]">{row.term}</p>
                  <p className="text-xs text-[#606F49]">
                    {row.misses} missed out of {row.answers} attempts
                  </p>
                </div>
                <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">
                  {Math.round(Number(row.miss_rate))}% miss rate
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

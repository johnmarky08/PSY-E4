"use client";

import React, { useEffect, useRef, useState, useTransition } from "react";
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
import {
  ModuleDeleteProgress,
  waitForModuleDeleteCompletion,
} from "@/components/admin/ModuleDeleteProgress";

export function ModuleAssessmentClient({
  data,
  workspaceId = data.moduleId,
  initialSection = "questions",
}: {
  data: AdminQuestionsPayload;
  workspaceId?: string;
  initialSection?: "questions" | "flashcards";
}) {
  const router = useRouter();
  const [subTab, setSubTab] = useState<"questions" | "flashcards">(
    initialSection,
  );
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [awaitingQuestionRender, setAwaitingQuestionRender] = useState<string | null>(null);
  const [awaitingFlashcardRender, setAwaitingFlashcardRender] = useState<string | null>(null);
  const [addedQuestionId, setAddedQuestionId] = useState<string | null>(null);
  const [addedFlashcardId, setAddedFlashcardId] = useState<string | null>(null);
  const questionSuccessTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flashcardSuccessTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([]);
  const [selectedFlashcardIds, setSelectedFlashcardIds] = useState<string[]>([]);
  const [deletingQuestionIds, setDeletingQuestionIds] = useState<string[]>([]);
  const [deletingFlashcardIds, setDeletingFlashcardIds] = useState<string[]>([]);
  const [deletingQuestionSource, setDeletingQuestionSource] = useState<"single" | "bulk" | null>(null);
  const [deletingFlashcardSource, setDeletingFlashcardSource] = useState<"single" | "bulk" | null>(null);
  const [awaitingQuestionRefresh, setAwaitingQuestionRefresh] = useState<{
    deletedIds: string[];
    failedIds: string[];
    source: "single" | "bulk";
    result: { kind: "error" | "notice"; message: string };
  } | null>(null);
  const [awaitingFlashcardRefresh, setAwaitingFlashcardRefresh] = useState<{
    deletedIds: string[];
    failedIds: string[];
    source: "single" | "bulk";
    result: { kind: "error" | "notice"; message: string };
  } | null>(null);
  const selectedQuestionCount = data.manualQuestions.filter((question) =>
    selectedQuestionIds.includes(question.id),
  ).length;
  const selectedFlashcardCount = data.manualFlashcards.filter((flashcard) =>
    selectedFlashcardIds.includes(flashcard.id),
  ).length;
  const isAddingQuestion = pending || awaitingQuestionRender !== null;
  const isAddingFlashcard = pending || awaitingFlashcardRender !== null;

  useEffect(() => {
    if (
      !awaitingQuestionRender ||
      !data.manualQuestions.some((question) => question.id === awaitingQuestionRender)
    ) return;

    const renderedId = awaitingQuestionRender;
    const frame = window.requestAnimationFrame(() => {
      setAwaitingQuestionRender(null);
      setAddedQuestionId(renderedId);
      questionSuccessTimerRef.current = setTimeout(() => {
        setAddedQuestionId((current) => current === renderedId ? null : current);
        questionSuccessTimerRef.current = null;
      }, 1400);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [awaitingQuestionRender, data.manualQuestions]);

  useEffect(() => {
    if (
      !awaitingFlashcardRender ||
      !data.manualFlashcards.some((flashcard) => flashcard.id === awaitingFlashcardRender)
    ) return;

    const renderedId = awaitingFlashcardRender;
    const frame = window.requestAnimationFrame(() => {
      setAwaitingFlashcardRender(null);
      setAddedFlashcardId(renderedId);
      flashcardSuccessTimerRef.current = setTimeout(() => {
        setAddedFlashcardId((current) => current === renderedId ? null : current);
        flashcardSuccessTimerRef.current = null;
      }, 1400);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [awaitingFlashcardRender, data.manualFlashcards]);

  useEffect(() => () => {
    if (questionSuccessTimerRef.current) clearTimeout(questionSuccessTimerRef.current);
    if (flashcardSuccessTimerRef.current) clearTimeout(flashcardSuccessTimerRef.current);
  }, []);

  useEffect(() => {
    if (!awaitingQuestionRefresh) return;
    if (awaitingQuestionRefresh.deletedIds.some((id) =>
      data.manualQuestions.some((question) => question.id === id),
    )) return;

    let secondFrame: number | null = null;
    const firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => {
        setDeletingQuestionIds([]);
        setDeletingQuestionSource(null);
        if (awaitingQuestionRefresh.source === "bulk") {
          setSelectedQuestionIds(awaitingQuestionRefresh.failedIds);
        }
        if (awaitingQuestionRefresh.result.kind === "error") {
          setError(awaitingQuestionRefresh.result.message);
        } else {
          setNotice(awaitingQuestionRefresh.result.message);
        }
        setAwaitingQuestionRefresh(null);
      });
    });
    return () => {
      window.cancelAnimationFrame(firstFrame);
      if (secondFrame !== null) window.cancelAnimationFrame(secondFrame);
    };
  }, [awaitingQuestionRefresh, data.manualQuestions]);

  useEffect(() => {
    if (!awaitingFlashcardRefresh) return;
    if (awaitingFlashcardRefresh.deletedIds.some((id) =>
      data.manualFlashcards.some((flashcard) => flashcard.id === id),
    )) return;

    let secondFrame: number | null = null;
    const firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => {
        setDeletingFlashcardIds([]);
        setDeletingFlashcardSource(null);
        if (awaitingFlashcardRefresh.source === "bulk") {
          setSelectedFlashcardIds(awaitingFlashcardRefresh.failedIds);
        }
        if (awaitingFlashcardRefresh.result.kind === "error") {
          setError(awaitingFlashcardRefresh.result.message);
        } else {
          setNotice(awaitingFlashcardRefresh.result.message);
        }
        setAwaitingFlashcardRefresh(null);
      });
    });
    return () => {
      window.cancelAnimationFrame(firstFrame);
      if (secondFrame !== null) window.cancelAnimationFrame(secondFrame);
    };
  }, [awaitingFlashcardRefresh, data.manualFlashcards]);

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
    setAddedQuestionId(null);
    if (questionSuccessTimerRef.current) clearTimeout(questionSuccessTimerRef.current);

    if (data.isPreviewMode) {
      setNotice("Manual question staged in preview.");
      setAddedQuestionId("preview");
      questionSuccessTimerRef.current = setTimeout(() => {
        setAddedQuestionId((current) => current === "preview" ? null : current);
        questionSuccessTimerRef.current = null;
      }, 1400);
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
      setAwaitingQuestionRender(res.data.id);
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
    setAddedFlashcardId(null);
    if (flashcardSuccessTimerRef.current) clearTimeout(flashcardSuccessTimerRef.current);

    if (data.isPreviewMode) {
      setNotice("Manual flashcard staged in preview.");
      setAddedFlashcardId("preview");
      flashcardSuccessTimerRef.current = setTimeout(() => {
        setAddedFlashcardId((current) => current === "preview" ? null : current);
        flashcardSuccessTimerRef.current = null;
      }, 1400);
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
      setAwaitingFlashcardRender(res.data.id);
      router.refresh();
    });
  }

  function handleDeleteQuestions(questionIds: string[], source: "single" | "bulk" = "single") {
    const targets = data.manualQuestions.filter((question) => questionIds.includes(question.id));
    if (targets.length === 0) return;

    startTransition(async () => {
      const names = targets.slice(0, 3).map((question) => `“${question.prompt}”`).join(", ");
      const more = targets.length > 3 ? ` and ${targets.length - 3} more` : "";
      const ok = await dialog.confirm({
        title: targets.length === 1 ? "Delete Question?" : `Delete ${targets.length} Questions?`,
        message: targets.length === 1
          ? "This custom question will be permanently deleted. This can't be undone."
          : `${names}${more} will be permanently deleted. This can't be undone.`,
        confirmLabel: targets.length === 1 ? "Delete Question" : `Delete ${targets.length} Questions`,
        tone: "danger",
      });
      if (!ok) return;

      const targetIds = targets.map((question) => question.id);
      const deletedIds: string[] = [];
      const failures: { id: string; message: string }[] = [];
      setError(null);
      setNotice(null);
      setDeletingQuestionIds(targetIds);
      setDeletingQuestionSource(source);
      setAwaitingQuestionRefresh(null);

      for (const question of targets) {
        try {
          const result = await deleteQuestion(question.id);
          if (result.ok) deletedIds.push(question.id);
          else failures.push({ id: question.id, message: result.message });
        } catch (deleteError) {
          failures.push({
            id: question.id,
            message: deleteError instanceof Error ? deleteError.message : "The delete request failed.",
          });
        }
      }

      if (source === "bulk") {
        setSelectedQuestionIds(failures.length > 0 ? targetIds : []);
      }
      const result = failures.length > 0
        ? {
          kind: "error" as const,
          message: `${deletedIds.length > 0 ? `${deletedIds.length} deleted. ` : ""}Could not delete ${failures.length} question${failures.length === 1 ? "" : "s"}. ${failures[0].message}`,
        }
        : {
          kind: "notice" as const,
          message: `${deletedIds.length} question${deletedIds.length === 1 ? "" : "s"} deleted.`,
        };

      if (deletedIds.length > 0) {
        if (source === "bulk") setSelectedQuestionIds(targetIds);
        setDeletingQuestionIds(deletedIds);
        setAwaitingQuestionRefresh({
          deletedIds,
          failedIds: failures.map((failure) => failure.id),
          source,
          result,
        });
        await waitForModuleDeleteCompletion();
        router.refresh();
      } else {
        if (result.kind === "error") setError(result.message);
        else setNotice(result.message);
        setDeletingQuestionIds([]);
        setDeletingQuestionSource(null);
        if (source === "bulk") {
          setSelectedQuestionIds(failures.map((failure) => failure.id));
        }
      }
    });
  }

  function handleDeleteFlashcards(flashcardIds: string[], source: "single" | "bulk" = "single") {
    const targets = data.manualFlashcards.filter((flashcard) => flashcardIds.includes(flashcard.id));
    if (targets.length === 0) return;

    startTransition(async () => {
      const names = targets.slice(0, 3).map((flashcard) => `“${flashcard.front}”`).join(", ");
      const more = targets.length > 3 ? ` and ${targets.length - 3} more` : "";
      const ok = await dialog.confirm({
        title: targets.length === 1 ? "Delete Flashcard?" : `Delete ${targets.length} Flashcards?`,
        message: targets.length === 1
          ? `"${targets[0].front}" will be permanently deleted. This can't be undone.`
          : `${names}${more} will be permanently deleted. This can't be undone.`,
        confirmLabel: targets.length === 1 ? "Delete Flashcard" : `Delete ${targets.length} Flashcards`,
        tone: "danger",
      });
      if (!ok) return;

      const targetIds = targets.map((flashcard) => flashcard.id);
      const deletedIds: string[] = [];
      const failures: { id: string; message: string }[] = [];
      setError(null);
      setNotice(null);
      setDeletingFlashcardIds(targetIds);
      setDeletingFlashcardSource(source);
      setAwaitingFlashcardRefresh(null);

      for (const flashcard of targets) {
        try {
          const result = await deleteFlashcard(flashcard.id);
          if (result.ok) deletedIds.push(flashcard.id);
          else failures.push({ id: flashcard.id, message: result.message });
        } catch (deleteError) {
          failures.push({
            id: flashcard.id,
            message: deleteError instanceof Error ? deleteError.message : "The delete request failed.",
          });
        }
      }

      if (source === "bulk") {
        setSelectedFlashcardIds(failures.length > 0 ? targetIds : []);
      }
      const result = failures.length > 0
        ? {
          kind: "error" as const,
          message: `${deletedIds.length > 0 ? `${deletedIds.length} deleted. ` : ""}Could not delete ${failures.length} flashcard${failures.length === 1 ? "" : "s"}. ${failures[0].message}`,
        }
        : {
          kind: "notice" as const,
          message: `${deletedIds.length} flashcard${deletedIds.length === 1 ? "" : "s"} deleted.`,
        };

      if (deletedIds.length > 0) {
        if (source === "bulk") setSelectedFlashcardIds(targetIds);
        setDeletingFlashcardIds(deletedIds);
        setAwaitingFlashcardRefresh({
          deletedIds,
          failedIds: failures.map((failure) => failure.id),
          source,
          result,
        });
        await waitForModuleDeleteCompletion();
        router.refresh();
      } else {
        if (result.kind === "error") setError(result.message);
        else setNotice(result.message);
        setDeletingFlashcardIds([]);
        setDeletingFlashcardSource(null);
        if (source === "bulk") {
          setSelectedFlashcardIds(failures.map((failure) => failure.id));
        }
      }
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

        <ModuleWorkspaceTabs moduleId={workspaceId} active="questions" />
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

      {(pending || awaitingQuestionRefresh !== null || awaitingFlashcardRefresh !== null) && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-2xl border border-[#ddead1] bg-[#F8FAF6] px-4 py-3 text-xs font-semibold text-[#245A1F]"
        >
          <Loader2 className="h-4 w-4 shrink-0 animate-spin" strokeWidth={2} aria-hidden="true" />
          <span>Updating assessment…</span>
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
                disabled={isAddingQuestion}
                aria-busy={isAddingQuestion}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#245A1F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3F7A2E] sm:text-sm cursor-pointer"
              >
                {isAddingQuestion ? (
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
                ) : addedQuestionId ? (
                  <Check className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                ) : (
                  <Plus className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                )}
                <span>
                  {isAddingQuestion ? "Adding…" : addedQuestionId ? "Added" : "Add Question"}
                </span>
              </button>
            </form>

            {data.manualQuestions.length > 0 && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex min-h-8 items-center gap-2 text-xs font-semibold text-[#4b6043]">
                  <input
                    type="checkbox"
                    checked={selectedQuestionCount === data.manualQuestions.length}
                    disabled={pending || deletingQuestionIds.length > 0 || deletingFlashcardIds.length > 0}
                    onChange={() => setSelectedQuestionIds(
                      selectedQuestionCount === data.manualQuestions.length
                        ? []
                        : data.manualQuestions.map((question) => question.id),
                    )}
                    aria-label="Select all manual questions"
                    className="h-4 w-4 rounded accent-[#245A1F]"
                  />
                  Select all ({selectedQuestionCount})
                </label>
                {selectedQuestionCount > 0 && (
                  <button
                    type="button"
                    disabled={pending || deletingQuestionIds.length > 0 || deletingFlashcardIds.length > 0}
                    aria-busy={deletingQuestionSource === "bulk"}
                    onClick={() => handleDeleteQuestions(
                      data.manualQuestions
                        .filter((question) => selectedQuestionIds.includes(question.id))
                        .map((question) => question.id),
                      "bulk",
                    )}
                    className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-red-700 px-3 text-[11px] font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                  >
                    {deletingQuestionSource === "bulk" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    Delete selected ({selectedQuestionCount})
                  </button>
                )}
              </div>
            )}

            {data.manualQuestions.length > 0 && (
              <ul className="mt-6 divide-y divide-[#EEF3E9] border-t border-[#EEF3E9] pt-4">
                {data.manualQuestions.map((q) => {
                  const isDeleting = deletingQuestionIds.includes(q.id);
                  return (
                  <li
                    key={q.id}
                    aria-busy={isDeleting}
                    className={`flex items-start justify-between gap-3 py-3.5 ${isDeleting ? "pq-module-delete-pending" : ""}`}
                  >
                    <input
                      type="checkbox"
                      checked={selectedQuestionIds.includes(q.id)}
                      disabled={pending || deletingQuestionIds.length > 0 || deletingFlashcardIds.length > 0}
                      onChange={() => setSelectedQuestionIds((current) =>
                        current.includes(q.id)
                          ? current.filter((id) => id !== q.id)
                          : [...current, q.id],
                      )}
                      aria-label={`Select question for deletion: ${q.prompt}`}
                      className="mt-1 h-4 w-4 shrink-0 rounded accent-[#245A1F]"
                    />
                    <div className="min-w-0 flex-1">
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
                        disabled={pending || deletingQuestionIds.length > 0 || deletingFlashcardIds.length > 0}
                        aria-busy={isDeleting}
                        aria-label="Delete question"
                        onClick={() => handleDeleteQuestions([q.id])}
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E8F1E3] text-[#245A1F] hover:bg-red-100 hover:text-red-700 cursor-pointer"
                      >
                        {isDeleting ? (
                          <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
                        ) : (
                          <Trash2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    {isDeleting && (
                      <ModuleDeleteProgress
                        label="Deleting question…"
                        complete={Boolean(awaitingQuestionRefresh?.deletedIds.includes(q.id))}
                      />
                    )}
                  </li>
                  );
                })}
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
              disabled={isAddingFlashcard}
              aria-busy={isAddingFlashcard}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#245A1F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3F7A2E] sm:text-sm cursor-pointer"
            >
              {isAddingFlashcard ? (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
              ) : addedFlashcardId ? (
                <Check className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
              ) : (
                <Plus className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
              )}
              <span>
                {isAddingFlashcard ? "Adding…" : addedFlashcardId ? "Added" : "Add Flashcard"}
              </span>
            </button>
          </form>

          {data.manualFlashcards.length > 0 && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex min-h-8 items-center gap-2 text-xs font-semibold text-[#4b6043]">
                <input
                  type="checkbox"
                  checked={selectedFlashcardCount === data.manualFlashcards.length}
                  disabled={pending || deletingQuestionIds.length > 0 || deletingFlashcardIds.length > 0}
                  onChange={() => setSelectedFlashcardIds(
                    selectedFlashcardCount === data.manualFlashcards.length
                      ? []
                      : data.manualFlashcards.map((flashcard) => flashcard.id),
                  )}
                  aria-label="Select all manual flashcards"
                  className="h-4 w-4 rounded accent-[#245A1F]"
                />
                Select all ({selectedFlashcardCount})
              </label>
              {selectedFlashcardCount > 0 && (
                <button
                  type="button"
                  disabled={pending || deletingQuestionIds.length > 0 || deletingFlashcardIds.length > 0}
                  aria-busy={deletingFlashcardSource === "bulk"}
                  onClick={() => handleDeleteFlashcards(
                    data.manualFlashcards
                      .filter((flashcard) => selectedFlashcardIds.includes(flashcard.id))
                      .map((flashcard) => flashcard.id),
                    "bulk",
                  )}
                  className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-red-700 px-3 text-[11px] font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                >
                  {deletingFlashcardSource === "bulk" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Delete selected ({selectedFlashcardCount})
                </button>
              )}
            </div>
          )}

          {data.manualFlashcards.length > 0 && (
            <ul className="mt-6 divide-y divide-[#EEF3E9] border-t border-[#EEF3E9] pt-4">
              {data.manualFlashcards.map((fc) => {
                const isDeleting = deletingFlashcardIds.includes(fc.id);
                return (
                <li
                  key={fc.id}
                  aria-busy={isDeleting}
                  className={`flex items-start justify-between gap-3 py-3.5 ${isDeleting ? "pq-module-delete-pending" : ""}`}
                >
                  <input
                    type="checkbox"
                    checked={selectedFlashcardIds.includes(fc.id)}
                    disabled={pending || deletingQuestionIds.length > 0 || deletingFlashcardIds.length > 0}
                    onChange={() => setSelectedFlashcardIds((current) =>
                      current.includes(fc.id)
                        ? current.filter((id) => id !== fc.id)
                        : [...current, fc.id],
                    )}
                    aria-label={`Select flashcard for deletion: ${fc.front}`}
                    className="mt-1 h-4 w-4 shrink-0 rounded accent-[#245A1F]"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[#0F2E12]">
                      {fc.front}
                    </p>
                    <p className="mt-0.5 text-xs text-[#606F49]">{fc.back}</p>
                  </div>
                  <button
                    type="button"
                    disabled={pending || deletingQuestionIds.length > 0 || deletingFlashcardIds.length > 0}
                    aria-busy={isDeleting}
                    aria-label="Delete flashcard"
                    onClick={() => handleDeleteFlashcards([fc.id])}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#E8F1E3] text-[#245A1F] hover:bg-red-100 hover:text-red-700 cursor-pointer"
                  >
                    {isDeleting ? (
                      <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <Trash2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    )}
                  </button>
                    {isDeleting && (
                      <ModuleDeleteProgress
                        label="Deleting flashcard…"
                        complete={Boolean(awaitingFlashcardRefresh?.deletedIds.includes(fc.id))}
                      />
                    )}
                </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

export function ModuleReportClient({
  moduleId,
  workspaceId = moduleId,
  moduleTitle,
  missedTerms,
}: {
  moduleId: string;
  workspaceId?: string;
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

        <ModuleWorkspaceTabs moduleId={workspaceId} active="report" />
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

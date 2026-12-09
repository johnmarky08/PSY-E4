"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  ClipboardList,
  Clock,
  KeyRound,
  Loader2,
  Plus,
  RotateCcw,
  Settings,
  Shield,
  Tags,
  Trash2,
  Users,
  BookOpen,
  HelpCircle,
  Layers,
  Palette,
  ShieldAlert,
  Tag,
  Timer,
  UserRound,
} from "lucide-react";
import {
  createChallenge,
  deleteChallenge,
  setChallengeActive,
  updateChallengeTimer,
} from "@/actions/challenges";
import {
  deleteLabel,
  upsertCategory,
  upsertSubject,
  upsertTag,
} from "@/actions/labels";
import { AnimatedSelect } from "@/components/ui/AnimatedSelect";
import {
  purgeExpired,
  purgeModule,
  purgeModules,
  purgeSection,
  purgeSections,
  restoreModule,
  restoreSection,
} from "@/actions/modules";
import { updateSetting } from "@/actions/settings";
import { signOut } from "@/actions/auth";
import {
  createUser,
  deleteUsers,
  sendPasswordReset,
  setActive,
  setRole,
} from "@/actions/users";
import { AdminWorkspaceTabs } from "@/components/admin/AdminWorkspaceTabs";
import { ProgressRing } from "@/components/module/ProgressRing";
import type { AdminUserLearningProgress } from "@/types/admin-progress";
import {
  ModuleDeleteProgress,
  waitForModuleDeleteCompletion,
} from "@/components/admin/ModuleDeleteProgress";
import { invalidateRenderedRoutes } from "@/components/ui/NavigationFeedback";
import {
  markSignedOutForRelogin,
  playSignOutLogoTransition,
} from "@/components/ui/PsyE4Logo";
import { formatChallengeTimer, parseChallengeTimerInput } from "@/lib/quiz/timer";
import {
  getPreviewModuleMutations,
  getPreviewUploadedModules,
  MODULES_MUTATED_EVENT,
  purgePreviewCatalogModule,
  restorePreviewCatalogModule,
} from "@/lib/preview-store";
import type { QuestionType } from "@/types/db";
import { dialog } from "@/components/ui/Dialog";
import type { ActionResult } from "@/lib/result";

type AdminLabelKind = "category" | "subject" | "tag";
type LabelSortMode = "alphabetical" | "newest";
type LabelSortDirection = "ascending" | "descending";
type LabelSortSettings = {
  mode: LabelSortMode;
  direction: LabelSortDirection;
};

function parseLabelNames(value: string) {
  const seen = new Set<string>();
  return value
    .split(";")
    .map((name) => name.trim())
    .filter((name) => {
      if (!name) return false;
      const key = name.toLocaleLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function sortLabelRows<T extends { name: string; created_at?: string | null }>(
  rows: readonly T[],
  settings: LabelSortSettings,
) {
  return [...rows].sort((a, b) => {
    let comparison: number;
    if (settings.mode === "alphabetical") {
      comparison = a.name.localeCompare(b.name, undefined, {
        numeric: true,
        sensitivity: "base",
      });
    } else {
      const aCreatedAt = Date.parse(a.created_at ?? "");
      const bCreatedAt = Date.parse(b.created_at ?? "");
      comparison =
        Number.isFinite(aCreatedAt) && Number.isFinite(bCreatedAt)
          ? aCreatedAt - bCreatedAt
          : 0;
      if (comparison === 0) {
        comparison = a.name.localeCompare(b.name, undefined, {
          numeric: true,
          sensitivity: "base",
        });
      }
    }

    return settings.direction === "ascending" ? comparison : -comparison;
  });
}

function StatusBanner({
  status,
}: {
  status: { kind: "ok" | "error"; text: string } | null;
}) {
  if (!status) return null;
  return (
    <div
      role="status"
      className={`flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs font-semibold sm:text-sm ${
        status.kind === "ok"
          ? "border-[#95bb72] bg-[#EEF3E9] text-[#0F2E12]"
          : "border-red-200 bg-red-50 text-red-800"
      }`}
    >
      {status.kind === "ok" ? (
        <Check
          className="h-4 w-4 shrink-0 text-[#245A1F]"
          strokeWidth={2.2}
          aria-hidden="true"
        />
      ) : (
        <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
      )}
      <span>{status.text}</span>
    </div>
  );
}

function PendingBanner({
  active,
  label,
}: {
  active: boolean;
  label: string;
}) {
  if (!active) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center gap-2 rounded-xl border border-[#ddead1] bg-[#F8FAF6] px-3.5 py-2.5 text-xs font-medium text-[#245A1F]"
    >
      <Loader2 className="h-4 w-4 shrink-0 animate-spin" strokeWidth={2} aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

/* ============================================================================
 * 1. CATEGORIES, SUBJECTS & TAGS (/admin/labels)
 * ========================================================================== */
export function AdminLabelsClient({
  isPreviewMode,
  categories,
  subjects,
  tags,
}: {
  isPreviewMode: boolean;
  categories: {
    id: string;
    name: string;
    slug: string;
    position: number;
    created_at?: string;
  }[];
  subjects: {
    id: string;
    category_id: string;
    name: string;
    slug: string;
    position: number;
    created_at?: string;
  }[];
  tags: { id: string; name: string; slug: string; created_at?: string }[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [deletingLabels, setDeletingLabels] = useState<{
    kind: "category" | "subject" | "tag";
    ids: string[];
    awaitingRefresh: boolean;
    source: "single" | "bulk";
    failedIds: string[];
    resultStatus: { kind: "ok" | "error"; text: string } | null;
  } | null>(null);
  const [status, setStatusMsg] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);

  const [catName, setCatName] = useState("");
  const [subCategoryId, setSubCategoryId] = useState(categories[0]?.id ?? "");
  const [subName, setSubName] = useState("");
  const [tagName, setTagName] = useState("");
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>([]);
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [sortSettings, setSortSettings] = useState<Record<AdminLabelKind, LabelSortSettings>>({
    category: { mode: "alphabetical", direction: "ascending" },
    subject: { mode: "alphabetical", direction: "ascending" },
    tag: { mode: "alphabetical", direction: "ascending" },
  });
  const [labelActivity, setLabelActivity] = useState<{
    kind: AdminLabelKind;
    phase: "loading" | "success";
    expectedIds?: string[];
    successMessage?: string;
    successKind?: "ok" | "error";
  } | null>(null);
  const labelActivityTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const sortedCategories = useMemo(
    () => sortLabelRows(categories, sortSettings.category),
    [categories, sortSettings.category],
  );
  const sortedSubjects = useMemo(
    () => sortLabelRows(subjects, sortSettings.subject),
    [sortSettings.subject, subjects],
  );
  const sortedTags = useMemo(
    () => sortLabelRows(tags, sortSettings.tag),
    [sortSettings.tag, tags],
  );

  const selectedCategoryCount = categories.filter((category) =>
    selectedCategoryIds.includes(category.id),
  ).length;
  const selectedSubjectCount = subjects.filter((subject) =>
    selectedSubjectIds.includes(subject.id),
  ).length;
  const selectedTagCount = tags.filter((tag) =>
    selectedTagIds.includes(tag.id),
  ).length;
  const isAddingCategory =
    labelActivity?.kind === "category" && labelActivity.phase === "loading";
  const categoryAdded =
    labelActivity?.kind === "category" && labelActivity.phase === "success";
  const isAddingSubject =
    labelActivity?.kind === "subject" && labelActivity.phase === "loading";
  const subjectAdded =
    labelActivity?.kind === "subject" && labelActivity.phase === "success";
  const isAddingTag =
    labelActivity?.kind === "tag" && labelActivity.phase === "loading";
  const tagAdded =
    labelActivity?.kind === "tag" && labelActivity.phase === "success";

  useEffect(() => {
    return () => {
      if (labelActivityTimerRef.current) clearTimeout(labelActivityTimerRef.current);
    };
  }, []);

  const showLabelAdded = useCallback((
    kind: AdminLabelKind,
    message: string,
    statusKind: "ok" | "error" = "ok",
  ) => {
    if (labelActivityTimerRef.current) clearTimeout(labelActivityTimerRef.current);
    setStatusMsg({ kind: statusKind, text: message });
    setLabelActivity({ kind, phase: "success" });
    labelActivityTimerRef.current = setTimeout(() => {
      setLabelActivity((current) =>
        current?.kind === kind && current.phase === "success" ? null : current,
      );
      labelActivityTimerRef.current = null;
    }, 1400);
  }, []);

  useEffect(() => {
    if (labelActivity?.phase !== "loading" || !labelActivity.expectedIds?.length) return;
    const renderedIds =
      labelActivity.kind === "category"
        ? categories.map((category) => category.id)
        : labelActivity.kind === "subject"
          ? subjects.map((subject) => subject.id)
          : tags.map((tag) => tag.id);
    if (!labelActivity.expectedIds.every((id) => renderedIds.includes(id))) return;
    const frame = window.requestAnimationFrame(() => {
      showLabelAdded(
        labelActivity.kind,
        labelActivity.successMessage ?? "Label added.",
        labelActivity.successKind,
      );
    });
    return () => window.cancelAnimationFrame(frame);
  }, [categories, labelActivity, showLabelAdded, subjects, tags]);

  function addLabels(
    kind: AdminLabelKind,
    names: string[],
    action: (name: string, index: number) => Promise<ActionResult<{ id: string }>>,
    onSuccess: (failedNames: string[]) => void,
  ) {
    if (labelActivityTimerRef.current) clearTimeout(labelActivityTimerRef.current);
    setStatusMsg(null);
    setLabelActivity({ kind, phase: "loading" });
    startTransition(async () => {
      const expectedIds: string[] = [];
      const failures: { name: string; message: string }[] = [];
      for (const [index, name] of names.entries()) {
        try {
          const result = await action(name, index);
          if (result.ok) {
            expectedIds.push(result.data.id);
          } else {
            failures.push({ name, message: result.message });
          }
        } catch (error) {
          failures.push({
            name,
            message: error instanceof Error ? error.message : `Could not add ${name}.`,
          });
        }
      }

      if (expectedIds.length === 0) {
        setLabelActivity(null);
        const failureDetails = failures
          .slice(0, 3)
          .map(({ name, message }) => `${name}: ${message}`)
          .join("; ");
        const omittedFailures = failures.length > 3 ? `; and ${failures.length - 3} more failed` : "";
        setStatusMsg({ kind: "error", text: `Could not add labels. ${failureDetails}${omittedFailures}` });
        return;
      }

      onSuccess(failures.map(({ name }) => name));
      const labelSingular = kind === "category" ? "category" : kind === "subject" ? "subject" : "tag";
      const labelPlural = kind === "category" ? "categories" : kind === "subject" ? "subjects" : "tags";
      const failureDetails = failures
        .slice(0, 3)
        .map(({ name, message }) => `${name}: ${message}`)
        .join("; ");
      const omittedFailures = failures.length > 3 ? `; and ${failures.length - 3} more failed` : "";
      setLabelActivity({
        kind,
        phase: "loading",
        expectedIds,
        successMessage: failures.length > 0
          ? `Added ${expectedIds.length} of ${names.length} ${labelPlural}. Failed: ${failureDetails}${omittedFailures}`
          : `Added ${expectedIds.length} ${expectedIds.length === 1 ? labelSingular : labelPlural}.`,
        successKind: failures.length > 0 ? "error" : "ok",
      });
      router.refresh();
    });
  }

  function renderSortControls(kind: AdminLabelKind, label: string) {
    const settings = sortSettings[kind];
    const nextDirection =
      settings.direction === "ascending" ? "descending" : "ascending";

    return (
      <div
        role="group"
        aria-label={`${label} sorting options`}
        className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-[#EEF3E9] bg-[#F8FAF6] px-3 py-2"
      >
        <span className="text-xs font-semibold text-[#4b6043]">Sort by</span>
        <AnimatedSelect
          size="sm"
          ariaLabel={`Sort ${label.toLowerCase()} by`}
          value={settings.mode}
          onChange={(value) => {
            if (value !== "alphabetical" && value !== "newest") return;
            setSortSettings((current) => ({
              ...current,
              [kind]: {
                mode: value,
                direction: value === "newest" ? "descending" : "ascending",
              },
            }));
          }}
          options={[
            { value: "alphabetical", label: "Alphabetically" },
            { value: "newest", label: "Newest" },
          ]}
        />
        <button
          type="button"
          aria-label={`${label} sorted ${settings.direction}; switch to ${nextDirection}`}
          aria-pressed={settings.direction === "ascending"}
          title={
            settings.direction === "ascending"
              ? "Ascending: A-Z or oldest to newest. Click for descending."
              : "Descending: Z-A or newest to oldest. Click for ascending."
          }
          onClick={() =>
            setSortSettings((current) => ({
              ...current,
              [kind]: { ...current[kind], direction: nextDirection },
            }))
          }
          className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[#c7ddb5] bg-white px-3 text-xs font-semibold text-[#245A1F] transition-colors hover:border-[#87ab69] hover:bg-[#EEF3E9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A9C78B]/60"
        >
          {settings.direction === "ascending" ? (
            <ArrowUp className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
          ) : (
            <ArrowDown className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
          )}
          <span>{settings.direction === "ascending" ? "Ascending" : "Descending"}</span>
        </button>
      </div>
    );
  }

  useEffect(() => {
    if (!deletingLabels?.awaitingRefresh) return;
    const stillPresent = deletingLabels.ids.some((id) =>
      deletingLabels.kind === "category"
        ? categories.some((category) => category.id === id)
        : deletingLabels.kind === "subject"
          ? subjects.some((subject) => subject.id === id)
          : tags.some((tag) => tag.id === id),
    );
    if (stillPresent) return;

    let secondFrame: number | null = null;
    const firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => {
        if (deletingLabels.source === "bulk") {
          if (deletingLabels.kind === "category") {
            setSelectedCategoryIds(deletingLabels.failedIds);
          } else if (deletingLabels.kind === "subject") {
            setSelectedSubjectIds(deletingLabels.failedIds);
          } else {
            setSelectedTagIds(deletingLabels.failedIds);
          }
        }
        if (deletingLabels.resultStatus) setStatusMsg(deletingLabels.resultStatus);
        setDeletingLabels(null);
      });
    });
    return () => {
      window.cancelAnimationFrame(firstFrame);
      if (secondFrame !== null) window.cancelAnimationFrame(secondFrame);
    };
  }, [categories, deletingLabels, subjects, tags]);

  function toggleLabelSelection(
    id: string,
    setSelectedIds: React.Dispatch<React.SetStateAction<string[]>>,
  ) {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((selectedId) => selectedId !== id)
        : [...current, id],
    );
  }

  function toggleAllLabelSelection(
    ids: string[],
    selectedIds: string[],
    setSelectedIds: React.Dispatch<React.SetStateAction<string[]>>,
  ) {
    setSelectedIds(
      ids.length > 0 && ids.every((id) => selectedIds.includes(id)) ? [] : ids,
    );
  }

  function setSelectedIdsForKind(
    kind: "category" | "subject" | "tag",
    ids: string[],
  ) {
    if (kind === "category") setSelectedCategoryIds(ids);
    else if (kind === "subject") setSelectedSubjectIds(ids);
    else setSelectedTagIds(ids);
  }

  function isLabelDeleting(kind: AdminLabelKind, id: string) {
    return deletingLabels?.kind === kind && deletingLabels.ids.includes(id);
  }

  function confirmDeleteLabels(
    kind: "category" | "subject" | "tag",
    targets: { id: string; name: string }[],
    source: "single" | "bulk" = "single",
  ) {
    if (targets.length === 0) return;
    const labelName = kind === "category" ? "Category" : kind === "subject" ? "Subject" : "Tag";
    const labelNamePlural = kind === "category" ? "Categories" : kind === "subject" ? "Subjects" : "Tags";
    const statusLabel = kind === "category" ? "category" : kind === "subject" ? "subject" : "tag";
    const statusLabelPlural = kind === "category" ? "categories" : kind === "subject" ? "subjects" : "tags";
    const names = targets.slice(0, 3).map((target) => `“${target.name}”`).join(", ");
    const more = targets.length > 3 ? ` and ${targets.length - 3} more` : "";

    startTransition(async () => {
      const ok = await dialog.confirm({
        title: targets.length === 1
          ? `Delete ${labelName}?`
          : `Delete ${targets.length} ${labelNamePlural}?`,
        message: kind === "tag"
          ? `${names}${more} will be removed from every module that uses them. This can't be undone.`
          : `${names}${more} will be permanently deleted. This can't be undone.`,
        confirmLabel: targets.length === 1
          ? `Delete ${labelName}`
          : `Delete ${targets.length} ${labelNamePlural}`,
        tone: "danger",
      });
      if (!ok) return;

      const targetIds = targets.map((target) => target.id);
      const deletedIds: string[] = [];
      const failures: { id: string; message: string }[] = [];
      setStatusMsg(null);
      setDeletingLabels({
        kind,
        ids: targetIds,
        awaitingRefresh: false,
        source,
        failedIds: [],
        resultStatus: null,
      });

      for (const target of targets) {
        try {
          const result = await deleteLabel({ kind, id: target.id });
          if (result.ok) deletedIds.push(target.id);
          else failures.push({ id: target.id, message: result.message });
        } catch (error) {
          failures.push({
            id: target.id,
            message: error instanceof Error ? error.message : "The delete request failed.",
          });
        }
      }

      const resultStatus = failures.length > 0
        ? {
          kind: "error",
          text: `${deletedIds.length > 0 ? `${deletedIds.length} deleted. ` : ""}Could not delete ${failures.length} ${failures.length === 1 ? statusLabel : statusLabelPlural}. ${failures[0].message}`,
        } as const
        : {
          kind: "ok",
          text: `${deletedIds.length} ${deletedIds.length === 1 ? statusLabel : statusLabelPlural} deleted.`,
        } as const;

      if (deletedIds.length > 0) {
        if (source === "bulk") setSelectedIdsForKind(kind, targetIds);
        setDeletingLabels({
          kind,
          ids: deletedIds,
          awaitingRefresh: true,
          source,
          failedIds: failures.map((failure) => failure.id),
          resultStatus,
        });
        await waitForModuleDeleteCompletion();
        router.refresh();
      } else {
        setStatusMsg(resultStatus);
        if (source === "bulk") {
          setSelectedIdsForKind(kind, failures.map((failure) => failure.id));
        }
        setDeletingLabels(null);
      }
    });
  }

  return (
    <div className="space-y-5">
      <AdminWorkspaceTabs />
      <StatusBanner status={status} />
      <PendingBanner active={pending || Boolean(deletingLabels?.awaitingRefresh)} label="Updating labels…" />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* CATEGORIES */}
        <section className="min-w-0 rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-6">
          <div className="flex items-center gap-2">
            <Tags className="h-4 w-4 text-[#245A1F]" strokeWidth={2} aria-hidden="true" />
            <h2 className="text-base font-bold text-[#0F2E12]">Categories</h2>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const names = parseLabelNames(catName);
              if (names.length === 0) {
                setStatusMsg({ kind: "error", text: "Enter at least one category name." });
                return;
              }
              if (isPreviewMode) {
                setCatName("");
                showLabelAdded("category", `${names.length} ${names.length === 1 ? "category" : "categories"} staged in preview.`);
                return;
              }
              addLabels(
                "category",
                names,
                (name, index) => upsertCategory({
                  name,
                  position: categories.length + index + 1,
                }),
                (failedNames) => setCatName(failedNames.join("; ")),
              );
            }}
            className="mt-4 flex gap-2"
          >
            <input
              type="text"
              required
              placeholder="New category; another category..."
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              className="min-h-10 min-w-0 flex-1 rounded-xl border border-[#c7ddb5] bg-white px-3.5 text-sm text-[#0F2E12]"
            />
            <button
              type="submit"
              disabled={pending || isAddingCategory}
              aria-busy={isAddingCategory}
              className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-xl bg-[#245A1F] px-3.5 text-xs font-semibold text-white cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isAddingCategory ? (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
              ) : categoryAdded ? (
                <Check className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
              ) : (
                <Plus className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
              )}
              <span>
                {isAddingCategory
                  ? "Adding…"
                  : categoryAdded
                    ? "Added"
                    : "Add"}
              </span>
            </button>
          </form>
          <p className="mt-1.5 text-[11px] text-[#606F49]">
            Separate text with semicolon: &quot;;&quot; for multi-adding.
          </p>

          {renderSortControls("category", "Categories")}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex min-h-8 items-center gap-2 text-xs font-semibold text-[#4b6043]">
              <input
                type="checkbox"
                checked={categories.length > 0 && selectedCategoryCount === categories.length}
                disabled={pending || isPreviewMode || deletingLabels !== null || categories.length === 0}
                onChange={() => toggleAllLabelSelection(categories.map((category) => category.id), selectedCategoryIds, setSelectedCategoryIds)}
                aria-label="Select all categories"
                className="h-4 w-4 rounded accent-[#245A1F]"
              />
              Select all ({selectedCategoryCount})
            </label>
            {selectedCategoryCount > 0 && (
              <button
                type="button"
                disabled={pending || isPreviewMode || deletingLabels !== null}
                aria-busy={deletingLabels?.kind === "category" && deletingLabels.source === "bulk"}
                onClick={() => confirmDeleteLabels(
                  "category",
                  categories.filter((category) => selectedCategoryIds.includes(category.id)),
                  "bulk",
                )}
                className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-red-700 px-3 text-[11px] font-semibold text-white hover:bg-red-800 disabled:opacity-50"
              >
                {deletingLabels?.kind === "category" && deletingLabels.source === "bulk" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Delete selected ({selectedCategoryCount})
              </button>
            )}
          </div>
          <ul className="divide-y divide-[#EEF3E9]">
            {sortedCategories.map((c) => {
              const isDeleting = isLabelDeleting("category", c.id);
              return (
              <li
                key={c.id}
                aria-busy={isDeleting}
                className={`flex items-center justify-between gap-2 py-2.5 text-sm ${isDeleting ? "pq-module-delete-pending" : ""}`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <input
                    type="checkbox"
                    checked={selectedCategoryIds.includes(c.id)}
                    disabled={pending || isPreviewMode || deletingLabels !== null}
                    onChange={() => toggleLabelSelection(c.id, setSelectedCategoryIds)}
                    aria-label={`Select category ${c.name}`}
                    className="h-4 w-4 shrink-0 rounded accent-[#245A1F]"
                  />
                  <span className="min-w-0 flex-1 truncate font-medium text-[#0F2E12]" title={c.name}>
                    {c.name}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={pending || isPreviewMode || deletingLabels !== null}
                  aria-busy={isDeleting}
                  aria-label={`Delete ${c.name}`}
                  onClick={() => confirmDeleteLabels("category", [{ id: c.id, name: c.name }])}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#606F49] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                >
                  {isDeleting ? (
                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
                  ) : (
                    <Trash2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                  )}
                </button>
                {isDeleting && (
                  <ModuleDeleteProgress
                    label="Deleting category…"
                    complete={Boolean(deletingLabels?.awaitingRefresh)}
                  />
                )}
              </li>
              );
            })}
          </ul>
        </section>

        {/* SUBJECTS */}
        <section className="min-w-0 rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-6">
          <div className="flex items-center gap-2">
            <Tags className="h-4 w-4 text-[#245A1F]" strokeWidth={2} aria-hidden="true" />
            <h2 className="text-base font-bold text-[#0F2E12]">Subjects</h2>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const names = parseLabelNames(subName);
              if (names.length === 0) {
                setStatusMsg({ kind: "error", text: "Enter at least one subject name." });
                return;
              }
              if (!subCategoryId) return;
              if (isPreviewMode) {
                setSubName("");
                showLabelAdded("subject", `${names.length} ${names.length === 1 ? "subject" : "subjects"} staged in preview.`);
                return;
              }
              addLabels(
                "subject",
                names,
                (name, index) => upsertSubject({
                  categoryId: subCategoryId,
                  name,
                  position: subjects.length + index + 1,
                }),
                (failedNames) => setSubName(failedNames.join("; ")),
              );
            }}
            className="mt-4 space-y-2.5"
          >
            <AnimatedSelect
              size="sm"
              ariaLabel="Select parent category"
              truncateLabel
              value={subCategoryId}
              onChange={setSubCategoryId}
              options={categories.map((c) => ({
                value: c.id,
                label: c.name,
              }))}
            />
            <div className="flex gap-2">
              <input
                type="text"
                required
                placeholder="New subject; another subject..."
                value={subName}
                onChange={(e) => setSubName(e.target.value)}
                className="min-h-10 min-w-0 flex-1 rounded-xl border border-[#c7ddb5] bg-white px-3.5 text-sm text-[#0F2E12]"
              />
              <button
                type="submit"
                disabled={pending || isAddingSubject || !subCategoryId}
                aria-busy={isAddingSubject}
                className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-xl bg-[#245A1F] px-3.5 text-xs font-semibold text-white cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isAddingSubject ? (
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
                ) : subjectAdded ? (
                  <Check className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                ) : (
                  <Plus className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                )}
                <span>
                  {isAddingSubject
                    ? "Adding…"
                    : subjectAdded
                      ? "Added"
                      : "Add"}
                </span>
              </button>
            </div>
          </form>
          <p className="mt-1.5 text-[11px] text-[#606F49]">
            Separate text with semicolon: &quot;;&quot; for multi-adding.
          </p>

          {renderSortControls("subject", "Subjects")}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex min-h-8 items-center gap-2 text-xs font-semibold text-[#4b6043]">
              <input
                type="checkbox"
                checked={subjects.length > 0 && selectedSubjectCount === subjects.length}
                disabled={pending || isPreviewMode || deletingLabels !== null || subjects.length === 0}
                onChange={() => toggleAllLabelSelection(subjects.map((subject) => subject.id), selectedSubjectIds, setSelectedSubjectIds)}
                aria-label="Select all subjects"
                className="h-4 w-4 rounded accent-[#245A1F]"
              />
              Select all ({selectedSubjectCount})
            </label>
            {selectedSubjectCount > 0 && (
              <button
                type="button"
                disabled={pending || isPreviewMode || deletingLabels !== null}
                aria-busy={deletingLabels?.kind === "subject" && deletingLabels.source === "bulk"}
                onClick={() => confirmDeleteLabels(
                  "subject",
                  subjects.filter((subject) => selectedSubjectIds.includes(subject.id)),
                  "bulk",
                )}
                className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-red-700 px-3 text-[11px] font-semibold text-white hover:bg-red-800 disabled:opacity-50"
              >
                {deletingLabels?.kind === "subject" && deletingLabels.source === "bulk" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Delete selected ({selectedSubjectCount})
              </button>
            )}
          </div>
          <ul className="divide-y divide-[#EEF3E9]">
            {sortedSubjects.map((s) => {
              const cat = categories.find((c) => c.id === s.category_id);
              const isDeleting = isLabelDeleting("subject", s.id);
              return (
                <li
                  key={s.id}
                  aria-busy={isDeleting}
                  className={`flex items-center justify-between gap-2 py-2.5 text-sm ${isDeleting ? "pq-module-delete-pending" : ""}`}
                >
                  <input
                    type="checkbox"
                    checked={selectedSubjectIds.includes(s.id)}
                    disabled={pending || isPreviewMode || deletingLabels !== null}
                    onChange={() => toggleLabelSelection(s.id, setSelectedSubjectIds)}
                    aria-label={`Select subject ${s.name}`}
                    className="h-4 w-4 shrink-0 rounded accent-[#245A1F]"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-[#0F2E12]" title={s.name}>
                      {s.name}
                    </p>
                    {cat && (
                      <p className="truncate text-xs text-[#606F49]" title={cat.name}>
                        {cat.name}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={pending || isPreviewMode || deletingLabels !== null}
                    aria-busy={isDeleting}
                    aria-label={`Delete ${s.name}`}
                    onClick={() => confirmDeleteLabels("subject", [{ id: s.id, name: s.name }])}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#606F49] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                  >
                    {isDeleting ? (
                      <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <Trash2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    )}
                  </button>
                  {isDeleting && (
                    <ModuleDeleteProgress
                      label="Deleting subject…"
                      complete={Boolean(deletingLabels?.awaitingRefresh)}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      {/* TAGS */}
      <section className="rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-6">
        <h2 className="text-base font-bold text-[#0F2E12]">Module Tags</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const names = parseLabelNames(tagName);
            if (names.length === 0) {
              setStatusMsg({ kind: "error", text: "Enter at least one tag name." });
              return;
            }
            if (isPreviewMode) {
              setTagName("");
              showLabelAdded("tag", `${names.length} ${names.length === 1 ? "tag" : "tags"} staged in preview.`);
              return;
            }
            addLabels(
              "tag",
              names,
              (name) => upsertTag({ name }),
              (failedNames) => setTagName(failedNames.join("; ")),
            );
          }}
          className="mt-3 flex w-full max-w-md gap-2"
        >
          <input
            type="text"
            required
            placeholder="Add tag; another tag..."
            value={tagName}
            onChange={(e) => setTagName(e.target.value)}
            className="min-h-10 min-w-0 flex-1 rounded-xl border border-[#c7ddb5] bg-white px-3.5 text-sm text-[#0F2E12]"
          />
          <button
            type="submit"
            disabled={pending || isAddingTag}
            aria-busy={isAddingTag}
            className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-xl bg-[#245A1F] px-3.5 text-xs font-semibold text-white cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 sm:px-4"
          >
            {isAddingTag ? (
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
            ) : tagAdded ? (
              <Check className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
            ) : (
              <Plus className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
            )}
            <span>
              {isAddingTag
                ? "Adding…"
                : tagAdded
                  ? "Added"
                  : "Add Tag"}
            </span>
          </button>
        </form>
        <p className="mt-1.5 text-[11px] text-[#606F49]">
          Separate text with semicolon: &quot;;&quot; for multi-adding.
        </p>

        {renderSortControls("tag", "Tags")}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex min-h-8 items-center gap-2 text-xs font-semibold text-[#4b6043]">
            <input
              type="checkbox"
              checked={tags.length > 0 && selectedTagCount === tags.length}
              disabled={pending || isPreviewMode || deletingLabels !== null || tags.length === 0}
              onChange={() => toggleAllLabelSelection(tags.map((tag) => tag.id), selectedTagIds, setSelectedTagIds)}
              aria-label="Select all tags"
              className="h-4 w-4 rounded accent-[#245A1F]"
            />
            Select all ({selectedTagCount})
          </label>
          {selectedTagCount > 0 && (
            <button
              type="button"
              disabled={pending || isPreviewMode || deletingLabels !== null}
              aria-busy={deletingLabels?.kind === "tag" && deletingLabels.source === "bulk"}
              onClick={() => confirmDeleteLabels(
                "tag",
                tags.filter((tag) => selectedTagIds.includes(tag.id)),
                "bulk",
              )}
              className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-red-700 px-3 text-[11px] font-semibold text-white hover:bg-red-800 disabled:opacity-50"
            >
              {deletingLabels?.kind === "tag" && deletingLabels.source === "bulk" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Delete selected ({selectedTagCount})
            </button>
          )}
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {sortedTags.map((t) => {
            const isDeleting = isLabelDeleting("tag", t.id);
            return (
            <div
              key={t.id}
              aria-busy={isDeleting}
              className={`inline-flex items-center gap-1.5 rounded-full border border-[#c7ddb5] bg-[#EEF3E9] py-1 pl-3 pr-1.5 text-xs font-semibold text-[#0F2E12] ${isDeleting ? "pq-module-delete-pending" : ""}`}
            >
              <input
                type="checkbox"
                checked={selectedTagIds.includes(t.id)}
                disabled={pending || isPreviewMode || deletingLabels !== null}
                onChange={() => toggleLabelSelection(t.id, setSelectedTagIds)}
                aria-label={`Select tag ${t.name}`}
                className="h-3.5 w-3.5 shrink-0 rounded accent-[#245A1F]"
              />
              <span>{t.name}</span>
              <button
                type="button"
                disabled={pending || isPreviewMode || deletingLabels !== null}
                aria-busy={isDeleting}
                aria-label={`Delete tag ${t.name}`}
                onClick={() => confirmDeleteLabels("tag", [{ id: t.id, name: t.name }])}
                className="flex h-5 w-5 items-center justify-center rounded-full text-[#4b6043] hover:bg-red-100 hover:text-red-700 cursor-pointer"
              >
                {isDeleting ? (
                  <Loader2 className="h-3 w-3 animate-spin" strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Trash2 className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                )}
              </button>
              {isDeleting && (
                <ModuleDeleteProgress
                  label="Deleting tag…"
                  complete={Boolean(deletingLabels?.awaitingRefresh)}
                />
              )}
            </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

/* ============================================================================
 * 2. TIMED CHALLENGES (/admin/challenges)
 * ========================================================================== */
export function AdminChallengesClient({
  isPreviewMode,
  modules,
  challenges,
}: {
  isPreviewMode: boolean;
  modules: { id: string; title: string; status: string }[];
  challenges: {
    id: string;
    title: string;
    description: string | null;
    question_types: QuestionType[];
    question_count: number;
    time_limit_seconds: number;
    is_active: boolean;
    moduleIds: string[];
  }[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [deletingChallengeId, setDeletingChallengeId] = useState<string | null>(null);
  const [awaitingChallengeRefresh, setAwaitingChallengeRefresh] = useState(false);
  const [creatingChallenge, setCreatingChallenge] = useState(false);
  const [awaitingCreatedChallengeId, setAwaitingCreatedChallengeId] = useState<string | null>(null);
  const [challengeCreated, setChallengeCreated] = useState(false);
  const [savingTimerId, setSavingTimerId] = useState<string | null>(null);
  const [awaitingTimerRender, setAwaitingTimerRender] = useState<{
    id: string;
    seconds: number;
  } | null>(null);
  const [savedTimerId, setSavedTimerId] = useState<string | null>(null);
  const challengeSuccessTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timerSuccessTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [status, setStatusMsg] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [selectedModIds, setSelectedModIds] = useState<string[]>(
    modules[0] ? [modules[0].id] : [],
  );
  const [qCount, setQCount] = useState(10);
  const [timeLimitText, setTimeLimitText] = useState("02:00");
  const createTimeLimitSeconds = parseChallengeTimerInput(timeLimitText);
  const isCreateTimerValid = createTimeLimitSeconds !== null;
  const [timerDrafts, setTimerDrafts] = useState<Record<string, string>>({});
  const isCreatingChallenge = creatingChallenge || awaitingCreatedChallengeId !== null;

  useEffect(() => {
    if (!deletingChallengeId || !awaitingChallengeRefresh) return;
    if (challenges.some((challenge) => challenge.id === deletingChallengeId)) return;

    let secondFrame: number | null = null;
    const firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => {
        setDeletingChallengeId(null);
        setAwaitingChallengeRefresh(false);
      });
    });
    return () => {
      window.cancelAnimationFrame(firstFrame);
      if (secondFrame !== null) window.cancelAnimationFrame(secondFrame);
    };
  }, [awaitingChallengeRefresh, challenges, deletingChallengeId]);

  useEffect(() => {
    if (
      !awaitingCreatedChallengeId ||
      !challenges.some((challenge) => challenge.id === awaitingCreatedChallengeId)
    ) return;

    const frame = window.requestAnimationFrame(() => {
      setAwaitingCreatedChallengeId(null);
      setCreatingChallenge(false);
      setChallengeCreated(true);
      setStatusMsg({ kind: "ok", text: "Timed challenge created." });
      challengeSuccessTimerRef.current = setTimeout(() => {
        setChallengeCreated(false);
        challengeSuccessTimerRef.current = null;
      }, 1400);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [awaitingCreatedChallengeId, challenges]);

  useEffect(() => {
    if (!awaitingTimerRender) return;
    const renderedTimer = challenges.find(
      (challenge) =>
        challenge.id === awaitingTimerRender.id &&
        challenge.time_limit_seconds === awaitingTimerRender.seconds,
    );
    if (!renderedTimer) return;

    const { id } = awaitingTimerRender;
    const frame = window.requestAnimationFrame(() => {
      setAwaitingTimerRender(null);
      setSavingTimerId(null);
      setSavedTimerId(id);
      setStatusMsg({ kind: "ok", text: "Challenge default timer updated for new attempts." });
      timerSuccessTimerRef.current = setTimeout(() => {
        setSavedTimerId((current) => current === id ? null : current);
        timerSuccessTimerRef.current = null;
      }, 1400);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [awaitingTimerRender, challenges]);

  useEffect(() => () => {
    if (challengeSuccessTimerRef.current) clearTimeout(challengeSuccessTimerRef.current);
    if (timerSuccessTimerRef.current) clearTimeout(timerSuccessTimerRef.current);
  }, []);

  const saveChallengeTimer = (challengeId: string, rawValue: string) => {
    const timeLimitSeconds = parseChallengeTimerInput(rawValue);
    if (timeLimitSeconds === null) {
      setStatusMsg({ kind: "error", text: "Enter a default timer in mins:seconds from 01:00 to 60:00." });
      return;
    }
    if (timerSuccessTimerRef.current) clearTimeout(timerSuccessTimerRef.current);
    setSavedTimerId(null);
    setSavingTimerId(challengeId);
    startTransition(async () => {
      const result = await updateChallengeTimer({ id: challengeId, timeLimitSeconds });
      if (!result.ok) {
        setSavingTimerId(null);
        setStatusMsg({ kind: "error", text: result.message });
      } else {
        setTimerDrafts((current) => ({ ...current, [challengeId]: formatChallengeTimer(timeLimitSeconds) }));
        setAwaitingTimerRender({ id: challengeId, seconds: timeLimitSeconds });
        router.refresh();
      }
    });
  };

  return (
    <div className="space-y-5">
      <AdminWorkspaceTabs />
      <StatusBanner status={status} />
      <PendingBanner active={pending || awaitingChallengeRefresh} label="Updating challenge settings…" />

      {/* CREATE TIMED CHALLENGE */}
      <section className="rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-7">
        <div className="flex items-center gap-2">
          <Clock className="h-5 w-5 text-[#245A1F]" strokeWidth={2} aria-hidden="true" />
          <h2 className="text-lg font-bold text-[#0F2E12]">
            Create Timed Challenge
          </h2>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim() || selectedModIds.length === 0) return;
            if (createTimeLimitSeconds === null) {
              setStatusMsg({ kind: "error", text: "Enter a timer in mins:seconds from 01:00 to 60:00." });
              return;
            }
            const timeLimitSeconds = createTimeLimitSeconds;
            if (challengeSuccessTimerRef.current) clearTimeout(challengeSuccessTimerRef.current);
            setChallengeCreated(false);
            setStatusMsg(null);
            if (isPreviewMode) {
              setStatusMsg({ kind: "ok", text: "Challenge staged in preview." });
              setChallengeCreated(true);
              challengeSuccessTimerRef.current = setTimeout(() => {
                setChallengeCreated(false);
                challengeSuccessTimerRef.current = null;
              }, 1400);
              setTitle("");
              return;
            }
            setCreatingChallenge(true);
            startTransition(async () => {
              const res = await createChallenge({
                title: title.trim(),
                description: description.trim() || null,
                moduleIds: selectedModIds,
                questionTypes: [
                  "multiple_choice",
                  "identification",
                  "true_false",
                ],
                questionCount: qCount,
                timeLimitSeconds,
                isActive: true,
              });
              if (!res.ok) {
                setCreatingChallenge(false);
                setStatusMsg({ kind: "error", text: res.message });
              }
              else {
                setTitle("");
                setDescription("");
                setAwaitingCreatedChallengeId(res.data.id);
                router.refresh();
              }
            });
          }}
          className="mt-4 space-y-4"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#4b6043]">
                Challenge Title *
              </label>
              <input
                type="text"
                required
                maxLength={120}
                placeholder="e.g. Midterm Conditioning Sprint"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1.5 min-h-10 w-full rounded-xl border border-[#c7ddb5] bg-white px-3.5 text-sm text-[#0F2E12]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4b6043]">
                Description
              </label>
              <input
                type="text"
                maxLength={500}
                placeholder="Optional topic summary..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1.5 min-h-10 w-full rounded-xl border border-[#c7ddb5] bg-white px-3.5 text-sm text-[#0F2E12]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4b6043]">
                Question Count (5–100)
              </label>
              <input
                type="number"
                min={5}
                max={100}
                value={qCount}
                onChange={(e) => setQCount(Number(e.target.value))}
                className="mt-1.5 min-h-10 w-full rounded-xl border border-[#c7ddb5] bg-white px-3.5 text-sm text-[#0F2E12]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4b6043]">
                Time Limit (mins:seconds, 01:00–60:00)
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={5}
                  placeholder="02:00"
                  pattern="\d{1,2}:[0-5]\d"
                  value={timeLimitText}
                  aria-invalid={!isCreateTimerValid}
                  aria-describedby="create-challenge-timer-help"
                  onChange={(e) => setTimeLimitText(e.target.value)}
                  className="mt-1.5 min-h-10 w-full rounded-xl border border-[#c7ddb5] bg-white px-3.5 text-sm text-[#0F2E12]"
                />
              </label>
              <p id="create-challenge-timer-help" className={`mt-1 text-[11px] ${isCreateTimerValid ? "text-[#728359]" : "font-semibold text-red-700"}`}>
                {isCreateTimerValid ? "Enter minutes:seconds, for example 02:30." : "Use mins:seconds from 01:00 to 60:00."}
              </p>
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-[#4b6043]">
              Included Modules *
            </span>
            <div className="mt-2 flex flex-wrap gap-2">
              {modules.map((m) => {
                const checked = selectedModIds.includes(m.id);
                return (
                  <label
                    key={m.id}
                    className={`inline-flex min-h-9 items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                      checked
                        ? "border-[#245A1F] bg-[#EEF3E9] font-semibold text-[#0F2E12]"
                        : "border-[#ddead1] bg-[#FAFDF8] text-[#4b6043]"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setSelectedModIds((prev) =>
                          e.target.checked
                            ? [...prev, m.id]
                            : prev.filter((id) => id !== m.id),
                        )
                      }
                      className="accent-[#245A1F] cursor-pointer"
                    />
                    <span>{m.title}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={pending || isCreatingChallenge || selectedModIds.length === 0 || !isCreateTimerValid}
            aria-busy={isCreatingChallenge}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#245A1F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3F7A2E] sm:text-sm cursor-pointer"
          >
            {isCreatingChallenge ? (
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
            ) : challengeCreated ? (
              <Check className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
            ) : (
              <Plus className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
            )}
            <span>
              {isCreatingChallenge ? "Creating…" : challengeCreated ? "Created" : "Create Challenge"}
            </span>
          </button>
        </form>
      </section>

      {/* EXISTING CHALLENGES */}
      <div className="space-y-3">
        {challenges.map((c) => (
          <article
            key={c.id}
            aria-busy={deletingChallengeId === c.id}
            className={`rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card ${deletingChallengeId === c.id ? "pq-module-delete-pending" : ""}`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-[#0F2E12]">{c.title}</h3>
                <p className="mt-0.5 text-xs text-[#606F49]">
                  {c.question_count} questions ·{" "}
                  {formatChallengeTimer(c.time_limit_seconds)} default timer ·{" "}
                  {c.moduleIds.length} module(s)
                </p>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  c.is_active
                    ? "bg-[#E6F0DF] text-[#245A1F]"
                    : "bg-gray-100 text-gray-700"
                }`}
              >
                {c.is_active ? "Active" : "Paused"}
              </span>
            </div>

            <div className="mt-4 rounded-2xl border border-[#EEF3E9] bg-[#FAFDF8] p-3 sm:p-4">
              <label
                htmlFor={`challenge-timer-${c.id}`}
                className="block text-xs font-semibold text-[#4b6043]"
              >
                Default Timer (mins:seconds)
              </label>
              <div className="mt-1.5 flex items-center gap-2">
                <input
                  id={`challenge-timer-${c.id}`}
                  type="text"
                  inputMode="numeric"
                  maxLength={5}
                  placeholder="02:00"
                  pattern="\d{1,2}:[0-5]\d"
                  aria-describedby={`challenge-timer-help-${c.id}`}
                  value={timerDrafts[c.id] ?? formatChallengeTimer(c.time_limit_seconds)}
                  disabled={pending || isPreviewMode}
                  onChange={(event) => setTimerDrafts((current) => ({ ...current, [c.id]: event.target.value }))}
                  className="min-h-9 w-28 min-w-0 rounded-lg border border-[#c7ddb5] bg-white px-3 text-xs font-semibold tabular-nums text-[#0F2E12]"
                />
                <button
                  type="button"
                  disabled={pending || savingTimerId === c.id || awaitingTimerRender?.id === c.id || isPreviewMode}
                  onClick={() => saveChallengeTimer(c.id, timerDrafts[c.id] ?? formatChallengeTimer(c.time_limit_seconds))}
                  aria-busy={savingTimerId === c.id || awaitingTimerRender?.id === c.id}
                  className="inline-flex min-h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-lg bg-[#245A1F] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#3F7A2E] disabled:opacity-50 cursor-pointer"
                >
                  {savingTimerId === c.id || awaitingTimerRender?.id === c.id ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : savedTimerId === c.id ? (
                    <Check className="mr-1.5 h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
                  ) : null}
                  {savingTimerId === c.id || awaitingTimerRender?.id === c.id
                    ? "Saving…"
                    : savedTimerId === c.id
                      ? "Saved"
                      : "Save Default"}
                </button>
              </div>
              <p
                id={`challenge-timer-help-${c.id}`}
                className="mt-1.5 text-[11px] leading-relaxed text-[#728359]"
              >
                Applies to new runs. Students can still pick their own time (01:00–60:00) when they start, and runs in progress keep the time they began with.
              </p>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={pending || isPreviewMode}
                onClick={() =>
                  startTransition(async () => {
                    await setChallengeActive({
                      id: c.id,
                      active: !c.is_active,
                    });
                    router.refresh();
                  })
                }
                aria-describedby={`challenge-status-help-${c.id}`}
                className="rounded-xl border border-[#c7ddb5] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0F2E12] hover:bg-[#EEF3E9] cursor-pointer"
              >
                {c.is_active ? "Pause" : "Activate"}
              </button>

              <p
                id={`challenge-status-help-${c.id}`}
                className="order-last w-full text-[11px] leading-relaxed text-[#728359]"
              >
                {c.is_active
                  ? "Pause hides this challenge from students: no one can start a new run, runs already started can still be finished, and its scores leave the leaderboards. Nothing is deleted; activate it again to bring everything back."
                  : "Paused: students can't see or start this challenge, and its scores are hidden from the leaderboards. Activate it to make it playable again with all its past scores."}
              </p>

              <button
                type="button"
                disabled={pending || isPreviewMode || deletingChallengeId !== null}
                aria-busy={deletingChallengeId === c.id}
                aria-label={`Delete ${c.title}`}
                onClick={() =>
                  startTransition(async () => {
                    const ok = await dialog.confirm({
                      title: "Delete Challenge?",
                      message: `"${c.title}" and every student attempt and leaderboard entry for it will be permanently deleted. This can't be undone.`,
                      confirmLabel: "Delete Challenge",
                      tone: "danger",
                    });
                    if (!ok) return;
                    setDeletingChallengeId(c.id);
                    setAwaitingChallengeRefresh(false);
                    let waitingForRefresh = false;
                    try {
                      const result = await deleteChallenge(c.id);
                      if (!result.ok) {
                        setStatusMsg({ kind: "error", text: result.message });
                        return;
                      }
                      waitingForRefresh = true;
                      setAwaitingChallengeRefresh(true);
                      await waitForModuleDeleteCompletion();
                      router.refresh();
                    } finally {
                      if (!waitingForRefresh) setDeletingChallengeId(null);
                    }
                  })
                }
                className="ml-auto flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8F1E3] text-[#245A1F] hover:bg-red-100 hover:text-red-700 cursor-pointer"
              >
                {deletingChallengeId === c.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Trash2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                )}
              </button>
            </div>
            {deletingChallengeId === c.id && (
              <ModuleDeleteProgress
                label="Deleting challenge…"
                complete={awaitingChallengeRefresh}
              />
            )}
          </article>
        ))}
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. ACCOUNTS & ROLES (/admin/users)
 * ========================================================================== */
const MAX_BULK_USER_DELETE = 50;
const RESET_LINK_SPINNER_MINIMUM_MS = 300;
const RESET_LINK_SUCCESS_DURATION_MS = 1200;

type PendingUserAction =
  | { userId: string; kind: "role"; role: "student" | "admin" }
  | { userId: string; kind: "active"; active: boolean }
  | { userId: string; kind: "reset" };

export function AdminUsersClient({
  isPreviewMode,
  currentUserId,
  passPercent,
  users,
}: {
  isPreviewMode: boolean;
  currentUserId: string;
  passPercent: number;
  users: {
    id: string;
    username: string;
    display_name: string;
    email: string | null;
    role: "student" | "admin";
    is_active: boolean;
    course: string | null;
    year_level: number | null;
    section: string | null;
    progress: AdminUserLearningProgress;
  }[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [pendingUserAction, setPendingUserAction] =
    useState<PendingUserAction | null>(null);
  const [resetSuccessUserId, setResetSuccessUserId] = useState<string | null>(null);
  const resetSuccessTimerRef = useRef<number | null>(null);
  const createUserSuccessTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [creatingUser, setCreatingUser] = useState(false);
  const [awaitingCreatedUserId, setAwaitingCreatedUserId] = useState<string | null>(null);
  const [userCreated, setUserCreated] = useState(false);
  const hasPendingUserAction = pendingUserAction !== null;
  const [status, setStatusMsg] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);

  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRoleVal] = useState<"student" | "admin">("student");
  const [userSearch, setUserSearch] = useState("");
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [deletingUserIds, setDeletingUserIds] = useState<string[]>([]);
  const [completedUserDeleteIds, setCompletedUserDeleteIds] = useState<string[]>([]);
  const [locallyDeletedUserIds, setLocallyDeletedUserIds] = useState<string[]>([]);
  const visibleUsers = useMemo(
    () => users.filter((user) => !locallyDeletedUserIds.includes(user.id)),
    [locallyDeletedUserIds, users],
  );
  const filteredUsers = useMemo(() => {
    const query = userSearch.trim().toLowerCase();
    if (!query) return visibleUsers;
    return visibleUsers.filter((user) =>
      [user.username, user.display_name, user.email ?? ""].some((value) =>
        value.toLowerCase().includes(query),
      ),
    );
  }, [userSearch, visibleUsers]);
  const selectableFilteredUsers = useMemo(
    () => filteredUsers.filter((user) => user.id !== currentUserId),
    [currentUserId, filteredUsers],
  );
  const selectableUsers = useMemo(
    () => visibleUsers.filter((user) => user.id !== currentUserId),
    [currentUserId, visibleUsers],
  );
  const selectedUserCount = selectableUsers.filter((user) => selectedUserIds.includes(user.id)).length;
  const allFilteredUsersSelected = selectableFilteredUsers.length > 0 &&
    selectableFilteredUsers.every((user) => selectedUserIds.includes(user.id));
  const hasAnotherActiveAdmin = users.some(
    (user) =>
      user.id !== currentUserId && user.role === "admin" && user.is_active,
  );

  useEffect(() => {
    if (!pendingUserAction || pendingUserAction.kind === "reset") return;
    const user = users.find(({ id }) => id === pendingUserAction.userId);
    if (!user) return;

    const isUpdated = pendingUserAction.kind === "role"
      ? user.role === pendingUserAction.role
      : user.is_active === pendingUserAction.active;
    if (!isUpdated) return;

    const action = pendingUserAction;
    const frameId = window.requestAnimationFrame(() => {
      setPendingUserAction((current) => current === action ? null : current);
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [pendingUserAction, users]);

  useEffect(() => () => {
    if (resetSuccessTimerRef.current !== null) {
      window.clearTimeout(resetSuccessTimerRef.current);
    }
    if (createUserSuccessTimerRef.current) clearTimeout(createUserSuccessTimerRef.current);
  }, []);

  useEffect(() => {
    if (!awaitingCreatedUserId || !users.some((user) => user.id === awaitingCreatedUserId)) return;

    const frame = window.requestAnimationFrame(() => {
      setAwaitingCreatedUserId(null);
      setCreatingUser(false);
      setUserCreated(true);
      setStatusMsg({ kind: "ok", text: "Account created." });
      createUserSuccessTimerRef.current = setTimeout(() => {
        setUserCreated(false);
        createUserSuccessTimerRef.current = null;
      }, 1400);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [awaitingCreatedUserId, users]);

  function handleDeleteUsers(userIds: string[]) {
    startTransition(async () => {
      const targets = visibleUsers.filter(
        (user) => userIds.includes(user.id) && user.id !== currentUserId,
      );
      if (targets.length === 0) return;
      if (targets.length > MAX_BULK_USER_DELETE) {
        setStatusMsg({
          kind: "error",
          text: `Select no more than ${MAX_BULK_USER_DELETE} accounts per deletion.`,
        });
        return;
      }

      const targetIds = targets.map((user) => user.id);
      const names = targets.slice(0, 3).map((user) => `@${user.username}`).join(", ");
      const more = targets.length > 3 ? ` and ${targets.length - 3} more` : "";
      const ok = await dialog.confirm({
        title: targets.length === 1 ? "Delete User Permanently?" : `Delete ${targets.length} Users Permanently?`,
        message: targets.length === 1
          ? `@${targets[0].username}'s account, progress, quiz history and profile picture will be permanently deleted. This can't be undone.`
          : `${targets.length} selected accounts (${names}${more}) and their progress, quiz history and profile pictures will be permanently deleted. This can't be undone.`,
        confirmLabel: targets.length === 1 ? "Delete User" : `Delete ${targets.length} Users`,
        tone: "danger",
      });
      if (!ok) return;

      setStatusMsg(null);
      setDeletingUserIds(targetIds);
      setCompletedUserDeleteIds([]);

      try {
        const result = await deleteUsers({ userIds: targetIds });
        if (!result.ok) {
          setStatusMsg({ kind: "error", text: result.message });
          return;
        }

        const { deletedIds, failures } = result.data;
        setDeletingUserIds(deletedIds);
        setCompletedUserDeleteIds(deletedIds);
        if (deletedIds.length > 0) await waitForModuleDeleteCompletion();

        if (deletedIds.length > 0) {
          setLocallyDeletedUserIds((current) => [...new Set([...current, ...deletedIds])]);
          setSelectedUserIds((current) => current.filter((id) => !deletedIds.includes(id)));
          router.refresh();
        }

        if (failures.length > 0) {
          const targetNames = new Map(targets.map((user) => [user.id, `@${user.username}`]));
          const failedNames = failures.slice(0, 3)
            .map((failure) => targetNames.get(failure.userId) ?? "selected account")
            .join(", ");
          const failedMore = failures.length > 3 ? ` and ${failures.length - 3} more` : "";
          const deletedPrefix = deletedIds.length > 0
            ? `${deletedIds.length} account${deletedIds.length === 1 ? "" : "s"} deleted. `
            : "";
          setStatusMsg({
            kind: "error",
            text: `${deletedPrefix}Could not delete ${failedNames}${failedMore}. ${failures[0].message}`,
          });
        } else {
          setStatusMsg({
            kind: "ok",
            text: `${deletedIds.length} account${deletedIds.length === 1 ? "" : "s"} permanently deleted.`,
          });
        }
      } catch {
        setStatusMsg({
          kind: "error",
          text: "Could not delete the selected accounts. Please try again.",
        });
        router.refresh();
      } finally {
        setDeletingUserIds([]);
        setCompletedUserDeleteIds([]);
      }
    });
  }

  return (
    <div className="space-y-5">
      <AdminWorkspaceTabs />
      <StatusBanner status={status} />
      <PendingBanner
        active={pending && !pendingUserAction}
        label="Updating user accounts…"
      />

      {/* CREATE ACCOUNT */}
      <section className="rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-7">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-[#245A1F]" strokeWidth={2} aria-hidden="true" />
          <h2 className="text-lg font-bold text-[#0F2E12]">Create Account</h2>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setStatusMsg(null);
            setUserCreated(false);
            if (createUserSuccessTimerRef.current) clearTimeout(createUserSuccessTimerRef.current);
            if (isPreviewMode) {
              setStatusMsg({ kind: "ok", text: "Account staged in preview." });
              setUserCreated(true);
              createUserSuccessTimerRef.current = setTimeout(() => {
                setUserCreated(false);
                createUserSuccessTimerRef.current = null;
              }, 1400);
              return;
            }
            setCreatingUser(true);
            startTransition(async () => {
              const res = await createUser({
                email: email.trim(),
                username: username.trim().toLowerCase(),
                displayName: displayName.trim(),
                password,
                role,
              });
              if (!res.ok) {
                setCreatingUser(false);
                setStatusMsg({ kind: "error", text: res.message });
              }
              else {
                setEmail("");
                setUsername("");
                setDisplayName("");
                setPassword("");
                setAwaitingCreatedUserId(res.data.id);
                router.refresh();
              }
            });
          }}
          className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2"
        >
          <input
            type="email"
            required
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="min-h-10 rounded-xl border border-[#c7ddb5] bg-white px-3.5 text-sm text-[#0F2E12]"
          />
          <input
            type="text"
            required
            placeholder="Username (lowercase)"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="min-h-10 rounded-xl border border-[#c7ddb5] bg-white px-3.5 text-sm text-[#0F2E12]"
          />
          <input
            type="text"
            required
            placeholder="Display name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="min-h-10 rounded-xl border border-[#c7ddb5] bg-white px-3.5 text-sm text-[#0F2E12]"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="Temporary password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="min-h-10 rounded-xl border border-[#c7ddb5] bg-white px-3.5 text-sm text-[#0F2E12]"
          />
          <AnimatedSelect
            size="sm"
            ariaLabel="Select user role"
            value={role}
            onChange={(val) => setRoleVal(val as "student" | "admin")}
            options={[
              { value: "student", label: "Student" },
              { value: "admin", label: "Administrator" },
            ]}
          />

          <button
            type="submit"
            disabled={pending || hasPendingUserAction || creatingUser || awaitingCreatedUserId !== null}
            aria-busy={creatingUser || awaitingCreatedUserId !== null}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-[#245A1F] px-4 text-xs font-semibold text-white hover:bg-[#3F7A2E] sm:text-sm cursor-pointer"
          >
            {creatingUser || awaitingCreatedUserId !== null ? (
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
            ) : userCreated ? (
              <Check className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
            ) : (
              <Plus className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
            )}
            <span>
              {creatingUser || awaitingCreatedUserId !== null
                ? "Creating…"
                : userCreated
                  ? "Created"
                  : "Create User"}
            </span>
          </button>
        </form>
      </section>

      {/* USERS DIRECTORY */}
      <section className="rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-[#0F2E12]">
              Registered accounts ({filteredUsers.length}{userSearch.trim() ? ` of ${visibleUsers.length}` : ""})
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#606F49]">
              Completion counts a module only after all reading is complete and the user gets at least {passPercent}% of that module’s questions correct in a finished challenge.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:justify-end">
            <label className="block w-full sm:max-w-xs sm:flex-1">
              <span className="sr-only">Search users</span>
              <input
                type="search"
                value={userSearch}
                onChange={(event) => setUserSearch(event.target.value)}
                placeholder="Search name, username, or email"
                className="min-h-10 w-full rounded-xl border border-[#c7ddb5] bg-[#FAFDF8] px-3.5 text-sm text-[#0F2E12] placeholder:text-[#728359] focus:border-[#3F7A2E] focus:outline-none focus:ring-2 focus:ring-[#A9C78B]/35"
              />
            </label>
            <label className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#ddead1] bg-[#F8FAF6] px-3 text-xs font-semibold text-[#4b6043]">
              <input
                type="checkbox"
                checked={allFilteredUsersSelected}
                disabled={pending || hasPendingUserAction || isPreviewMode || selectableFilteredUsers.length === 0}
                onChange={(event) => {
                  const filteredIds = selectableFilteredUsers.map((user) => user.id);
                  setSelectedUserIds((current) => event.target.checked
                    ? Array.from(new Set([...current, ...filteredIds]))
                    : current.filter((id) => !filteredIds.includes(id)));
                }}
                aria-label="Select all filtered accounts except your own"
                className="h-4 w-4 rounded accent-[#245A1F]"
              />
              <span>Select All</span>
            </label>
            {selectedUserCount > 0 && (
              <button
                type="button"
                disabled={pending || hasPendingUserAction || isPreviewMode || selectedUserCount > MAX_BULK_USER_DELETE}
                aria-busy={deletingUserIds.length > 0}
                onClick={() => handleDeleteUsers(selectedUserIds)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-red-700 px-3 text-xs font-semibold text-white hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {deletingUserIds.length > 0 ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Delete selected ({selectedUserCount})
              </button>
            )}
          </div>
        </div>
        {selectedUserCount > MAX_BULK_USER_DELETE && (
          <p className="mt-2 text-xs font-medium text-red-700" role="status">
            Select no more than {MAX_BULK_USER_DELETE} accounts per deletion.
          </p>
        )}
        <ul className="mt-4 divide-y divide-[#EEF3E9]">
          {filteredUsers.map((u) => {
            const isDeleting = deletingUserIds.includes(u.id);
            const isDeleteComplete = completedUserDeleteIds.includes(u.id);
            const isPendingUser = pendingUserAction?.userId === u.id
              ? pendingUserAction
              : null;
            const isRolePending = isPendingUser?.kind === "role";
            const isActivePending = isPendingUser?.kind === "active";
            const isResetPending = isPendingUser?.kind === "reset";
            const isResetSuccess = resetSuccessUserId === u.id;
            const cannotRevokeOwnAdmin =
              u.id === currentUserId &&
              u.role === "admin" &&
              !hasAnotherActiveAdmin;
            const activePendingLabel = isPendingUser?.kind === "active"
              ? isPendingUser.active
                ? "Reactivating…"
                : "Deactivating…"
              : "";
            return (
              <li
                key={u.id}
                aria-busy={isDeleting}
                className={`relative flex flex-col justify-between gap-3 py-4 ${isDeleting ? "pq-user-delete-pending" : ""} sm:flex-row sm:items-center`}
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <input
                    type="checkbox"
                    checked={u.id !== currentUserId && selectedUserIds.includes(u.id)}
                    disabled={pending || hasPendingUserAction || isPreviewMode || u.id === currentUserId || isDeleting}
                    onChange={() => setSelectedUserIds((current) => current.includes(u.id)
                      ? current.filter((id) => id !== u.id)
                      : [...current, u.id])}
                    aria-label={u.id === currentUserId ? "You cannot select your own account" : `Select @${u.username} for deletion`}
                    className="mt-1 h-4 w-4 shrink-0 rounded accent-[#245A1F]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#0F2E12]">
                        {u.display_name}
                      </span>
                      <span className="text-xs text-[#606F49]">@{u.username}</span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          u.role === "admin"
                            ? "bg-[#0F2E12] text-white"
                            : "bg-[#EEF3E9] text-[#245A1F]"
                        }`}
                      >
                        {u.role}
                      </span>
                      {!u.is_active && (
                        <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-semibold text-red-700">
                          Deactivated
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-[#606F49]">
                      {u.email ?? "No email"}
                      {u.course ? ` · ${u.course}` : ""}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl border border-[#EEF3E9] bg-[#FAFDF8] p-3">
                      <ProgressRing
                        percent={u.progress.summary.progressPercent}
                        size={50}
                        strokeWidth={5}
                        ariaLabel={`Average reading progress: ${u.progress.summary.progressPercent}%`}
                      />
                      <div className="min-w-[150px] flex-1">
                        <p className="text-xs font-bold text-[#0F2E12]">Average Reading Progress</p>
                        <p className="mt-0.5 text-[11px] text-[#606F49]">
                          {u.progress.summary.startedModules}/{u.progress.summary.totalModules} started · {u.progress.summary.completedModules} completed
                        </p>
                        <p className="mt-0.5 text-[11px] font-semibold text-[#245A1F]">
                          {u.progress.summary.challengePoints.toLocaleString()} active challenge points · {u.progress.summary.completedChallengeAttempts} finished runs
                        </p>
                      </div>
                      <Link
                        href={`/admin/users/${u.id}`}
                        className="inline-flex min-h-9 items-center justify-center rounded-xl border border-[#c7ddb5] bg-white px-3 text-xs font-semibold text-[#245A1F] transition-colors hover:bg-[#EEF3E9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F7A2E]"
                      >
                        View Details
                      </Link>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={pending || isPreviewMode || Boolean(pendingUserAction) || cannotRevokeOwnAdmin}
                    aria-busy={isRolePending}
                    title={
                      cannotRevokeOwnAdmin
                        ? "At least one other active administrator must remain."
                        : undefined
                    }
                    onClick={async () => {
                        const ok = await dialog.confirm(
                          u.id === currentUserId && u.role === "admin"
                            ? {
                                title: "Revoke Your Admin Access?",
                                message: "You will be signed out and need to sign in again. At least one other active administrator must remain.",
                                confirmLabel: "Revoke Admin",
                                tone: "warning",
                              }
                            : u.role === "admin"
                            ? {
                                title: "Remove Admin Access?",
                                message: `@${u.username} will become a student and lose access to the admin workspace.`,
                                confirmLabel: "Revoke Admin",
                                tone: "warning",
                              }
                            : {
                                title: "Make This User an Admin?",
                                message: `@${u.username} will get full admin access: editing and deleting modules, managing users and changing settings.`,
                                confirmLabel: "Make Admin",
                                tone: "warning",
                              },
                        );
                        if (!ok) return;
                        const nextRole = u.role === "admin" ? "student" : "admin";
                        setPendingUserAction({
                          userId: u.id,
                          kind: "role",
                          role: nextRole,
                        });
                        setStatusMsg(null);
                        let res: Awaited<ReturnType<typeof setRole>>;
                        try {
                          res = await setRole({
                            userId: u.id,
                            role: nextRole,
                          });
                        } catch {
                          setStatusMsg({
                            kind: "error",
                            text: "Could not update the account role. Please try again.",
                          });
                          setPendingUserAction(null);
                          return;
                        }
                        if (!res.ok) {
                          setStatusMsg({ kind: "error", text: res.message });
                          setPendingUserAction(null);
                          return;
                        }
                        if (u.id === currentUserId && nextRole === "student") {
                          markSignedOutForRelogin();
                          const logoTransition = playSignOutLogoTransition();
                          invalidateRenderedRoutes();
                          await logoTransition;
                          await signOut();
                          return;
                        }
                        router.refresh();
                    }}
                    className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-[#c7ddb5] bg-white px-2.5 py-1 text-xs font-semibold text-[#0F2E12] hover:bg-[#EEF3E9] disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer"
                  >
                    {isRolePending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#245A1F]" aria-hidden="true" />
                    ) : (
                      <Shield className="h-3.5 w-3.5 text-[#245A1F]" strokeWidth={2} aria-hidden="true" />
                    )}
                    <span>
                      {isRolePending
                        ? "Updating…"
                        : u.role === "admin"
                          ? "Revoke Admin"
                          : "Make Admin"}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={pending || isPreviewMode || u.id === currentUserId || Boolean(pendingUserAction)}
                    aria-busy={isActivePending}
                    onClick={async () => {
                        if (u.is_active) {
                          const ok = await dialog.confirm({
                            title: "Deactivate Account?",
                            message: `@${u.username} will be signed out and won't be able to sign in until the account is reactivated.`,
                            confirmLabel: "Deactivate",
                            tone: "warning",
                          });
                          if (!ok) return;
                        }
                        const nextActive = !u.is_active;
                        setPendingUserAction({
                          userId: u.id,
                          kind: "active",
                          active: nextActive,
                        });
                        setStatusMsg(null);
                        try {
                          const res = await setActive({
                            userId: u.id,
                            active: nextActive,
                          });
                          if (!res.ok) {
                            setStatusMsg({ kind: "error", text: res.message });
                            setPendingUserAction(null);
                          } else {
                            router.refresh();
                          }
                        } catch {
                          setStatusMsg({
                            kind: "error",
                            text: "Could not update the account status. Please try again.",
                          });
                          setPendingUserAction(null);
                        }
                    }}
                    className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-[#ddead1] bg-[#F8FAF6] px-2.5 py-1 text-xs font-semibold text-[#4b6043] hover:bg-[#EEF3E9] disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer"
                  >
                    {isActivePending ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        <span>
                          {activePendingLabel}
                        </span>
                      </>
                    ) : (
                      u.is_active ? "Deactivate" : "Reactivate"
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={pending || isPreviewMode || Boolean(pendingUserAction)}
                    aria-busy={isResetPending}
                    aria-label={
                      isResetPending
                        ? `Sending password reset to ${u.username}`
                        : isResetSuccess
                          ? `Password reset email sent to ${u.username}`
                          : `Send password reset to ${u.username}`
                    }
                    onClick={async () => {
                        setPendingUserAction({ userId: u.id, kind: "reset" });
                        setResetSuccessUserId(null);
                        if (resetSuccessTimerRef.current !== null) {
                          window.clearTimeout(resetSuccessTimerRef.current);
                          resetSuccessTimerRef.current = null;
                        }
                        setStatusMsg(null);
                        const minimumSpinnerTime = new Promise<void>((resolve) => {
                          window.setTimeout(resolve, RESET_LINK_SPINNER_MINIMUM_MS);
                        });
                        let resetSent = false;
                        try {
                          const res = await sendPasswordReset(u.id);
                          resetSent = res.ok;
                          setStatusMsg(
                            res.ok
                              ? { kind: "ok", text: "Password reset email sent." }
                              : { kind: "error", text: res.message },
                          );
                        } catch {
                          setStatusMsg({
                            kind: "error",
                            text: "Could not send the password reset email. Please try again.",
                          });
                        } finally {
                          await minimumSpinnerTime;
                          setPendingUserAction(null);
                          if (resetSent) {
                            setResetSuccessUserId(u.id);
                            resetSuccessTimerRef.current = window.setTimeout(() => {
                              setResetSuccessUserId((current) =>
                                current === u.id ? null : current,
                              );
                              resetSuccessTimerRef.current = null;
                            }, RESET_LINK_SUCCESS_DURATION_MS);
                          }
                        }
                    }}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#ddead1] text-[#4b6043] hover:bg-[#EEF3E9] disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer"
                  >
                    {isResetPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : isResetSuccess ? (
                      <Check className="h-3.5 w-3.5 text-[#245A1F]" strokeWidth={2.2} aria-hidden="true" />
                    ) : (
                      <KeyRound className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                    )}
                  </button>

                  {u.id !== currentUserId && (
                    <button
                      type="button"
                      disabled={pending || hasPendingUserAction || isPreviewMode || isDeleting}
                      aria-busy={isDeleting}
                      aria-label={`Delete ${u.username}`}
                      onClick={() => handleDeleteUsers([u.id])}
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E8F1E3] text-[#245A1F] hover:bg-red-100 hover:text-red-700 cursor-pointer"
                    >
                      {isDeleting ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2} aria-hidden="true" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                      )}
                    </button>
                  )}
                </div>
                {isDeleting && (
                  <ModuleDeleteProgress
                    label="Deleting user account…"
                    complete={isDeleteComplete}
                  />
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

/* ============================================================================
 * 4. TRASH & RECOVERY (/admin/trash)
 * ========================================================================== */
export function AdminTrashClient({
  isPreviewMode,
  modules,
  previewModuleCatalog = [],
  sections,
}: {
  isPreviewMode: boolean;
  modules: { id: string; title: string; deleted_at: string }[];
  previewModuleCatalog?: { id: string; title: string }[];
  sections: {
    id: string;
    title: string | null;
    deleted_at: string;
    moduleTitle: string;
  }[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [prevModulesProp, setPrevModulesProp] = useState(modules);
  const [prevSectionsProp, setPrevSectionsProp] = useState(sections);
  const [localModules, setLocalModules] = useState(modules);
  const [localSections, setLocalSections] = useState(sections);
  const [status, setStatusMsg] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);
  const [deletingModuleId, setDeletingModuleId] = useState<string | null>(null);
  const [completedDeleteModuleId, setCompletedDeleteModuleId] =
    useState<string | null>(null);
  const [deletingSectionId, setDeletingSectionId] = useState<string | null>(null);
  const [completedDeleteSectionId, setCompletedDeleteSectionId] = useState<string | null>(null);
  const [purgingExpired, setPurgingExpired] = useState(false);
  const [purgeExpiredComplete, setPurgeExpiredComplete] = useState(false);
  const [selectedModuleIds, setSelectedModuleIds] = useState<string[]>([]);
  const [selectedSectionIds, setSelectedSectionIds] = useState<string[]>([]);
  const [bulkDeletingModuleIds, setBulkDeletingModuleIds] = useState<string[]>([]);
  const [bulkDeletingSectionIds, setBulkDeletingSectionIds] = useState<string[]>([]);
  const [bulkCompletedModuleIds, setBulkCompletedModuleIds] = useState<string[]>([]);
  const [bulkCompletedSectionIds, setBulkCompletedSectionIds] = useState<string[]>([]);

  if (prevModulesProp !== modules) {
    setPrevModulesProp(modules);
    setLocalModules(modules);
  }
  if (prevSectionsProp !== sections) {
    setPrevSectionsProp(sections);
    setLocalSections(sections);
  }

  useEffect(() => {
    if (!isPreviewMode) return;
    const syncPreviewTrash = () => {
      const mutations = getPreviewModuleMutations();
      const existingIds = new Set(modules.map((module) => module.id));
      const previewCatalog = [
        ...previewModuleCatalog,
        ...getPreviewUploadedModules().map((module) => ({ id: module.id, title: module.title })),
      ];
      const previewTrash = previewCatalog
        .filter((module) => mutations.trashedIds.includes(module.id) && !mutations.purgedIds.includes(module.id) && !existingIds.has(module.id))
        .map((module) => ({
          id: module.id,
          title: mutations.editsById[module.id]?.title ?? module.title,
          deleted_at: new Date().toISOString(),
        }));
      setLocalModules([...modules, ...previewTrash]);
    };
    syncPreviewTrash();
    window.addEventListener(MODULES_MUTATED_EVENT, syncPreviewTrash);
    window.addEventListener("storage", syncPreviewTrash);
    return () => {
      window.removeEventListener(MODULES_MUTATED_EVENT, syncPreviewTrash);
      window.removeEventListener("storage", syncPreviewTrash);
    };
  }, [isPreviewMode, modules, previewModuleCatalog]);

  async function handlePurgeModule(module: { id: string; title: string }) {
    const ok = await dialog.confirm({
      title: "Delete Module Forever?",
      message: `"${module.title}" will be permanently deleted with its sections, questions, flashcards, pictures and original document. This can't be undone.`,
      confirmLabel: "Delete Forever",
      tone: "danger",
    });
    if (!ok) return;
    setStatusMsg(null);
    setDeletingModuleId(module.id);
    setCompletedDeleteModuleId(null);

    startTransition(async () => {
      try {
        if (isPreviewMode) {
          setCompletedDeleteModuleId(module.id);
          await waitForModuleDeleteCompletion();
          purgePreviewCatalogModule(module.id);
          setLocalModules((prev) => prev.filter((item) => item.id !== module.id));
          setSelectedModuleIds((prev) => prev.filter((id) => id !== module.id));
          invalidateRenderedRoutes();
          setStatusMsg({ kind: "ok", text: "Module permanently deleted." });
          return;
        }

        const res = await purgeModule(module.id);
        if (!res.ok) {
          setStatusMsg({ kind: "error", text: res.message });
          return;
        }

        setCompletedDeleteModuleId(module.id);
        await waitForModuleDeleteCompletion();
        setLocalModules((prev) => prev.filter((item) => item.id !== module.id));
        setSelectedModuleIds((prev) => prev.filter((id) => id !== module.id));
        invalidateRenderedRoutes();
        setStatusMsg({ kind: "ok", text: "Module permanently deleted." });
        router.refresh();
      } catch {
        setStatusMsg({
          kind: "error",
          text: "Could not permanently delete this module. Please try again.",
        });
      } finally {
        setDeletingModuleId(null);
        setCompletedDeleteModuleId(null);
      }
    });
  }

  async function handleBulkPurgeModules() {
    const targets = localModules.filter((module) => selectedModuleIds.includes(module.id));
    if (targets.length === 0) return;
    const ok = await dialog.confirm({
      title: `Delete ${targets.length} Trashed Module${targets.length === 1 ? "" : "s"} Forever?`,
      message: `${targets.length} selected module${targets.length === 1 ? "" : "s"} and their sections, questions, flashcards, pictures, and original documents will be permanently deleted. This can't be undone.`,
      confirmLabel: `Delete ${targets.length} Forever`,
      tone: "danger",
    });
    if (!ok) return;

    const ids = targets.map((module) => module.id);
    setStatusMsg(null);
    setBulkDeletingModuleIds(ids);
    setBulkCompletedModuleIds([]);
    startTransition(async () => {
      try {
        if (isPreviewMode) {
          setBulkCompletedModuleIds(ids);
          await waitForModuleDeleteCompletion();
          for (const id of ids) purgePreviewCatalogModule(id);
          setLocalModules((current) => current.filter((module) => !ids.includes(module.id)));
          setSelectedModuleIds((current) => current.filter((id) => !ids.includes(id)));
          invalidateRenderedRoutes();
          setStatusMsg({ kind: "ok", text: `${ids.length} module${ids.length === 1 ? "" : "s"} permanently deleted.` });
          return;
        }

        const result = await purgeModules(ids);
        if (!result.ok) {
          setStatusMsg({ kind: "error", text: result.message });
          router.refresh();
          return;
        }
        setBulkCompletedModuleIds(ids);
        await waitForModuleDeleteCompletion();
        setLocalModules((current) => current.filter((module) => !ids.includes(module.id)));
        setSelectedModuleIds((current) => current.filter((id) => !ids.includes(id)));
        invalidateRenderedRoutes();
        setStatusMsg({ kind: "ok", text: `${result.data.purged} module${result.data.purged === 1 ? "" : "s"} permanently deleted.` });
        router.refresh();
      } catch {
        setStatusMsg({ kind: "error", text: "Could not permanently delete the selected modules. Please try again." });
      } finally {
        setBulkDeletingModuleIds([]);
        setBulkCompletedModuleIds([]);
      }
    });
  }

  async function handleBulkPurgeSections() {
    const targets = localSections.filter((section) => selectedSectionIds.includes(section.id));
    if (targets.length === 0) return;
    const ok = await dialog.confirm({
      title: `Delete ${targets.length} Trashed Section${targets.length === 1 ? "" : "s"} Forever?`,
      message: `${targets.length} selected section${targets.length === 1 ? "" : "s"} will be permanently deleted. Any images still used by other sections are kept. This can't be undone.`,
      confirmLabel: `Delete ${targets.length} Forever`,
      tone: "danger",
    });
    if (!ok) return;

    const ids = targets.map((section) => section.id);
    setStatusMsg(null);
    setBulkDeletingSectionIds(ids);
    setBulkCompletedSectionIds([]);
    startTransition(async () => {
      try {
        if (isPreviewMode) {
          setBulkCompletedSectionIds(ids);
          await waitForModuleDeleteCompletion();
          setLocalSections((current) => current.filter((section) => !ids.includes(section.id)));
          setSelectedSectionIds((current) => current.filter((id) => !ids.includes(id)));
          setStatusMsg({ kind: "ok", text: `${ids.length} section${ids.length === 1 ? "" : "s"} permanently deleted.` });
          invalidateRenderedRoutes();
          return;
        }

        const result = await purgeSections(ids);
        if (!result.ok) {
          setStatusMsg({ kind: "error", text: result.message });
          router.refresh();
          return;
        }
        setBulkCompletedSectionIds(ids);
        await waitForModuleDeleteCompletion();
        setLocalSections((current) => current.filter((section) => !ids.includes(section.id)));
        setSelectedSectionIds((current) => current.filter((id) => !ids.includes(id)));
        setStatusMsg({ kind: "ok", text: `${result.data.purged} section${result.data.purged === 1 ? "" : "s"} permanently deleted.` });
        invalidateRenderedRoutes();
        router.refresh();
      } catch {
        setStatusMsg({ kind: "error", text: "Could not permanently delete the selected sections. Please try again." });
      } finally {
        setBulkDeletingSectionIds([]);
        setBulkCompletedSectionIds([]);
      }
    });
  }

  const selectedModuleCount = localModules.filter((module) => selectedModuleIds.includes(module.id)).length;
  const selectedSectionCount = localSections.filter((section) => selectedSectionIds.includes(section.id)).length;

  return (
    <div className="space-y-5">
      <AdminWorkspaceTabs />
      <StatusBanner status={status} />
      <PendingBanner active={pending} label="Updating trash…" />

      <section className="rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Trash2 className="h-5 w-5 text-[#245A1F]" strokeWidth={2} aria-hidden="true" />
            <h2 className="text-lg font-bold text-[#0F2E12]">
              Trashed Modules &amp; Sections
            </h2>
          </div>

          {!isPreviewMode && (
            <div
              aria-busy={purgingExpired}
              className={`relative inline-flex ${purgingExpired ? "pq-module-delete-pending" : ""}`}
            >
              <button
                type="button"
                disabled={pending || purgingExpired}
                aria-busy={purgingExpired}
                onClick={() =>
                  startTransition(async () => {
                  const ok = await dialog.confirm({
                    title: "Purge Expired Items?",
                    message: "Every trashed module and section past the retention window will be permanently deleted. This can't be undone.",
                    confirmLabel: "Purge Expired Items",
                    tone: "danger",
                  });
                  if (!ok) return;
                  setPurgingExpired(true);
                  setPurgeExpiredComplete(false);
                  try {
                    const res = await purgeExpired();
                    if (!res.ok) {
                      setStatusMsg({ kind: "error", text: res.message });
                      return;
                    }
                    setPurgeExpiredComplete(true);
                    await waitForModuleDeleteCompletion();
                    setStatusMsg({
                      kind: "ok",
                      text: `Purged ${res.data.purged} expired item(s).`,
                    });
                    invalidateRenderedRoutes();
                    router.refresh();
                  } catch (error) {
                    setStatusMsg({
                      kind: "error",
                      text: error instanceof Error ? error.message : "Could not purge expired items.",
                    });
                  } finally {
                    setPurgingExpired(false);
                    setPurgeExpiredComplete(false);
                  }
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#c7ddb5] bg-[#F8FAF6] px-3.5 py-1.5 text-xs font-semibold text-[#0F2E12] hover:bg-[#EEF3E9] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
              >
                {purgingExpired && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                )}
                {purgingExpired ? "Purging…" : "Purge Expired Items"}
              </button>
              {purgingExpired && (
                <ModuleDeleteProgress
                  label="Purging expired items…"
                  complete={purgeExpiredComplete}
                />
              )}
            </div>
          )}
        </div>

        {localModules.length === 0 && localSections.length === 0 ? (
          <p className="py-12 text-center text-xs text-[#606F49] sm:text-sm">
            Trash is empty. Deleted modules and sections stay recoverable here
            before permanent removal.
          </p>
        ) : (
          <div className="mt-5 space-y-6">
            {localModules.length > 0 && (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#245A1F]">Modules ({localModules.length})</h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex min-h-8 items-center gap-1.5 text-[11px] font-semibold text-[#4b6043]">
                      <input type="checkbox" checked={localModules.length > 0 && selectedModuleCount === localModules.length} disabled={pending} onChange={(event) => setSelectedModuleIds(event.target.checked ? localModules.map((module) => module.id) : [])} aria-label="Select all trashed modules" className="h-4 w-4 rounded accent-[#245A1F]" />
                      Select All
                    </label>
                    {selectedModuleCount > 0 && <button type="button" disabled={pending} aria-busy={bulkDeletingModuleIds.length > 0} onClick={() => void handleBulkPurgeModules()} className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-red-700 px-3 text-[11px] font-semibold text-white hover:bg-red-800 disabled:opacity-50">{bulkDeletingModuleIds.length > 0 ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />} Delete selected ({selectedModuleCount})</button>}
                  </div>
                </div>
                <ul className="mt-2 divide-y divide-[#EEF3E9]">
                  {localModules.map((m) => {
                    const isDeleting = deletingModuleId === m.id || bulkDeletingModuleIds.includes(m.id);
                    const isDeleteComplete = completedDeleteModuleId === m.id || bulkCompletedModuleIds.includes(m.id);
                    return (
                      <li
                        key={m.id}
                        aria-busy={isDeleting}
                        className={`flex flex-wrap items-center justify-between gap-3 py-3 ${isDeleting ? "pq-module-delete-pending" : ""}`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <input type="checkbox" checked={selectedModuleIds.includes(m.id)} disabled={pending || isDeleting} onChange={() => setSelectedModuleIds((current) => current.includes(m.id) ? current.filter((id) => id !== m.id) : [...current, m.id])} aria-label={`Select ${m.title} for permanent deletion`} className="h-4 w-4 shrink-0 rounded accent-[#245A1F]" />
                          <span className="text-sm font-semibold text-[#0F2E12]">{m.title}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={pending}
                            onClick={() =>
                              startTransition(async () => {
                                if (isPreviewMode) {
                                  restorePreviewCatalogModule(m.id);
                                  setLocalModules((prev) =>
                                    prev.filter((x) => x.id !== m.id),
                                  );
                                  setSelectedModuleIds((prev) => prev.filter((id) => id !== m.id));
                                  invalidateRenderedRoutes();
                                  setStatusMsg({
                                    kind: "ok",
                                    text: "Module restored.",
                                  });
                                  return;
                                }
                                const res = await restoreModule(m.id);
                                if (!res.ok) {
                                  setStatusMsg({
                                    kind: "error",
                                    text: res.message,
                                  });
                                  return;
                                }
                                setLocalModules((prev) =>
                                  prev.filter((x) => x.id !== m.id),
                                );
                                invalidateRenderedRoutes();
                                setStatusMsg({
                                  kind: "ok",
                                  text: "Module restored.",
                                });
                                router.refresh();
                              })
                            }
                            className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-[#245A1F] px-3 py-1 text-xs font-semibold text-white cursor-pointer"
                          >
                            <RotateCcw className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                            <span>Restore</span>
                          </button>
                          <button
                            type="button"
                            disabled={pending || isDeleting}
                            onClick={() => void handlePurgeModule(m)}
                            className="inline-flex min-h-8 items-center rounded-lg bg-red-50 px-3 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                          >
                            Delete Forever
                          </button>
                        </div>
                        {isDeleting && (
                          <ModuleDeleteProgress
                            label="Deleting module forever…"
                            complete={isDeleteComplete}
                          />
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {localSections.length > 0 && (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#245A1F]">Sections ({localSections.length})</h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex min-h-8 items-center gap-1.5 text-[11px] font-semibold text-[#4b6043]">
                      <input type="checkbox" checked={localSections.length > 0 && selectedSectionCount === localSections.length} disabled={pending} onChange={(event) => setSelectedSectionIds(event.target.checked ? localSections.map((section) => section.id) : [])} aria-label="Select all trashed sections" className="h-4 w-4 rounded accent-[#245A1F]" />
                      Select All
                    </label>
                    {selectedSectionCount > 0 && <button type="button" disabled={pending} aria-busy={bulkDeletingSectionIds.length > 0} onClick={() => void handleBulkPurgeSections()} className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-red-700 px-3 text-[11px] font-semibold text-white hover:bg-red-800 disabled:opacity-50">{bulkDeletingSectionIds.length > 0 ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />} Delete selected ({selectedSectionCount})</button>}
                  </div>
                </div>
                <ul className="mt-2 divide-y divide-[#EEF3E9]">
                  {localSections.map((s) => {
                    const isBulkDeleting = bulkDeletingSectionIds.includes(s.id);
                    const isDeleting = deletingSectionId === s.id || isBulkDeleting;
                    const isDeleteComplete =
                      completedDeleteSectionId === s.id ||
                      bulkCompletedSectionIds.includes(s.id);
                    return (
                    <li
                      key={s.id}
                      aria-busy={isDeleting}
                      className={`flex flex-wrap items-center justify-between gap-3 py-3 ${isDeleting ? "pq-module-delete-pending" : ""}`}
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <input type="checkbox" checked={selectedSectionIds.includes(s.id)} disabled={pending || isBulkDeleting} onChange={() => setSelectedSectionIds((current) => current.includes(s.id) ? current.filter((id) => id !== s.id) : [...current, s.id])} aria-label={`Select ${s.title ?? "Untitled section"} for permanent deletion`} className="mt-1 h-4 w-4 shrink-0 rounded accent-[#245A1F]" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#0F2E12]">{s.title ?? "Untitled section"}</p>
                          <p className="text-xs text-[#606F49]">From {s.moduleTitle}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={pending || isDeleting}
                          onClick={() =>
                            startTransition(async () => {
                              const res = await restoreSection(s.id);
                              if (!res.ok) {
                                setStatusMsg({
                                  kind: "error",
                                  text: res.message,
                                });
                                return;
                              }
                              setLocalSections((prev) =>
                                prev.filter((x) => x.id !== s.id),
                              );
                              setSelectedSectionIds((prev) => prev.filter((id) => id !== s.id));
                              invalidateRenderedRoutes();
                              router.refresh();
                            })
                          }
                          className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-[#245A1F] px-3 py-1 text-xs font-semibold text-white cursor-pointer"
                        >
                          <RotateCcw className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                          <span>Restore</span>
                        </button>
                        <button
                          type="button"
                          disabled={pending || isDeleting}
                          onClick={() =>
                            startTransition(async () => {
                              const ok = await dialog.confirm({
                                title: "Delete Section Forever?",
                                message: `${s.title ? `"${s.title}"` : "This section"} will be permanently deleted. This can't be undone.`,
                                confirmLabel: "Delete Forever",
                                tone: "danger",
                              });
                              if (!ok) return;
                              setDeletingSectionId(s.id);
                              setCompletedDeleteSectionId(null);
                              try {
                                const res = await purgeSection(s.id);
                                if (!res.ok) {
                                  setStatusMsg({
                                    kind: "error",
                                    text: res.message,
                                  });
                                  return;
                                }
                                setCompletedDeleteSectionId(s.id);
                                await waitForModuleDeleteCompletion();
                                setLocalSections((prev) =>
                                  prev.filter((x) => x.id !== s.id),
                                );
                                setSelectedSectionIds((prev) => prev.filter((id) => id !== s.id));
                                invalidateRenderedRoutes();
                                router.refresh();
                              } finally {
                                setDeletingSectionId(null);
                                setCompletedDeleteSectionId(null);
                              }
                            })
                          }
                          className="inline-flex min-h-8 items-center rounded-lg bg-red-50 px-3 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                        >
                          Delete Forever
                        </button>
                      </div>
                      {isDeleting && (
                        <ModuleDeleteProgress
                          label="Deleting section forever…"
                          complete={isDeleteComplete}
                        />
                      )}
                    </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

/* ============================================================================
 * 5. SETTINGS & AUDIT LOG (/admin/settings & /admin/audit)
 * ========================================================================== */
export function AdminSettingsClient({
  isPreviewMode,
  settings,
}: {
  isPreviewMode: boolean;
  settings: {
    allowed_email_domains: string[];
    leaderboard_show_real_names: boolean;
    trash_retention_days: number;
  };
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [status, setStatusMsg] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);
  const [awaitingSettingsRender, setAwaitingSettingsRender] = useState<{
    domains: string[];
    showRealNames: boolean;
    retentionDays: number;
  } | null>(null);
  const [settingsSaved, setSettingsSaved] = useState(false);
  const settingsSuccessTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [domainsText, setDomainsText] = useState(
    settings.allowed_email_domains.join(", "),
  );
  const [showRealNames, setShowRealNames] = useState(
    settings.leaderboard_show_real_names,
  );
  const [retentionDays, setRetentionDays] = useState(
    settings.trash_retention_days,
  );

  useEffect(() => {
    if (!awaitingSettingsRender) return;
    const renderedDomains = [...settings.allowed_email_domains].sort();
    const expectedDomains = [...awaitingSettingsRender.domains].sort();
    const rendered =
      JSON.stringify(renderedDomains) === JSON.stringify(expectedDomains) &&
      settings.leaderboard_show_real_names === awaitingSettingsRender.showRealNames &&
      settings.trash_retention_days === awaitingSettingsRender.retentionDays;
    if (!rendered) return;

    const frame = window.requestAnimationFrame(() => {
      setAwaitingSettingsRender(null);
      setSettingsSaved(true);
      setStatusMsg({ kind: "ok", text: "Platform settings updated." });
      settingsSuccessTimerRef.current = setTimeout(() => {
        setSettingsSaved(false);
        settingsSuccessTimerRef.current = null;
      }, 1400);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [awaitingSettingsRender, settings]);

  useEffect(() => () => {
    if (settingsSuccessTimerRef.current) clearTimeout(settingsSuccessTimerRef.current);
  }, []);

  return (
    <div className="space-y-5">
      <AdminWorkspaceTabs />
      <StatusBanner status={status} />

      <section className="rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-7 space-y-5">
        <div className="flex items-center gap-2">
          <Settings className="h-5 w-5 text-[#245A1F]" strokeWidth={2} aria-hidden="true" />
          <h2 className="text-lg font-bold text-[#0F2E12]">
            Platform Settings
          </h2>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#4b6043] sm:text-sm">
            Allowed student signup email domains (comma-separated, leave blank
            to allow all)
          </label>
          <input
            type="text"
            placeholder="e.g. edu.ph, university.edu"
            value={domainsText}
            onChange={(e) => setDomainsText(e.target.value)}
            className="mt-1.5 min-h-10 w-full rounded-xl border border-[#c7ddb5] bg-white px-3.5 text-sm text-[#0F2E12]"
          />
        </div>

        <label className="flex items-center gap-2.5 text-sm font-medium text-[#0F2E12] cursor-pointer">
          <input
            type="checkbox"
            checked={showRealNames}
            onChange={(e) => setShowRealNames(e.target.checked)}
            className="h-4 w-4 rounded accent-[#245A1F] cursor-pointer"
          />
          <span>Show display names instead of usernames on Leaderboard</span>
        </label>

        <div className="max-w-xs">
          <label className="block text-xs font-semibold text-[#4b6043] sm:text-sm">
            Trash Retention Window (Days)
          </label>
          <input
            type="number"
            min={1}
            max={365}
            value={retentionDays}
            onChange={(e) => setRetentionDays(Number(e.target.value))}
            className="mt-1.5 min-h-10 w-full rounded-xl border border-[#c7ddb5] bg-white px-3.5 text-sm text-[#0F2E12]"
          />
        </div>

        <button
          type="button"
          onClick={() => {
            if (isPreviewMode) {
              setStatusMsg({ kind: "ok", text: "Settings saved in preview." });
              setSettingsSaved(true);
              if (settingsSuccessTimerRef.current) clearTimeout(settingsSuccessTimerRef.current);
              settingsSuccessTimerRef.current = setTimeout(() => {
                setSettingsSaved(false);
                settingsSuccessTimerRef.current = null;
              }, 1400);
              return;
            }
            setSettingsSaved(false);
            setStatusMsg(null);
            startTransition(async () => {
              const domains = domainsText
                .split(",")
                .map((d) => d.trim().toLowerCase())
                .filter(Boolean);
              const r1 = await updateSetting({
                key: "allowed_email_domains",
                value: domains,
              });
              const r2 = await updateSetting({
                key: "leaderboard_show_real_names",
                value: showRealNames,
              });
              const r3 = await updateSetting({
                key: "trash_retention_days",
                value: retentionDays,
              });
              const failed = [r1, r2, r3].find((r) => !r.ok);
              if (failed && !failed.ok) {
                setStatusMsg({ kind: "error", text: failed.message });
              } else {
                setAwaitingSettingsRender({
                  domains,
                  showRealNames,
                  retentionDays,
                });
                router.refresh();
              }
            });
          }}
          disabled={pending || awaitingSettingsRender !== null}
          aria-busy={pending || awaitingSettingsRender !== null}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#245A1F] px-5 py-2 text-xs font-semibold text-white hover:bg-[#3F7A2E] disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm cursor-pointer"
        >
          {pending || awaitingSettingsRender !== null ? (
            <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
          ) : settingsSaved ? (
            <Check className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
          ) : null}
          {pending || awaitingSettingsRender !== null
            ? "Saving…"
            : settingsSaved
              ? "Saved"
              : "Save Settings"}
        </button>
      </section>
    </div>
  );
}

type AuditLogView = {
  id: string;
  actor_id: string | null;
  actor_name?: string | null;
  actor_username?: string | null;
  action: string;
  target: string | null;
  details?: Record<string, unknown> | null;
  created_at: string;
};

const AUDIT_TIME_ZONE = "Asia/Manila";

/** Readable labels for the events the app records; anything else is humanized. */
const AUDIT_LABELS: Record<string, string> = {
  module_created: "Module created",
  module_updated: "Module edited",
  module_published: "Module published",
  module_unpublished: "Module unpublished",
  module_duplicated: "Module duplicated",
  module_trashed: "Module moved to Trash",
  modules_trashed: "Modules moved to Trash",
  module_restored: "Module restored",
  module_purged: "Module deleted forever",
  trash_emptied_expired: "Expired Trash emptied",
  section_restored: "Section restored",
  section_purged: "Section deleted forever",
  sections_purged: "Sections deleted forever",
  question_created: "Question added",
  question_updated: "Question edited",
  question_deleted: "Question deleted",
  question_hidden: "Question hidden",
  question_shown: "Question shown",
  flashcard_created: "Flashcard added",
  flashcard_updated: "Flashcard edited",
  flashcard_deleted: "Flashcard deleted",
  term_added: "Key term added",
  term_updated: "Key term edited",
  term_deleted: "Key term deleted",
  category_created: "Category added",
  category_updated: "Category renamed",
  category_deleted: "Category deleted",
  subject_created: "Subject added",
  subject_updated: "Subject renamed",
  subject_deleted: "Subject deleted",
  tag_created: "Tag added",
  tag_updated: "Tag renamed",
  tag_deleted: "Tag deleted",
  tags_merged: "Tags merged",
  challenge_created: "Challenge created",
  challenge_updated: "Challenge edited",
  challenge_timer_updated: "Challenge timer changed",
  challenge_paused: "Challenge paused",
  challenge_activated: "Challenge activated",
  challenge_deleted: "Challenge deleted",
  user_created: "Account created",
  user_deleted: "Account deleted",
  user_deactivated: "Account deactivated",
  user_reactivated: "Account reactivated",
  role_changed: "Role changed",
  password_reset_sent: "Password reset sent",
  password_changed: "Password changed",
  password_reset_completed: "Password reset completed",
  username_changed: "Username changed",
  account_deleted: "Account deleted by its owner",
  setting_updated: "Setting changed",
  rate_limited: "Rate limit triggered",
};

function auditLabel(action: string): string {
  if (AUDIT_LABELS[action]) return AUDIT_LABELS[action];
  const words = action.replaceAll("_", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

type AuditTone = "create" | "remove" | "security" | "neutral";

function auditTone(action: string): AuditTone {
  if (/(deleted|purged|trashed|deactivated|paused|hidden|emptied)/.test(action)) return "remove";
  if (/(rate_limited|password|role_changed|username_changed|account_deleted)/.test(action)) return "security";
  if (/(created|added|restored|published|activated|reactivated|duplicated|shown)/.test(action)) return "create";
  return "neutral";
}

const AUDIT_TONE_CLASS: Record<AuditTone, string> = {
  create: "bg-[#E6F0DF] text-[#245A1F]",
  remove: "bg-red-50 text-red-700",
  security: "bg-amber-50 text-amber-700",
  neutral: "bg-[#EEF3E9] text-[#4b6043]",
};

function AuditIcon({ action }: { action: string }) {
  const props = { className: "h-4 w-4", strokeWidth: 2, "aria-hidden": true as const };
  if (action === "rate_limited") return <ShieldAlert {...props} />;
  if (/^(module|modules|section|sections|trash)_/.test(action)) return <BookOpen {...props} />;
  if (action.startsWith("question_")) return <HelpCircle {...props} />;
  if (action.startsWith("flashcard_")) return <Layers {...props} />;
  if (action.startsWith("term_")) return <Tag {...props} />;
  if (/^(category|subject|tag|tags)_/.test(action)) return <Tags {...props} />;
  if (action.startsWith("challenge_")) return <Timer {...props} />;
  if (action.startsWith("site_theme")) return <Palette {...props} />;
  if (action.startsWith("setting_")) return <Settings {...props} />;
  if (/password/.test(action)) return <KeyRound {...props} />;
  if (/^(user|role|username|account)_/.test(action)) return <UserRound {...props} />;
  return <ClipboardList {...props} />;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** What the event was about, in words: a title or name from the details, else a readable target. */
function auditSubject(log: AuditLogView): string | null {
  const d = log.details ?? {};
  const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
  if (log.action === "tags_merged" && Array.isArray(d.merged)) {
    return `${(d.merged as unknown[]).map(String).join(", ")} → ${text(d.name) ?? "tag"}`;
  }
  if (log.action === "role_changed" && text(d.role)) return `New role: ${text(d.role)}`;
  if (log.action === "username_changed" && text(d.from) && text(d.to)) return `@${text(d.from)} → @${text(d.to)}`;
  if (log.action === "trash_emptied_expired" && typeof d.purged === "number") {
    return `${d.purged} module${d.purged === 1 ? "" : "s"}`;
  }
  if (Array.isArray(d.names) && d.names.length) return (d.names as unknown[]).map(String).join(", ");
  const named = text(d.title) ?? text(d.name) ?? text(d.prompt) ?? text(d.front);
  if (named) return named;
  if (log.target && !UUID_RE.test(log.target)) return log.target;
  return null;
}

function auditDayKey(iso: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: AUDIT_TIME_ZONE }).format(new Date(iso));
}

function auditDayLabel(dayKey: string, todayKey: string, yesterdayKey: string) {
  if (dayKey === todayKey) return "Today";
  if (dayKey === yesterdayKey) return "Yesterday";
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }).format(
    new Date(`${dayKey}T00:00:00Z`),
  );
}

function auditTime(iso: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: AUDIT_TIME_ZONE,
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function AdminAuditClient({ logs }: { logs: AuditLogView[] }) {
  // Read the clock once per mount ("Today" / "Yesterday" headings); renders stay pure.
  const [now] = useState(() => Date.now());
  const todayKey = auditDayKey(new Date(now).toISOString());
  const yesterdayKey = auditDayKey(new Date(now - 86_400_000).toISOString());

  const groups: { key: string; entries: AuditLogView[] }[] = [];
  for (const log of logs) {
    const key = auditDayKey(log.created_at);
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.entries.push(log);
    else groups.push({ key, entries: [log] });
  }

  return (
    <div className="space-y-5">
      <AdminWorkspaceTabs />

      <section className="min-w-0 rounded-3xl border border-[#ddead1] bg-white p-4 shadow-card sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <ClipboardList className="h-5 w-5 shrink-0 text-[#245A1F]" strokeWidth={2} aria-hidden="true" />
            <h2 className="text-base font-bold text-[#0F2E12] sm:text-lg">
              Security &amp; Content Audit Log
            </h2>
          </div>
          {logs.length > 0 && (
            <span className="text-[11px] font-medium text-[#606F49] sm:text-xs">
              Latest {logs.length} events · Philippine time
            </span>
          )}
        </div>
        <p className="mt-1 text-xs leading-relaxed text-[#606F49]">
          Who changed modules, questions, labels, challenges, accounts and settings, and when.
        </p>

        {logs.length === 0 ? (
          <p className="py-10 text-center text-xs text-[#606F49] sm:text-sm">
            No audit events recorded yet.
          </p>
        ) : (
          <div className="mt-4 space-y-5">
            {groups.map((group) => (
              <section key={group.key} aria-label={auditDayLabel(group.key, todayKey, yesterdayKey)}>
                <h3
                  suppressHydrationWarning
                  className="sticky top-[calc(var(--pq-header-h,56px)+4.5rem)] z-[1] -mx-1 bg-white/95 px-1 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-[#728359] backdrop-blur-sm lg:top-[calc(var(--pq-header-h,56px)+0.5rem)]"
                >
                  {auditDayLabel(group.key, todayKey, yesterdayKey)}
                </h3>
                <ul className="mt-1 divide-y divide-[#EEF3E9]">
                  {group.entries.map((log) => {
                    const subject = auditSubject(log);
                    const tone = auditTone(log.action);
                    const actor = log.actor_name
                      ? log.actor_username
                        ? `${log.actor_name} · @${log.actor_username}`
                        : log.actor_name
                      : log.actor_id
                        ? "Removed account"
                        : "System";
                    return (
                      <li key={log.id} className="flex min-w-0 items-start gap-3 py-3">
                        <span
                          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${AUDIT_TONE_CLASS[tone]}`}
                        >
                          <AuditIcon action={log.action} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <p className="min-w-0 truncate text-sm font-semibold text-[#0F2E12]">
                              {auditLabel(log.action)}
                            </p>
                            <time
                              dateTime={log.created_at}
                              className="shrink-0 text-[11px] tabular-nums text-[#728359]"
                            >
                              {auditTime(log.created_at)}
                            </time>
                          </div>
                          {subject && (
                            <p className="mt-0.5 truncate text-xs text-[#2F3E2B]" title={subject}>
                              {subject}
                            </p>
                          )}
                          <p className="mt-0.5 truncate text-[11px] text-[#606F49]" title={actor}>
                            by {actor}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

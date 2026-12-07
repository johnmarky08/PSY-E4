"use client";

import React, {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BarChart3,
  BookOpen,
  ChevronDown,
  Copy,
  Eye,
  EyeOff,
  Globe,
  Info,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { duplicateModule, setStatus, trashModule, trashModules } from "@/actions/modules";
import { AdminWorkspaceTabs } from "@/components/admin/AdminWorkspaceTabs";
import {
  ModuleDeleteProgress,
  waitForModuleDeleteCompletion,
} from "@/components/admin/ModuleDeleteProgress";
import {
  AnimatedContentSwap,
  CountUp,
  GlidingTabs,
} from "@/components/ui/MotionPrimitives";
import { invalidateRenderedRoutes } from "@/components/ui/NavigationFeedback";
import type {
  AdminModuleCardItem,
  AdminWorkspacePayload,
} from "@/lib/data/admin-loader";
import {
  getPreviewModuleMutations,
  getPreviewUploadedModules,
  MODULES_MUTATED_EVENT,
  setPreviewCatalogModuleStatus,
  trashPreviewCatalogModule,
} from "@/lib/preview-store";
import { dialog } from "@/components/ui/Dialog";

const noopSub = () => () => {};
function useHydrated() {
  return useSyncExternalStore(
    noopSub,
    () => true,
    () => false,
  );
}

export function AdminModulesClient({
  data,
  showOverviewStats = false,
}: {
  data: AdminWorkspacePayload;
  showOverviewStats?: boolean;
}) {
  const hydrated = useHydrated();
  const router = useRouter();
  const [modules, setModules] = useState<AdminModuleCardItem[]>(data.modules);
  const [mutationTick, setMutationTick] = useState(0);
  const [search, setSearch] = useState("");
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft">(
    "all",
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [completedDeleteId, setCompletedDeleteId] = useState<string | null>(null);
  const [selectedModuleIds, setSelectedModuleIds] = useState<string[]>([]);
  const [bulkDeletingIds, setBulkDeletingIds] = useState<string[]>([]);
  const [bulkCompletedIds, setBulkCompletedIds] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const [prevServerModules, setPrevServerModules] = useState(data.modules);
  if (prevServerModules !== data.modules) {
    setPrevServerModules(data.modules);
    setModules(data.modules);
  }

  useEffect(() => {
    const onMutated = () => setMutationTick((t) => t + 1);
    window.addEventListener(MODULES_MUTATED_EVENT, onMutated);
    window.addEventListener("storage", onMutated);
    return () => {
      window.removeEventListener(MODULES_MUTATED_EVENT, onMutated);
      window.removeEventListener("storage", onMutated);
    };
  }, []);

  const previewUploadedCards = useMemo<AdminModuleCardItem[]>(() => {
    void mutationTick;
    if (!data.isPreviewMode || !hydrated) return [];
    return getPreviewUploadedModules().map((u) => ({
      id: u.id,
      slug: u.slug,
      title: u.title,
      subject: u.subjectName,
      status: u.status,
      sectionCount: u.sections.length,
      autoQuizItemCount: u.terms.length * 3,
      updated_at: u.created_at,
      editingBy: null,
    }));
  }, [data.isPreviewMode, hydrated, mutationTick]);

  const allModules = useMemo(() => {
    void mutationTick;
    const uploadedIds = new Set(previewUploadedCards.map((u) => u.id));
    const combined = [
      ...previewUploadedCards,
      ...modules.filter((m) => !uploadedIds.has(m.id)),
    ];

    if (!data.isPreviewMode || !hydrated) return combined;

    const mut = getPreviewModuleMutations();
    return combined
      .filter(
        (m) =>
          !mut.trashedIds.includes(m.id) && !mut.purgedIds.includes(m.id),
      )
      .map((m) => {
        const edit = mut.editsById[m.id];
        const statusOverride = mut.statusById[m.id];
        return {
          ...m,
          ...(edit?.title ? { title: edit.title } : {}),
          ...(edit?.sectionCount !== undefined
            ? { sectionCount: edit.sectionCount }
            : {}),
          ...(statusOverride ? { status: statusOverride } : {}),
        };
      });
  }, [data.isPreviewMode, hydrated, modules, mutationTick, previewUploadedCards]);

  const filteredModules = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allModules.filter((m) => {
      if (statusFilter !== "all" && m.status !== statusFilter) return false;
      if (q) {
        const hay = `${m.title} ${m.subject ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allModules, search, statusFilter]);

  function handleToggleStatus(mod: AdminModuleCardItem) {
    const nextStatus = mod.status === "published" ? "draft" : "published";
    setErrorMsg(null);
    setBusyId(mod.id);

    startTransition(async () => {
      if (data.isPreviewMode) {
        setPreviewCatalogModuleStatus(mod.id, nextStatus);
        invalidateRenderedRoutes();
        setMutationTick((t) => t + 1);
        setModules((prev) =>
          prev.map((m) => (m.id === mod.id ? { ...m, status: nextStatus } : m)),
        );
        setBusyId(null);
        return;
      }

      const res = await setStatus({ moduleId: mod.id, status: nextStatus });
      setBusyId(null);
      if (!res.ok) {
        setErrorMsg(res.message);
        return;
      }
      setModules((prev) =>
        prev.map((m) => (m.id === mod.id ? { ...m, status: nextStatus } : m)),
      );
      invalidateRenderedRoutes();
      router.refresh();
    });
  }

  async function handleTrash(mod: AdminModuleCardItem) {
    const ok = await dialog.confirm({
      title: "Move Module to Trash?",
      message: `"${mod.title}" will be hidden from students. You can restore it from Trash until the retention window ends.`,
      confirmLabel: "Move to Trash",
      tone: "warning",
    });
    if (!ok) return;
    setErrorMsg(null);
    setBusyId(mod.id);
    setDeletingId(mod.id);
    setCompletedDeleteId(null);

    startTransition(async () => {
      try {
        if (data.isPreviewMode) {
          setCompletedDeleteId(mod.id);
          await waitForModuleDeleteCompletion();
          trashPreviewCatalogModule(mod.id);
          invalidateRenderedRoutes();
          setMutationTick((t) => t + 1);
          setModules((prev) => prev.filter((m) => m.id !== mod.id));
          setSelectedModuleIds((prev) => prev.filter((id) => id !== mod.id));
          return;
        }

        const res = await trashModule(mod.id);
        if (!res.ok) {
          setErrorMsg(res.message);
          return;
        }

        setCompletedDeleteId(mod.id);
        await waitForModuleDeleteCompletion();
        setModules((prev) => prev.filter((m) => m.id !== mod.id));
        setSelectedModuleIds((prev) => prev.filter((id) => id !== mod.id));
        invalidateRenderedRoutes();
        router.refresh();
      } catch {
        setErrorMsg("Could not move this module to the trash. Please try again.");
      } finally {
        setBusyId(null);
        setDeletingId(null);
        setCompletedDeleteId(null);
      }
    });
  }

  async function handleBulkTrash() {
    const targets = allModules.filter((module) => selectedModuleIds.includes(module.id));
    if (targets.length === 0) return;
    const names = targets.slice(0, 3).map((module) => `“${module.title}”`).join(", ");
    const more = targets.length > 3 ? ` and ${targets.length - 3} more` : "";
    const ok = await dialog.confirm({
      title: `Move ${targets.length} Module${targets.length === 1 ? "" : "s"} to Trash?`,
      message: `${names}${more} will be hidden from students. You can restore them from Trash until the retention window ends.`,
      confirmLabel: `Move ${targets.length} to Trash`,
      tone: "warning",
    });
    if (!ok) return;

    setErrorMsg(null);
    const ids = targets.map((module) => module.id);
    setBulkDeletingIds(ids);
    setBulkCompletedIds([]);

    startTransition(async () => {
      try {
        if (data.isPreviewMode) {
          setBulkCompletedIds(ids);
          await waitForModuleDeleteCompletion();
          for (const id of ids) trashPreviewCatalogModule(id);
          setModules((current) => current.filter((module) => !ids.includes(module.id)));
          setSelectedModuleIds((current) => current.filter((id) => !ids.includes(id)));
          invalidateRenderedRoutes();
          setMutationTick((tick) => tick + 1);
          return;
        }

        const result = await trashModules(ids);
        if (!result.ok) {
          setErrorMsg(result.message);
          return;
        }
        setBulkCompletedIds(ids);
        await waitForModuleDeleteCompletion();
        setModules((current) => current.filter((module) => !ids.includes(module.id)));
        setSelectedModuleIds((current) => current.filter((id) => !ids.includes(id)));
        invalidateRenderedRoutes();
        router.refresh();
      } catch {
        setErrorMsg("Could not move the selected modules to Trash. Please try again.");
      } finally {
        setBulkDeletingIds([]);
        setBulkCompletedIds([]);
      }
    });
  }

  function handleDuplicate(mod: AdminModuleCardItem) {
    if (data.isPreviewMode) {
      const cloneId = crypto.randomUUID();
      setModules((prev) => [
        {
          ...mod,
          id: cloneId,
          slug: `${mod.slug}-copy`,
          title: `${mod.title} (copy)`,
          status: "draft",
        },
        ...prev,
      ]);
      invalidateRenderedRoutes();
      return;
    }

    setErrorMsg(null);
    setBusyId(mod.id);
    startTransition(async () => {
      const res = await duplicateModule(mod.id);
      setBusyId(null);
      if (!res.ok) {
        setErrorMsg(res.message);
        return;
      }
      invalidateRenderedRoutes();
      router.push(`/admin/modules/${res.data.id}/edit`);
    });
  }

  const selectedCount = allModules.filter((module) => selectedModuleIds.includes(module.id)).length;
  const allVisibleSelected =
    filteredModules.length > 0 && filteredModules.every((module) => selectedModuleIds.includes(module.id));

  const publishedCount = allModules.filter(
    (m) => m.status === "published",
  ).length;
  const draftCount = allModules.filter((m) => m.status === "draft").length;

  return (
    <div data-pq-content-management="" className="space-y-4">
      <AdminWorkspaceTabs showNewModuleButton />

      {/* OVERVIEW METRICS BAR (when on /admin) */}
      {showOverviewStats && (
        <div data-sr="up" suppressHydrationWarning className="hidden grid-cols-2 gap-3 sm:grid sm:grid-cols-4">
          {[
            { label: "Published", value: publishedCount },
            { label: "Drafts", value: draftCount },
            { label: "Students & Staff", value: data.overview.users },
            {
              label: "Attempts This Week",
              value: data.overview.attemptsThisWeek,
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-[#ddead1] bg-white p-4 shadow-news"
            >
              <CountUp
                value={stat.value}
                className="text-xl font-bold text-[#0F2E12] sm:text-2xl"
              />
              <p className="mt-0.5 text-xs font-medium text-[#606F49]">
                {stat.label}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* PUBLISHING NOTICE CALLOUT */}
      <div
        data-sr="up" suppressHydrationWarning
        className="flex items-start gap-2.5 rounded-2xl border border-[#c7ddb5] bg-[#EFF6E8] px-3 py-3 text-xs leading-relaxed text-[#0F2E12] shadow-news sm:rounded-none sm:border-0 sm:bg-transparent sm:px-2 sm:py-2 sm:shadow-none sm:text-sm"
      >
        <Info
          className="mt-0.5 h-4 w-4 shrink-0 text-[#245A1F]"
          strokeWidth={2}
          aria-hidden="true"
        />
        <span>
          Published changes and deletions immediately update the student
          library, flashcards, and quizzes. Drafts remain hidden from the
          student view.
        </span>
      </div>

      {/* Compact collapsed filters on mobile; full search and status tabs stay visible above sm. */}
      <div
        data-sr="up" suppressHydrationWarning
        className="pq-sticky-search rounded-2xl border border-[#ddead1] bg-white/95 p-2.5 shadow-news backdrop-blur-md sm:flex sm:items-center sm:justify-between sm:gap-2.5 sm:p-3"
      >
        <button
          type="button"
          aria-expanded={showMobileFilters}
          aria-controls="pq-admin-module-filters"
          onClick={() => setShowMobileFilters((open) => !open)}
          className="flex min-h-9 w-full items-center justify-between gap-2 rounded-xl px-1 text-left text-xs font-semibold text-[#0F2E12] sm:hidden"
        >
          <span className="inline-flex items-center gap-2">
            <Search className="h-4 w-4 text-[#245A1F]" aria-hidden="true" />
            Search and Filter Modules
          </span>
          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#606F49]">
            {filteredModules.length} shown
            <ChevronDown
              className={`h-4 w-4 transition-transform ${showMobileFilters ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
          </span>
        </button>

        <div
          id="pq-admin-module-filters"
          className={`${showMobileFilters ? "flex" : "hidden"} flex-col gap-2.5 pt-2 sm:flex sm:flex-row sm:items-center sm:pt-0`}
        >
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#245A1F]"
              strokeWidth={2}
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search modules by title or subject..."
              className="min-h-10 w-full rounded-xl border border-[#c7ddb5] bg-[#FAFDF8] py-2 pl-10 pr-3.5 text-xs text-[#0F2E12] placeholder:text-[#606F49] focus:border-[#245A1F] focus:bg-white focus:outline-none sm:text-sm"
            />
          </div>

          <GlidingTabs
            ariaLabel="Filter modules by status"
            size="sm"
            variant="light"
            items={[
              { id: "all" as const, label: "All", badge: allModules.length },
              {
                id: "published" as const,
                label: "Published",
                badge: publishedCount,
              },
              { id: "draft" as const, label: "Drafts", badge: draftCount },
            ]}
            value={statusFilter}
            onChange={setStatusFilter}
          />
        </div>
      </div>

      <div data-sr="up" suppressHydrationWarning className="hidden flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#ddead1] bg-white px-4 py-3 shadow-news sm:flex">
        <label className="inline-flex min-h-8 items-center gap-2 text-xs font-semibold text-[#0F2E12]">
          <input
            type="checkbox"
            checked={allVisibleSelected}
            disabled={pending || filteredModules.length === 0}
            onChange={(event) => {
              const visibleIds = filteredModules.map((module) => module.id);
              setSelectedModuleIds((current) => event.target.checked
                ? Array.from(new Set([...current, ...visibleIds]))
                : current.filter((id) => !visibleIds.includes(id)));
            }}
            aria-label="Select all visible modules"
            className="h-4 w-4 rounded accent-[#245A1F]"
          />
          Select visible modules <span className="font-normal text-[#606F49]">({filteredModules.length})</span>
        </label>
        <div className="flex flex-wrap items-center gap-2">
          {selectedCount > 0 && <span className="text-xs font-semibold text-[#606F49]">{selectedCount} selected</span>}
          {selectedCount > 0 && (
            <button
              type="button"
              disabled={pending}
              onClick={() => void handleBulkTrash()}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-red-700 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-red-800 disabled:cursor-wait disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Move Selected to Trash
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800 sm:text-sm"
        >
          <AlertCircle
            className="h-4 w-4 shrink-0"
            strokeWidth={2}
            aria-hidden="true"
          />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* MODULE CARDS LIST */}
      <AnimatedContentSwap
        swapKey={`${statusFilter}:${search.trim()}:${filteredModules.length}`}
        direction="fade"
      >
        {filteredModules.length === 0 ? (
          <div className="rounded-3xl border border-[#ddead1] bg-white p-10 text-center shadow-card">
            <p className="text-sm font-bold text-[#0F2E12]">
              No Modules Match Your Filter
            </p>
            <p className="mt-1 text-xs text-[#606F49]">
              Create a new module from scratch to add sections and key terms.
            </p>
            <Link
              href="/admin/modules/new"
              className="mt-4 inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#245A1F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3F7A2E] cursor-pointer"
            >
              <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              <span>New Module</span>
            </Link>
          </div>
        ) : (
          <div data-sr-group suppressHydrationWarning data-sr-stagger="60" className="space-y-3.5 pt-2">
            {filteredModules.map((mod, idx) => {
              const isBusy = pending && busyId === mod.id;
              const isBulkDeleting = bulkDeletingIds.includes(mod.id);
              const isDeleting = deletingId === mod.id || isBulkDeleting;
              const isDeleteComplete = completedDeleteId === mod.id || bulkCompletedIds.includes(mod.id);
              const isPublished = mod.status === "published";
              return (
                <article
                  key={mod.id}
                  data-sr-item suppressHydrationWarning
                  aria-busy={isDeleting}
                  className={`${idx > 0 ? "pq-search-anchor " : ""}rounded-2xl border border-[#ddead1] bg-white p-3 shadow-card transition-shadow hover:shadow-lg sm:rounded-3xl sm:p-6 ${isDeleting ? "pq-module-delete-pending" : ""}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-1 items-start gap-2.5 sm:gap-3.5">
                      <input
                        type="checkbox"
                        checked={selectedModuleIds.includes(mod.id)}
                        disabled={pending || isDeleting}
                        onChange={() => setSelectedModuleIds((current) => current.includes(mod.id)
                          ? current.filter((id) => id !== mod.id)
                          : [...current, mod.id])}
                        aria-label={`Select ${mod.title}`}
                        className="hidden h-4 w-4 shrink-0 rounded accent-[#245A1F] sm:mt-3 sm:block"
                      />
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#E8F1E3] text-[#245A1F] sm:h-10 sm:w-10 sm:rounded-xl">
                        <BookOpen
                          className="h-4 w-4 sm:h-5 sm:w-5"
                          strokeWidth={1.9}
                          aria-hidden="true"
                        />
                      </span>

                      <div className="min-w-0 flex-1">
                        <h2 className="break-words text-sm font-bold leading-snug text-[#0F2E12] [overflow-wrap:anywhere] sm:text-lg">
                          {mod.title}
                        </h2>
                        <p className="mt-1 break-words text-[11px] leading-relaxed text-[#606F49] sm:text-sm">
                          {mod.subject ?? "General Psychology"} ·{" "}
                          {mod.sectionCount}{" "}
                          {mod.sectionCount === 1 ? "section" : "sections"} ·{" "}
                          {mod.autoQuizItemCount} automatic quiz items
                          {mod.editingBy ? ` · Editing: ${mod.editingBy}` : ""}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold sm:px-3 sm:py-1 sm:text-xs ${
                        isPublished
                          ? "bg-[#E6F0DF] text-[#245A1F]"
                          : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      {isPublished ? "Published" : "Draft"}
                    </span>
                  </div>

                  {/* Action Row */}
                  {/* Phones: a 2×2 grid (Edit, Preview / Publish, Trash) so each button gets half the card. */}
                  <div className="mt-3 grid grid-cols-2 items-center gap-2 border-t border-[#EEF3E9] pt-3 sm:mt-4 sm:flex sm:flex-wrap sm:border-t-0 sm:pt-0">
                    <Link
                      href={`/admin/modules/${mod.id}/edit`}
                      className="inline-flex min-h-10 min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#c7ddb5] bg-white px-2 py-1.5 text-xs font-semibold text-[#0F2E12] transition-colors hover:bg-[#DCEBCA] sm:min-h-9 sm:px-3.5 cursor-pointer"
                    >
                      <Pencil
                        className="h-3.5 w-3.5 text-[#245A1F]"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                      <span>Edit</span>
                    </Link>

                    <Link
                      href={`/admin/modules/${mod.id}/preview`}
                      className="inline-flex min-h-10 min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#c7ddb5] bg-white px-2 py-1.5 text-xs font-semibold text-[#0F2E12] transition-colors hover:bg-[#DCEBCA] sm:min-h-9 sm:px-3.5 cursor-pointer"
                    >
                      <Eye
                        className="h-3.5 w-3.5 text-[#245A1F]"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                      <span>Preview</span>
                    </Link>

                    <button
                      type="button"
                      disabled={pending || isBusy || isDeleting}
                      onClick={() => handleToggleStatus(mod)}
                      className={`inline-flex min-h-10 min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-2 py-1.5 text-xs font-semibold transition-colors cursor-pointer sm:min-h-9 sm:px-3.5 ${
                        isPublished
                          ? "border-[#e2e8dd] bg-[#F8FAF6] text-[#0F2E12] hover:bg-[#EEF3E9]"
                          : "border-[#245A1F] bg-[#245A1F] text-white hover:bg-[#3F7A2E]"
                      }`}
                    >
                      {isBusy ? (
                        <Loader2
                          className="h-3.5 w-3.5 shrink-0 animate-spin"
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                      ) : isPublished ? (
                        <EyeOff className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                      ) : (
                        <Globe className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                      )}
                      <span className="truncate">{isPublished ? "Unpublish" : "Publish"}</span>
                    </button>

                    <Link
                      href={`/admin/modules/${mod.id}/report`}
                      aria-label={`Analytics report for ${mod.title}`}
                      className="hidden min-h-8 items-center justify-center gap-1 rounded-xl border border-[#ddead1] bg-[#F8FAF6] px-2 py-1 text-[10px] font-semibold text-[#4b6043] transition-colors hover:bg-[#DCEBCA] sm:inline-flex sm:min-h-9 sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-xs cursor-pointer"
                    >
                      <BarChart3
                        className="h-3.5 w-3.5"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                      <span>Report</span>
                    </Link>

                    <button
                      type="button"
                      disabled={pending || isBusy || isDeleting}
                      aria-label={`Duplicate ${mod.title}`}
                      onClick={() => handleDuplicate(mod)}
                      className="hidden min-h-8 items-center justify-center gap-1 rounded-xl border border-[#ddead1] bg-[#F8FAF6] px-2 py-1 text-[10px] font-semibold text-[#4b6043] transition-colors hover:bg-[#DCEBCA] sm:inline-flex sm:min-h-9 sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-xs cursor-pointer"
                    >
                      <Copy
                        className="h-3.5 w-3.5"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                      <span>Copy</span>
                    </button>

                    <button
                      type="button"
                      disabled={pending || isBusy || isDeleting}
                      aria-label={`Move ${mod.title} to trash`}
                      onClick={() => void handleTrash(mod)}
                      className="inline-flex min-h-10 min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-red-200/80 bg-red-50/75 px-2 text-xs font-semibold text-red-700 transition-all active:scale-[0.96] hover:border-red-300 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer sm:ml-auto sm:h-9 sm:min-h-0 sm:w-9 sm:shrink-0 sm:px-0"
                    >
                      <Trash2
                        className="h-4 w-4 shrink-0"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                      <span className="sm:hidden">Trash</span>
                    </button>
                  </div>
                  {isDeleting && (
                    <ModuleDeleteProgress
                      label="Moving module to trash…"
                      complete={isDeleteComplete}
                    />
                  )}
                </article>
              );
            })}
          </div>
        )}
      </AnimatedContentSwap>
    </div>
  );
}

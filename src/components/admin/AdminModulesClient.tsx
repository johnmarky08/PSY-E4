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
  Copy,
  Eye,
  Info,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { duplicateModule, setStatus, trashModule } from "@/actions/modules";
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
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft">(
    "all",
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [completedDeleteId, setCompletedDeleteId] = useState<string | null>(null);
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

  const publishedCount = allModules.filter(
    (m) => m.status === "published",
  ).length;
  const draftCount = allModules.filter((m) => m.status === "draft").length;

  return (
    <div className="space-y-4">
      <AdminWorkspaceTabs />

      {/* OVERVIEW METRICS BAR (when on /admin) */}
      {showOverviewStats && (
        <div data-sr="up" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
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
        data-sr="up"
        className="flex items-start gap-2.5 rounded-2xl border border-[#b3cf99] bg-[#E6F0DF] px-4 py-3.5 text-xs leading-relaxed text-[#0F2E12] sm:text-sm"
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

      {/* STICKY SEARCH & GLIDING STATUS FILTER BAR */}
      <div
        data-sr="up"
        className="pq-sticky-search flex flex-col gap-2.5 rounded-2xl border border-[#ddead1] bg-white/95 p-3 shadow-news backdrop-blur-md sm:flex-row sm:items-center sm:justify-between"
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
              href="/admin/modules/new?mode=blank"
              className="mt-4 inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#245A1F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3F7A2E]"
            >
              <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              <span>New Module</span>
            </Link>
          </div>
        ) : (
          <div data-sr-group data-sr-stagger="60" className="space-y-3.5 pt-2">
            {filteredModules.map((mod, idx) => {
              const isBusy = pending && busyId === mod.id;
              const isDeleting = deletingId === mod.id;
              const isDeleteComplete = completedDeleteId === mod.id;
              const isPublished = mod.status === "published";
              return (
                <article
                  key={mod.id}
                  data-sr-item
                  aria-busy={isDeleting}
                  className={`${idx > 0 ? "pq-search-snap-target " : ""}rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card transition-shadow hover:shadow-lg sm:p-6 ${isDeleting ? "pq-module-delete-pending" : ""}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-1 items-start gap-3.5">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E8F1E3] text-[#245A1F]">
                        <BookOpen
                          className="h-5 w-5"
                          strokeWidth={1.9}
                          aria-hidden="true"
                        />
                      </span>

                      <div className="min-w-0 flex-1">
                        <h2 className="break-words text-base font-bold leading-snug text-[#0F2E12] sm:text-lg">
                          {mod.title}
                        </h2>
                        <p className="mt-1 text-xs leading-relaxed text-[#606F49] sm:text-sm">
                          {mod.subject ?? "General Psychology"} ·{" "}
                          {mod.sectionCount}{" "}
                          {mod.sectionCount === 1 ? "section" : "sections"} ·{" "}
                          {mod.autoQuizItemCount} automatic quiz items
                          {mod.editingBy ? ` · Editing: ${mod.editingBy}` : ""}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                        isPublished
                          ? "bg-[#E6F0DF] text-[#245A1F]"
                          : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      {isPublished ? "Published" : "Draft"}
                    </span>
                  </div>

                  {/* Action Row */}
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <Link
                      href={`/admin/modules/${mod.id}/edit`}
                      className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-[#c7ddb5] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0F2E12] transition-colors hover:bg-[#EEF3E9]"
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
                      className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-[#c7ddb5] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0F2E12] transition-colors hover:bg-[#EEF3E9]"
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
                      disabled={isBusy || isDeleting}
                      onClick={() => handleToggleStatus(mod)}
                      className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        isPublished
                          ? "border-[#e2e8dd] bg-[#F8FAF6] text-[#0F2E12] hover:bg-[#EEF3E9]"
                          : "border-[#245A1F] bg-[#245A1F] text-white hover:bg-[#3F7A2E]"
                      }`}
                    >
                      {isBusy && (
                        <Loader2
                          className="h-3.5 w-3.5 animate-spin"
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                      )}
                      <span>{isPublished ? "Unpublish" : "Publish"}</span>
                    </button>

                    <Link
                      href={`/admin/modules/${mod.id}/report`}
                      aria-label={`Analytics report for ${mod.title}`}
                      className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-[#ddead1] bg-[#F8FAF6] px-3 py-1.5 text-xs font-semibold text-[#4b6043] transition-colors hover:bg-[#EEF3E9]"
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
                      disabled={isBusy || isDeleting}
                      aria-label={`Duplicate ${mod.title}`}
                      onClick={() => handleDuplicate(mod)}
                      className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-[#ddead1] bg-[#F8FAF6] px-3 py-1.5 text-xs font-semibold text-[#4b6043] transition-colors hover:bg-[#EEF3E9] cursor-pointer"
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
                      disabled={isBusy || isDeleting}
                      aria-label={`Move ${mod.title} to trash`}
                      onClick={() => void handleTrash(mod)}
                      className="ml-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-red-200/80 bg-red-50/75 text-red-700 transition-all active:scale-[0.96] hover:border-red-300 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                    >
                      <Trash2
                        className="h-4 w-4"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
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

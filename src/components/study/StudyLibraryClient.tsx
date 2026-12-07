"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  FileText,
  Loader2,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { AnimatedSelect } from "@/components/ui/AnimatedSelect";
import {
  SkeletonBlock,
  SkeletonTrackRunner,
} from "@/components/ui/AnimatedSkeleton";
import {
  AnimatedContentSwap,
  BlurText,
  CountUp,
  GlidingTabs,
} from "@/components/ui/MotionPrimitives";
import { notifyWorking } from "@/components/ui/NavigationFeedback";
import type { StudyLibraryItem, StudyLibraryPayload } from "@/lib/data/study";
import {
  getPreviewModuleMutations,
  getPreviewUploadedModules,
  isPreviewModuleHiddenFromStudents,
  MODULES_MUTATED_EVENT,
} from "@/lib/preview-store";
import type { DifficultyLevel } from "@/types/db";
import { SnippetText } from "./SnippetText";
import { StudyModuleCard } from "./StudyModuleCard";

export type StudyFilterState = {
  q: string;
  category: string;
  subject: string;
  tag: string;
  difficulty: string;
  sort: "newest" | "az";
};

const LEVEL_OPTIONS: { value: DifficultyLevel; label: string }[] = [
  { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" },
  { value: "advanced", label: "Advanced" },
];

const SORT_TABS = [
  { id: "newest" as const, label: "Newest" },
  { id: "az" as const, label: "A to Z" },
];

const noopSub = () => () => {};
function useHydrated() {
  return useSyncExternalStore(
    noopSub,
    () => true,
    () => false,
  );
}

function ModuleResultsSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label="Loading module results"
      className="grid grid-cols-1 gap-5 pt-1 sm:gap-6 md:grid-cols-2 xl:grid-cols-3"
    >
      {[0, 1, 2].map((index) => (
        <div
          key={index}
          className="pq-skeleton-idle-card overflow-hidden rounded-3xl border border-[#ddead1] bg-white shadow-news"
          style={{ "--sk-delay": `${index * 120}ms` } as React.CSSProperties}
        >
          <SkeletonBlock delayMs={index * 80} className="h-24 w-full sm:h-28" />
          <div className="space-y-3 p-5">
            <SkeletonBlock delayMs={index * 80 + 40} className="h-3.5 w-28 rounded" />
            <SkeletonBlock delayMs={index * 80 + 70} motion="stretch" className="h-6 w-4/5 rounded-lg" />
            <SkeletonBlock delayMs={index * 80 + 100} className="h-4 w-full rounded" />
            <SkeletonBlock delayMs={index * 80 + 130} className="h-4 w-3/4 rounded" />
            <SkeletonTrackRunner delayMs={index * 100} />
          </div>
        </div>
      ))}
      <span className="sr-only">Loading modules…</span>
    </div>
  );
}

export function StudyLibraryClient({
  data,
  initialFilters,
}: {
  data: StudyLibraryPayload;
  initialFilters: StudyFilterState;
}) {
  const hydrated = useHydrated();
  const router = useRouter();
  const pathname = usePathname() || "/study";
  const [isPending, startTransition] = useTransition();
  const [searchText, setSearchText] = useState(initialFilters.q);
  const [optimisticPatch, setOptimisticPatch] =
    useState<Partial<StudyFilterState> | null>(null);
  const [searchPinned, setSearchPinned] = useState(false);
  const [mobileSearchExpanded, setMobileSearchExpanded] = useState(() =>
    Boolean(initialFilters.q.trim()),
  );
  const [mobileFiltersExpanded, setMobileFiltersExpanded] = useState(() =>
    Boolean(
      initialFilters.category ||
        initialFilters.subject ||
        initialFilters.tag ||
        initialFilters.difficulty ||
        initialFilters.sort !== "newest",
    ),
  );

  const activeFilters = useMemo<StudyFilterState>(
    () =>
      isPending && optimisticPatch
        ? { ...initialFilters, ...optimisticPatch }
        : initialFilters,
    [initialFilters, isPending, optimisticPatch],
  );
  const isSearchResultsPending = isPending && optimisticPatch?.q !== undefined;
  const isModuleResultsPending =
    isPending &&
    (optimisticPatch?.q !== undefined ||
      optimisticPatch?.category !== undefined ||
      optimisticPatch?.subject !== undefined ||
      optimisticPatch?.tag !== undefined ||
      optimisticPatch?.difficulty !== undefined);

  useEffect(() => {
    if (typeof window === "undefined") return;

    let frame = 0;
    const syncPinnedState = () => {
      frame = 0;
      const nextPinned = window.scrollY > 140;
      setSearchPinned((current) => current === nextPinned ? current : nextPinned);
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(syncPinnedState);
    };

    syncPinnedState();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  const applyFilters = useCallback(
    (patch: Partial<StudyFilterState>, workingLabel?: string) => {
      const next: StudyFilterState = { ...initialFilters, ...patch };
      setOptimisticPatch(patch);
      if (workingLabel) notifyWorking(workingLabel);
      const params = new URLSearchParams();
      if (next.q.trim()) params.set("q", next.q.trim());
      if (next.category) params.set("category", next.category);
      if (next.subject) params.set("subject", next.subject);
      if (next.tag) params.set("tag", next.tag);
      if (next.difficulty) params.set("difficulty", next.difficulty);
      if (next.sort === "az") params.set("sort", "az");

      const qs = params.toString();
      startTransition(() => {
        router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
      });
    },
    [initialFilters, pathname, router],
  );

  // Debounce live search typing so module titles & section text filter smoothly
  useEffect(() => {
    const trimmed = searchText.trim();
    if (trimmed === initialFilters.q.trim()) return;
    const timer = window.setTimeout(() => {
      applyFilters({ q: trimmed });
    }, 280);
    return () => window.clearTimeout(timer);
  }, [searchText, initialFilters.q, applyFilters]);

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

  // Merge published custom uploaded modules & apply live module edits/deletions in preview mode
  const combinedModules = useMemo<StudyLibraryItem[]>(() => {
    void mutationTick;
    if (!data.isPreviewMode || !hydrated) return data.modules;
    const mut = getPreviewModuleMutations();

    const baseFiltered = data.modules
      .filter((m) => !isPreviewModuleHiddenFromStudents(m.id))
      .map((m) => {
        const edit = mut.editsById[m.id];
        if (!edit) return m;
        return {
          ...m,
          ...(edit.title ? { title: edit.title } : {}),
          ...(edit.subtitle !== undefined ? { subtitle: edit.subtitle } : {}),
          ...(edit.sections ? { sectionCount: edit.sections.length } : {}),
        };
      });

    const uploaded = getPreviewUploadedModules().filter(
      (u) => u.status === "published" && !isPreviewModuleHiddenFromStudents(u.id),
    );
    if (uploaded.length === 0) return baseFiltered;

    const q = initialFilters.q.trim().toLowerCase();
    const mapped: StudyLibraryItem[] = uploaded
      .filter((u) => {
        if (
          initialFilters.difficulty &&
          u.difficulty !== initialFilters.difficulty
        ) {
          return false;
        }
        if (q) {
          const hay = `${u.title} ${u.subtitle ?? ""} ${u.subjectName}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .map((u) => ({
        id: u.id,
        slug: u.slug,
        title: u.title,
        subtitle: u.subtitle,
        difficulty: u.difficulty,
        year_levels: u.year_levels,
        exam_periods: u.exam_periods,
        cover_path: null,
        status: "published" as const,
        published_at: u.created_at,
        subject: {
          id: "sub-uploaded",
          name: u.subjectName,
          category: {
            id: "cat-uploaded",
            name: u.categoryName,
            slug: "uploaded-category",
          },
        },
        tags: u.tags.map((t, idx) => ({
          id: `up-tag-${idx}`,
          name: t,
          slug: t.toLowerCase().replace(/\s+/g, "-"),
        })),
        progress: { percent: 0, last_section_id: null, completed_at: null },
        sectionCount: u.sections.length,
      }));

    const merged = [...mapped, ...baseFiltered];
    if (initialFilters.sort === "az") {
      return [...merged].sort((a, b) => a.title.localeCompare(b.title));
    }
    return merged;
  }, [data.isPreviewMode, data.modules, hydrated, initialFilters, mutationTick]);

  const selectedCategoryObj = data.categories.find(
    (c) => c.slug === initialFilters.category,
  );
  const visibleSubjects = selectedCategoryObj
    ? data.subjects.filter((s) => s.category_id === selectedCategoryObj.id)
    : data.subjects;
  const activeTaxonomyFilterCount =
    [
      activeFilters.category,
      activeFilters.subject,
      activeFilters.tag,
      activeFilters.difficulty,
    ].filter(Boolean).length + (activeFilters.sort !== "newest" ? 1 : 0);

  const hasActiveFilters = Boolean(
    searchText.trim() ||
      initialFilters.q ||
      initialFilters.category ||
      initialFilters.subject ||
      initialFilters.tag ||
      initialFilters.difficulty ||
      initialFilters.sort !== "newest",
  );

  const filterSignature = [
    initialFilters.q,
    initialFilters.category,
    initialFilters.subject,
    initialFilters.tag,
    initialFilters.difficulty,
    initialFilters.sort,
    combinedModules.length,
  ].join("|");

  const handleClearFilters = () => {
    setSearchText("");
    setOptimisticPatch({
      q: "",
      category: "",
      subject: "",
      tag: "",
      difficulty: "",
      sort: "newest",
    });
    notifyWorking("Clearing filters…");
    startTransition(() => {
      router.replace(pathname, { scroll: false });
    });
  };

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* STICKY STUDY SEARCH + CATEGORIES, SUBJECTS, TAGS & LEVELS BAR */}
      <div
        data-sr="up" suppressHydrationWarning
        className={`pq-sticky-search rounded-2xl border p-3 backdrop-blur-md transition-all duration-220 sm:rounded-3xl sm:p-4 ${
          searchPinned
            ? "border-[#95bb72] bg-white/95 shadow-adjusted"
            : "border-[#ddead1] bg-[#F8FAF6]/95 shadow-news"
        }`}
      >
        {/* Mobile-only accordions keep search and filters compact until needed. */}
        <div className="grid grid-cols-2 gap-2 md:hidden">
          <button
            type="button"
            aria-expanded={mobileSearchExpanded}
            aria-controls="study-library-search-panel"
            aria-label="Toggle module search"
            onClick={() => setMobileSearchExpanded((expanded) => !expanded)}
            className={`inline-flex min-h-10 min-w-0 items-center justify-between gap-2 rounded-xl border px-3 text-xs font-semibold transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F7A2E] ${
              mobileSearchExpanded
                ? "border-[#87ab69] bg-[#EEF3E9] text-[#245A1F]"
                : "border-[#ddead1] bg-white text-[#245A1F]"
            }`}
          >
            <span className="inline-flex min-w-0 items-center gap-2">
              <Search className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              <span className="truncate">
                {searchText.trim() ? "Search active" : "Search"}
              </span>
            </span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 transition-transform motion-reduce:transition-none ${
                mobileSearchExpanded ? "rotate-180" : "rotate-0"
              }`}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            aria-expanded={mobileFiltersExpanded}
            aria-controls="study-library-filters-panel"
            aria-label="Toggle category and other filters"
            onClick={() => setMobileFiltersExpanded((expanded) => !expanded)}
            className={`inline-flex min-h-10 min-w-0 items-center justify-between gap-2 rounded-xl border px-3 text-xs font-semibold transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F7A2E] ${
              mobileFiltersExpanded
                ? "border-[#87ab69] bg-[#EEF3E9] text-[#245A1F]"
                : "border-[#ddead1] bg-white text-[#245A1F]"
            }`}
          >
            <span className="inline-flex min-w-0 items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />
              <span>Filters</span>
              {activeTaxonomyFilterCount > 0 && (
                <span className="grid h-4 min-w-4 place-items-center rounded-full bg-[#DCEBCA] px-1 text-[10px] leading-none text-[#245A1F]">
                  {activeTaxonomyFilterCount}
                </span>
              )}
            </span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 transition-transform motion-reduce:transition-none ${
                mobileFiltersExpanded ? "rotate-180" : "rotate-0"
              }`}
              aria-hidden="true"
            />
          </button>
        </div>

        <div
          id="study-library-search-panel"
          className={`${mobileSearchExpanded ? "mt-3 block" : "hidden"} md:mt-0 md:block`}
        >
          {/* Row 1: Search Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              applyFilters({ q: searchText });
            }}
            className="relative flex h-11 w-full items-center gap-2 rounded-xl border border-[#c7ddb5] bg-white px-3.5 transition-all duration-150 hover:border-[#97A97C] focus-within:border-[#3F7A2E] focus-within:ring-2 focus-within:ring-[#A9C78B]/50"
          >
            <Search
              className="h-4 w-4 shrink-0 text-[#245A1F]"
              strokeWidth={2}
              aria-hidden="true"
            />
            <label htmlFor="study-library-search" className="sr-only">
              Search Titles or Module Text
            </label>
            <input
              id="study-library-search"
              type="search"
              enterKeyHint="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search titles, topics, or module text..."
              className="w-0 min-w-0 flex-1 bg-transparent text-base text-[#0F2E12] placeholder:text-[#606F49] focus:outline-none sm:text-sm"
            />
            {isPending && (
              <Loader2
                className="h-4 w-4 shrink-0 animate-spin text-[#3F7A2E]"
                strokeWidth={2}
                aria-hidden="true"
              />
            )}
            {searchText && (
              <button
                type="button"
                onClick={() => {
                  setSearchText("");
                  applyFilters({ q: "" });
                }}
                aria-label="Clear search query"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#606F49] transition-colors hover:bg-[#EEF3E9] hover:text-[#0F2E12] cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </button>
            )}
          </form>
        </div>

        <div
          id="study-library-filters-panel"
          className={`${mobileFiltersExpanded ? "mt-2.5 block" : "hidden"} md:mt-2.5 md:block`}
        >
          {/* Row 2: Sticky Categories, Subjects, Tags, and Levels Selectors */}
          <div
            aria-label="Taxonomy filters"
            className="grid grid-cols-2 gap-2 lg:grid-cols-4"
          >
            <AnimatedSelect
              id="study-filter-category"
              size="sm"
              ariaLabel="Filter by category"
              value={activeFilters.category}
              onChange={(category) =>
                applyFilters({ category, subject: "" }, "Filtering category…")
              }
              options={[
                { value: "", label: "All Categories" },
                ...data.categories.map((c) => ({ value: c.slug, label: c.name })),
              ]}
            />

            <AnimatedSelect
              id="study-filter-subject"
              size="sm"
              ariaLabel="Filter by subject"
              value={activeFilters.subject}
              onChange={(subject) =>
                applyFilters({ subject }, "Filtering subject…")
              }
              options={[
                { value: "", label: "All Subjects" },
                ...visibleSubjects.map((s) => ({ value: s.id, label: s.name })),
              ]}
            />

            <AnimatedSelect
              id="study-filter-tag"
              size="sm"
              ariaLabel="Filter by tag"
              value={activeFilters.tag}
              onChange={(tag) => applyFilters({ tag }, "Filtering tag…")}
              options={[
                { value: "", label: "All Tags" },
                ...data.tags.map((t) => ({ value: t.slug, label: t.name })),
              ]}
            />

            <AnimatedSelect
              id="study-filter-level"
              size="sm"
              ariaLabel="Filter by difficulty level"
              value={activeFilters.difficulty}
              onChange={(difficulty) =>
                applyFilters({ difficulty }, "Filtering difficulty…")
              }
              options={[{ value: "", label: "All Levels" }, ...LEVEL_OPTIONS]}
            />
          </div>

          {/* Row 3: Reset + Gliding Sort Switcher */}
          <div className="mt-2.5 flex flex-wrap items-center justify-end gap-2">
            <div className="flex items-center gap-2">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[#c7ddb5] bg-white px-2.5 py-1 text-xs font-semibold text-[#245A1F] transition-all active:scale-[0.97] hover:bg-[#EEF3E9] cursor-pointer"
                >
                  {isPending ? (
                    <Loader2
                      className="h-3 w-3 animate-spin"
                      strokeWidth={2.2}
                      aria-hidden="true"
                    />
                  ) : (
                    <RotateCcw
                      className="h-3 w-3"
                      strokeWidth={2.1}
                      aria-hidden="true"
                    />
                  )}
                  <span>Reset</span>
                </button>
              )}

              <GlidingTabs
                ariaLabel="Sort modules"
                size="sm"
                variant="moss"
                items={SORT_TABS}
                value={activeFilters.sort}
                onChange={(sort) =>
                  applyFilters(
                    { sort },
                    `Sorting ${sort === "az" ? "A to Z" : "Newest"}…`,
                  )
                }
              />
            </div>
          </div>
        </div>
      </div>

      {/* DEEP SECTION & KEY-TERM MATCHES */}
      {!isSearchResultsPending && initialFilters.q.trim() && data.searchGroups.length > 0 && (
        <section
          data-sr="up" suppressHydrationWarning
          aria-label="Matching module sections"
          className="rounded-2xl border border-[#c7ddb5] bg-[#F4F7F1] p-4 sm:rounded-3xl sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileText
                className="h-4 w-4 shrink-0 text-[#245A1F]"
                strokeWidth={2}
                aria-hidden="true"
              />
              <h2 className="text-sm font-bold text-[#0F2E12] sm:text-base">
                Matching Passages Inside Modules
              </h2>
            </div>
            <Link
              href={`/search?q=${encodeURIComponent(initialFilters.q.trim())}`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#245A1F] hover:underline cursor-pointer"
            >
              <span>Open Full Search</span>
              <ArrowRight
                className="h-3.5 w-3.5"
                strokeWidth={2}
                aria-hidden="true"
              />
            </Link>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {data.searchGroups.slice(0, 4).map((group) => {
              const firstHit = group.hits[0];
              if (!firstHit) return null;
              return (
                <Link
                  key={`${group.slug}-${firstHit.section_id}`}
                  href={`/study/${group.slug}?s=${firstHit.section_id}`}
                  className="group flex flex-col justify-between rounded-2xl border border-[#ddead1] bg-white p-3.5 transition-colors hover:border-[#87ab69] cursor-pointer"
                >
                  <div>
                    <p className="text-xs font-bold text-[#245A1F]">
                      {group.title}
                      {firstHit.section_title
                        ? ` / ${firstHit.section_title}`
                        : ""}
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#4b6043]">
                      <SnippetText snippet={firstHit.snippet} />
                    </p>
                  </div>
                  <span className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#245A1F]">
                    <span>Jump to Section</span>
                    <ArrowRight
                      className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* MODULE LIBRARY RESULTS SECTION */}
      <section aria-label="Module library results" className="space-y-5 pt-1 sm:space-y-6 sm:pt-2">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#EEF3E9] pb-2.5 pt-1">
          <div>
            <BlurText
              as="h2"
              text={
                selectedCategoryObj
                  ? `${selectedCategoryObj.name} Modules`
                  : "Module Library"
              }
              triggerKey={initialFilters.category || "all"}
              className="text-lg font-bold text-[#0F2E12] sm:text-xl"
            />
            <p className="mt-0.5 text-xs font-medium text-[#606F49]" aria-live="polite">
              {isModuleResultsPending ? (
                isSearchResultsPending ? "Searching modules…" : "Loading modules…"
              ) : (
                <>
                  <CountUp value={combinedModules.length} />{" "}
                  {combinedModules.length === 1 ? "module" : "modules"} found
                </>
              )}
            </p>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-[#245A1F] transition-colors hover:bg-[#EEF3E9] cursor-pointer"
            >
              <RotateCcw
                className="h-3.5 w-3.5"
                strokeWidth={2}
                aria-hidden="true"
              />
              <span>Clear Filters</span>
            </button>
          )}
        </div>

        <AnimatedContentSwap swapKey={filterSignature} direction="fade">
          {isModuleResultsPending ? (
            <ModuleResultsSkeleton />
          ) : combinedModules.length === 0 ? (
            <div className="rounded-3xl border border-[#ddead1] bg-[#F8FAF6] px-5 py-12 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#c7ddb5] bg-[#EEF3E9] text-[#245A1F]">
                <BookOpen
                  className="h-5 w-5"
                  strokeWidth={1.9}
                  aria-hidden="true"
                />
              </span>
              <h3 className="mt-3.5 text-base font-bold text-[#0F2E12] sm:text-lg">
                No Matching Modules Found
              </h3>
              <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#606F49] sm:text-sm">
                Try broadening your search terms or clearing one of the active
                category, subject, tag, or level filters.
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="mt-5 inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-[#245A1F] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#3F7A2E] cursor-pointer"
                >
                  <RotateCcw
                    className="h-3.5 w-3.5"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  <span>Clear Filters</span>
                </button>
              )}
            </div>
          ) : (
            <div
              data-sr-group="" suppressHydrationWarning
              data-sr="up"
              data-sr-stagger="50"
              className="grid grid-cols-1 gap-5 pt-1 sm:gap-6 md:grid-cols-2 xl:grid-cols-3"
            >
              {combinedModules.map((mod) => (
                <StudyModuleCard key={mod.id} module={mod} />
              ))}
            </div>
          )}
        </AnimatedContentSwap>
      </section>
    </div>
  );
}

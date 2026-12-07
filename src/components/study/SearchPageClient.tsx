"use client";

import React, {
  useCallback,
  useEffect,
  useState,
  useTransition,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  FileText,
  Layers,
  Loader2,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import {
  AnimatedContentSwap,
  BlurText,
  CountUp,
} from "@/components/ui/MotionPrimitives";
import type { SearchPagePayload } from "@/lib/data/study";
import { SnippetText } from "./SnippetText";
import { StudyModuleCard } from "./StudyModuleCard";

const SEARCH_GUIDE_STEPS = [
  {
    num: "01",
    badge: "Key Terms",
    title: "Bolded Psychology Concepts",
    copy: "Search any bolded term or theorist to surface its exact contextual sentence across published modules.",
  },
  {
    num: "02",
    badge: "Section Jump",
    title: "Direct Section Deep-Links",
    copy: "Tap any matching passage card to open the Module Reader right at that section without losing your place.",
  },
  {
    num: "03",
    badge: "Jump & Browse",
    title: "Sticky Search + Jump Links",
    copy: "Keep the search bar pinned while jumping smoothly between matching module groups and suggested topics.",
  },
];

export function SearchPageClient({ data }: { data: SearchPagePayload }) {
  const router = useRouter();
  const pathname = usePathname() || "/search";
  const [isPending, startTransition] = useTransition();
  const [queryText, setQueryText] = useState(data.query);
  const [isPinned, setIsPinned] = useState(false);
  const [activeGuideIdx, setActiveGuideIdx] = useState(0);

  const updateUrlQuery = useCallback(
    (nextQuery: string) => {
      const trimmed = nextQuery.trim();
      startTransition(() => {
        router.replace(
          trimmed ? `${pathname}?q=${encodeURIComponent(trimmed)}` : pathname,
          { scroll: false },
        );
      });
    },
    [pathname, router],
  );

  useEffect(() => {
    const trimmed = queryText.trim();
    if (trimmed === data.query.trim()) return;
    const timer = window.setTimeout(() => {
      updateUrlQuery(trimmed);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [queryText, data.query, updateUrlQuery]);

  // Detect scroll depth so sticky search surface elevates cleanly when pinned
  useEffect(() => {
    if (typeof window === "undefined") return;

    let frame = 0;
    const syncPinnedState = () => {
      frame = 0;
      const nextPinned = window.scrollY > 130;
      setIsPinned((current) => current === nextPinned ? current : nextPinned);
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

  const totalHits = data.searchGroups.reduce(
    (acc, group) => acc + group.hits.length,
    0,
  );

  const hasResults =
    Boolean(data.query) &&
    (data.searchGroups.length > 0 || data.matchingModules.length > 0);

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* PATTERN 1 (STICKY POSITIONING) + JUMP-LINK SEARCH COMMAND BAR */}
      <div
        data-sr="up" suppressHydrationWarning
        className={`pq-sticky-search rounded-2xl border p-3.5 backdrop-blur-md sm:rounded-3xl sm:p-4 ${
          isPinned
            ? "border-[#95bb72] bg-white/95 shadow-adjusted"
            : "border-[#ddead1] bg-[#F8FAF6]/95 shadow-news"
        }`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateUrlQuery(queryText);
          }}
          className="flex h-12 w-full items-center gap-2 rounded-xl border border-[#c7ddb5] bg-white px-3.5 transition-all duration-150 focus-within:border-[#3F7A2E] focus-within:ring-2 focus-within:ring-[#A9C78B]/50"
        >
          <Search
            className="h-4 w-4 shrink-0 text-[#245A1F]"
            strokeWidth={2}
            aria-hidden="true"
          />
          <label htmlFor="global-study-search" className="sr-only">
            Search Modules, Sections, and Key Terms
          </label>
          <input
            id="global-study-search"
            type="search"
            enterKeyHint="search"
            autoFocus={!data.query}
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search psychology modules, sections, or key terms..."
            className="w-0 min-w-0 flex-1 bg-transparent text-base text-[#0F2E12] placeholder:text-[#606F49] focus:outline-none sm:text-sm"
          />

          {data.query && (
            <span className="hidden shrink-0 items-center gap-1 rounded-full bg-[#EEF3E9] px-2.5 py-1 text-[11px] font-semibold text-[#245A1F] sm:inline-flex">
              <CountUp value={totalHits + data.matchingModules.length} />
              <span>results</span>
            </span>
          )}

          {isPending && (
            <Loader2
              className="h-4 w-4 shrink-0 animate-spin text-[#3F7A2E]"
              strokeWidth={2}
              aria-hidden="true"
            />
          )}
          {queryText && (
            <button
              type="button"
              onClick={() => {
                setQueryText("");
                updateUrlQuery("");
              }}
              aria-label="Clear search"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#606F49] transition-colors hover:bg-[#EEF3E9] hover:text-[#0F2E12] cursor-pointer"
            >
              <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            </button>
          )}
        </form>

        {/* Scrollable Rail: Result Group Jump Chips + Suggested Terms */}
        <div className="mt-2.5 flex items-center gap-2">
          <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[#4b6043]">
            <Sparkles
              className="h-3.5 w-3.5 text-[#3F7A2E]"
              strokeWidth={2}
              aria-hidden="true"
            />
            <span>{hasResults ? "Jump to:" : "Try:"}</span>
          </span>

          <div
            aria-label={
              hasResults ? "Jump to search result group" : "Suggested search terms"
            }
            className="pq-scroll-x flex max-w-full min-w-0 flex-1 items-center gap-1.5"
          >
            {hasResults &&
              data.searchGroups.map((group, idx) => (
                <a
                  key={`jump-${group.slug}`}
                  href={`#search-group-${group.slug}`}
                  data-sr-spy-link={`search-group-${group.slug}`}
                  data-active={idx === 0 ? "true" : "false"}
                  className="inline-flex min-h-7 shrink-0 items-center gap-1.5 rounded-full border border-[#c7ddb5] bg-white px-3 py-1 text-xs font-semibold text-[#245A1F] transition-colors hover:bg-[#EEF3E9] data-[active=true]:border-[#0F2E12] data-[active=true]:bg-[#0F2E12] data-[active=true]:text-white cursor-pointer"
                >
                  <BookOpen className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                  <span>{group.title}</span>
                  <span className="opacity-75">({group.hits.length})</span>
                </a>
              ))}

            {hasResults && data.matchingModules.length > 0 && (
              <a
                href="#search-matching-modules"
                data-sr-spy-link="search-matching-modules"
                className="inline-flex min-h-7 shrink-0 items-center gap-1 rounded-full border border-[#c7ddb5] bg-white px-3 py-1 text-xs font-semibold text-[#245A1F] transition-colors hover:bg-[#EEF3E9] data-[active=true]:border-[#0F2E12] data-[active=true]:bg-[#0F2E12] data-[active=true]:text-white cursor-pointer"
              >
                <Layers className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                <span>Modules ({data.matchingModules.length})</span>
              </a>
            )}

            {data.suggestedTerms.map((term) => {
              const active =
                data.query.toLowerCase() === term.toLowerCase();
              return (
                <button
                  key={term}
                  type="button"
                  onClick={() => {
                    setQueryText(term);
                    updateUrlQuery(term);
                  }}
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? "bg-[#245A1F] text-white"
                      : "border border-[#ddead1] bg-white text-[#245A1F] hover:bg-[#EEF3E9]"
                  }`}
                >
                  {term}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* CONTENT RESULTS OR INTERACTIVE GUIDE */}
      <AnimatedContentSwap swapKey={data.query || "__idle"} direction="fade">
        {!data.query ? (
          <div className="space-y-6">
            {/* Pattern 5 Zoom-on-Scroll Spotlight Card */}
            <div
              data-sr="scale" suppressHydrationWarning
              className="overflow-hidden rounded-3xl border border-[#ddead1] bg-[#F8FAF6]"
            >
              <div
                data-sr-zoom="" suppressHydrationWarning
                data-sr-zoom-min="0.96"
                data-sr-zoom-max="1.02"
                data-pq-theme-gradient="surface"
                className="pq-search-spotlight px-5 py-10 text-center sm:px-8 sm:py-12"
              >
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#c7ddb5] bg-white text-[#245A1F] shadow-2xs">
                  <Search
                    className="h-5 w-5"
                    strokeWidth={1.9}
                    aria-hidden="true"
                  />
                </span>
                <BlurText
                  as="h2"
                  text="Search Across Every Published Module"
                  className="mt-3.5 text-base font-bold text-[#0F2E12] sm:text-xl"
                />
                <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#606F49] sm:text-sm">
                  Enter a psychology concept, theorist, or bolded key term above
                  to jump directly to the exact section where it is explained.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  <Link
                    href="/study"
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#245A1F] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#3F7A2E] cursor-pointer"
                  >
                    <BookOpen
                      className="h-4 w-4"
                      strokeWidth={1.9}
                      aria-hidden="true"
                    />
                    <span>Browse Module Library</span>
                  </Link>
                  <Link
                    href="/practice/flashcards"
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#c7ddb5] bg-white px-4 py-2 text-xs font-semibold text-[#245A1F] transition-colors hover:bg-[#EEF3E9] cursor-pointer"
                  >
                    <BookMarked
                      className="h-4 w-4"
                      strokeWidth={1.9}
                      aria-hidden="true"
                    />
                    <span>Review Key-Term Deck</span>
                  </Link>
                </div>
              </div>
            </div>

            {/* Pattern 8 Scrollytelling-style Interactive Search Stage Panels + Pattern 3 Staggered Reveal */}
            <div
              data-sr-group="" suppressHydrationWarning
              data-sr="up"
              data-sr-stagger="65"
              className="grid grid-cols-1 gap-3.5 md:grid-cols-3"
            >
              {SEARCH_GUIDE_STEPS.map((step, idx) => (
                <div
                  key={step.num}
                  data-sr-item="" suppressHydrationWarning
                  data-stage-active={activeGuideIdx === idx ? "true" : "false"}
                  onMouseEnter={() => setActiveGuideIdx(idx)}
                  className="pq-scrolly-panel rounded-2xl border p-4 sm:p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#3F7A2E]">
                      {step.num}
                    </span>
                    <span className="rounded-full bg-[#EEF3E9] px-2.5 py-0.5 text-[11px] font-semibold text-[#245A1F]">
                      {step.badge}
                    </span>
                  </div>
                  <h3 className="pq-panel-title mt-2.5 text-sm font-bold sm:text-base">
                    {step.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#606F49]">
                    {step.copy}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : data.searchGroups.length === 0 &&
          data.matchingModules.length === 0 ? (
          /* Zero matches state */
          <div
            data-sr="scale" suppressHydrationWarning
            className="rounded-3xl border border-[#ddead1] bg-[#F8FAF6] px-5 py-12 text-center"
          >
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#c7ddb5] bg-[#EEF3E9] text-[#245A1F]">
              <FileText
                className="h-5 w-5"
                strokeWidth={1.9}
                aria-hidden="true"
              />
            </span>
            <h2 className="mt-3.5 text-base font-bold text-[#0F2E12] sm:text-lg">
              No matches for &ldquo;{data.query}&rdquo;
            </h2>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#606F49] sm:text-sm">
              Check the spelling of your term or tap one of the suggested
              concepts in the pinned search bar above.
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            {/* SECTION PASSAGE & KEY-TERM HITS (Pattern 3 Staggered Reveal) */}
            {data.searchGroups.length > 0 && (
              <section id="search-passages" className="space-y-4">
                <div className="flex items-baseline justify-between gap-2 border-b border-[#EEF3E9] pb-2.5">
                  <div>
                    <BlurText
                      as="h2"
                      text="Section & Key-Term Passages"
                      triggerKey={data.query}
                      className="text-lg font-bold text-[#0F2E12] sm:text-xl"
                    />
                    <p className="mt-0.5 text-xs text-[#606F49]">
                      <CountUp value={totalHits} />{" "}
                      {totalHits === 1 ? "passage" : "passages"} across{" "}
                      <CountUp value={data.searchGroups.length} />{" "}
                      {data.searchGroups.length === 1 ? "module" : "modules"}
                    </p>
                  </div>
                </div>

                <div
                  data-sr-group="" suppressHydrationWarning
                  data-sr="up"
                  data-sr-stagger="60"
                  className="space-y-4"
                >
                  {data.searchGroups.map((group, gIdx) => (
                    <article
                      key={group.slug}
                      id={`search-group-${group.slug}`}
                      data-sr-spy-section=""
                      data-sr-item="" suppressHydrationWarning
                      className={`${gIdx > 0 ? "pq-search-anchor " : ""}overflow-hidden rounded-3xl border border-[#ddead1] bg-white shadow-news transition-colors hover:border-[#95bb72]`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EEF3E9] bg-[#F8FAF6] px-4 py-3 sm:px-5">
                        <div className="flex items-center gap-2">
                          <BookOpen
                            className="h-4 w-4 shrink-0 text-[#245A1F]"
                            strokeWidth={1.9}
                            aria-hidden="true"
                          />
                          <h3 className="text-sm font-bold text-[#0F2E12] sm:text-base">
                            {group.title}
                          </h3>
                        </div>
                        <Link
                          href={`/study/${group.slug}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#245A1F] hover:underline cursor-pointer"
                        >
                          <span>Open Module</span>
                          <ArrowRight
                            className="h-3.5 w-3.5"
                            strokeWidth={2}
                            aria-hidden="true"
                          />
                        </Link>
                      </div>

                      <div className="divide-y divide-[#EEF3E9]">
                        {group.hits.map((hit) => (
                          <Link
                            key={`${hit.module_id}-${hit.section_id}`}
                            href={`/study/${hit.slug}?s=${hit.section_id}`}
                            className="group block px-4 py-3.5 transition-colors hover:bg-[#FAFDF8] sm:px-5 sm:py-4 cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-bold uppercase tracking-wider text-[#3F7A2E]">
                                {hit.section_title ?? "Module Section"}
                              </p>
                              <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#245A1F]">
                                <span>Read Section</span>
                                <ArrowRight
                                  className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                                  strokeWidth={2}
                                  aria-hidden="true"
                                />
                              </span>
                            </div>
                            <p className="mt-1.5 text-sm leading-relaxed text-[#2F3E2B]">
                              <SnippetText snippet={hit.snippet} />
                            </p>
                          </Link>
                        ))}
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}

            {/* MATCHING MODULES (Horizontal Scroll Rail on Mobile) */}
            {data.matchingModules.length > 0 && (
              <section
                id="search-matching-modules"
                data-sr-spy-section=""
                className={`${data.searchGroups.length > 0 ? "pq-search-anchor " : ""}space-y-4`}
              >
                <div className="flex items-baseline justify-between gap-2 border-b border-[#EEF3E9] pb-2.5">
                  <div>
                    <h2 className="text-lg font-bold text-[#0F2E12] sm:text-xl">
                      Matching Modules
                    </h2>
                    <p className="mt-0.5 text-xs text-[#606F49]">
                      <CountUp value={data.matchingModules.length} />{" "}
                      {data.matchingModules.length === 1 ? "module" : "modules"}
                    </p>
                  </div>
                </div>

                <div
                  data-sr-group="" suppressHydrationWarning
                  data-sr="up"
                  data-sr-stagger="55"
                  className="pq-scroll-x flex gap-4 md:grid md:grid-cols-2 md:overflow-visible md:pb-0 xl:grid-cols-3"
                >
                  {data.matchingModules.map((mod) => (
                    <div
                      key={mod.id}
                      className="w-[84vw] max-w-[340px] shrink-0 md:w-auto md:max-w-none"
                    >
                      <StudyModuleCard module={mod} />
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </AnimatedContentSwap>
    </div>
  );
}

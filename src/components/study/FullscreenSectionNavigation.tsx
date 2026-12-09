"use client";

import { useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight, List } from "lucide-react";
import type { ReactNode } from "react";
import type { EnrichedReaderModule } from "@/lib/data/study";

type ReaderSection = EnrichedReaderModule["sections"][number];

export function FullscreenSectionNavigation({
  sections,
  activeIndex,
  expanded,
  darkSurface,
  onToggle,
  onJump,
  mobileOnly = false,
  expandedContent,
}: {
  sections: ReaderSection[];
  activeIndex: number;
  expanded: boolean;
  darkSurface: boolean;
  onToggle: () => void;
  onJump: (index: number) => void;
  mobileOnly?: boolean;
  expandedContent?: ReactNode;
}) {
  const labelColor = darkSurface ? "text-[#E6F2DC]" : "text-[#19391D]";
  const railRef = useRef<HTMLElement | null>(null);

  // Collapsed rail: keep the current section's number in view as the reader moves on.
  useEffect(() => {
    if (expanded) return;
    const rail = railRef.current;
    const current = rail?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!rail || !current) return;
    const top = current.offsetTop - rail.offsetTop;
    if (top < rail.scrollTop || top + current.offsetHeight > rail.scrollTop + rail.clientHeight) {
      rail.scrollTop = Math.max(0, top - rail.clientHeight / 2 + current.offsetHeight / 2);
    }
  }, [activeIndex, expanded]);

  return (
    <aside
      aria-label={mobileOnly ? "Module sections" : "Fullscreen module sections"}
      className={`pq-reader-fullscreen-toc ${mobileOnly ? "pq-reader-mobile-toc" : ""} ${
        darkSurface
          ? "border-white/10 bg-[#142517] text-[#E6F2DC]"
          : "border-[#ddead1] bg-[#F8FAF6] text-[#19391D]"
      }`}
      data-open={expanded ? "true" : "false"}
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#ddead1] px-3 py-3 dark:border-white/10">
        {expanded ? (
          <div className="flex min-w-0 items-center gap-2">
            <List className="h-4 w-4 shrink-0 text-[#3F7A2E] dark:text-[#9BE086]" strokeWidth={1.9} aria-hidden="true" />
            <div className="min-w-0">
              <p className={`truncate text-xs font-bold ${labelColor}`}>Contents</p>
              <p className="mt-0.5 text-[10px] font-medium text-[#606F49] dark:text-[#A8C293]">
                {sections.length} {sections.length === 1 ? "section" : "sections"}
              </p>
            </div>
          </div>
        ) : (
          <span className="sr-only">Module section navigation collapsed</span>
        )}
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-label={expanded ? "Collapse section navigation" : "Expand section navigation"}
          title={expanded ? "Collapse section navigation" : "Expand section navigation"}
          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F7A2E] cursor-pointer ${
            darkSurface
              ? "border-white/10 bg-[#1B311F] text-[#DCEBCA] hover:bg-[#25452A]"
              : "border-[#c7ddb5] bg-white text-[#245A1F] hover:bg-[#EEF3E9]"
          }`}
        >
          {expanded ? (
            <ChevronLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          ) : (
            <>
              <ChevronRight
                className="pq-reader-toc-expand-desktop h-4 w-4"
                strokeWidth={2}
                aria-hidden="true"
              />
              <span className="pq-reader-toc-expand-mobile flex-col items-center gap-0.5">
                <List className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                <span
                  className={`text-[10px] font-bold leading-none tabular-nums ${
                    darkSurface ? "text-[#9BE086]" : "text-[#3F7A2E]"
                  }`}
                  aria-hidden="true"
                >
                  {String(activeIndex + 1).padStart(2, "0")}
                </span>
              </span>
            </>
          )}
        </button>
      </div>

      {expanded ? (
        <nav
          id={mobileOnly ? "pq-reader-mobile-toc-list" : "pq-reader-fullscreen-toc-list"}
          aria-label={expandedContent ? "Module contents and section navigation" : "Jump to section"}
          className="pq-scroll-y min-h-0 flex-1 overflow-y-auto px-2 py-2"
        >
          {expandedContent}
          <ol className="space-y-1">
            {sections.map((section, index) => {
              const selected = index === activeIndex;
              return (
                <li key={section.id}>
                  <button
                    type="button"
                    onClick={() => onJump(index)}
                    aria-current={selected ? "location" : undefined}
                    title={section.title ?? `Section ${index + 1}`}
                    className={`pq-fullscreen-toc-item group flex min-h-10 w-full items-start gap-2 rounded-xl border px-2.5 py-2 text-left text-xs leading-snug transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F7A2E] cursor-pointer ${
                      selected
                        ? "pq-reader-toc-current font-semibold"
                        : darkSurface
                          ? "border-transparent text-[#DCEBCA] hover:border-white/10 hover:bg-[#203A24] hover:text-white"
                          : "border-transparent text-[#34482F] hover:border-[#b3cf99] hover:bg-[#E8F1E1] hover:text-[#0F2E12]"
                    }`}
                  >
                    <span className={`mt-px shrink-0 font-bold tabular-nums ${selected ? "pq-reader-toc-current-number" : "text-[#3F7A2E] dark:text-[#9BE086]"}`}>
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="line-clamp-3 min-w-0 flex-1 break-words">
                      {section.title ?? `Section ${index + 1}`}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
      ) : (
        // Collapsed rail: every section stays reachable as a numbered button
        // (title on hover), with the current one highlighted.
        <nav
          ref={railRef}
          aria-label="Jump to section"
          className="pq-reader-toc-rail pq-scroll-y min-h-0 flex-1 overflow-y-auto px-1.5 py-2"
        >
          <ol className="flex flex-col items-center gap-1.5">
            {sections.map((section, index) => {
              const selected = index === activeIndex;
              const title = section.title ?? `Section ${index + 1}`;
              return (
                <li key={section.id}>
                  <button
                    type="button"
                    onClick={() => onJump(index)}
                    aria-current={selected ? "location" : undefined}
                    aria-label={`Section ${index + 1}: ${title}`}
                    title={title}
                    className={`pq-fullscreen-toc-item grid h-9 w-9 shrink-0 place-items-center rounded-xl border text-xs font-bold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F7A2E] cursor-pointer ${
                      selected
                        ? "pq-reader-toc-current"
                        : darkSurface
                          ? "border-transparent text-[#9BE086] hover:border-white/10 hover:bg-[#203A24] hover:text-white"
                          : "border-transparent text-[#3F7A2E] hover:border-[#b3cf99] hover:bg-[#E8F1E1] hover:text-[#0F2E12]"
                    }`}
                  >
                    {String(index + 1).padStart(2, "0")}
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
      )}
    </aside>
  );
}

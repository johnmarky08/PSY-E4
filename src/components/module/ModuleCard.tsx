"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { LibraryModule } from "@/lib/data/modules";
import {
  getPreviewModuleMutations,
  isPreviewModuleHiddenFromStudents,
  MODULES_MUTATED_EVENT,
} from "@/lib/preview-store";
import { Badge } from "@/components/ui/Badge";
import { ProgressRing } from "./ProgressRing";

const emptySubscribe = () => () => {};
function useHydrated() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

export function ModuleCard({ module }: { module: LibraryModule }) {
  const hydrated = useHydrated();
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const onMutated = () => setTick((t) => t + 1);
    window.addEventListener(MODULES_MUTATED_EVENT, onMutated);
    window.addEventListener("storage", onMutated);
    return () => {
      window.removeEventListener(MODULES_MUTATED_EVENT, onMutated);
      window.removeEventListener("storage", onMutated);
    };
  }, []);

  void tick;
  if (hydrated && isPreviewModuleHiddenFromStudents(module.id)) {
    return null;
  }

  const edit = hydrated ? getPreviewModuleMutations().editsById[module.id] : undefined;
  const displayTitle = edit?.title ?? module.title;
  const displaySubtitle =
    edit?.subtitle !== undefined ? edit.subtitle : module.subtitle;

  const percent = module.progress?.percent ?? 0;
  const resumeHref = module.progress?.last_section_id
    ? `/study/${module.slug}?s=${module.progress.last_section_id}`
    : `/study/${module.slug}`;

  return (
    <Link
      href={resumeHref}
      data-sr-item=""
      className="group flex flex-col justify-between rounded-2xl border border-[#ddead1] bg-white p-4 shadow-news transition-all duration-220 hover:-translate-y-0.5 hover:border-[#87ab69] active:scale-[0.99] sm:p-5"
    >
      <div>
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {module.subject && (
              <Badge tone="leaf">{module.subject.name}</Badge>
            )}
            {module.difficulty && (
              <Badge tone="sage" className="capitalize">
                {module.difficulty}
              </Badge>
            )}
          </div>
          <ProgressRing percent={percent} size={40} />
        </div>

        <h4 className="mt-3 text-base font-bold text-[#0F2E12] transition-colors group-hover:text-[#245A1F]">
          {displayTitle}
        </h4>

        {displaySubtitle && (
          <p className="mt-1 text-xs leading-relaxed text-[#606F49]">
            {displaySubtitle}
          </p>
        )}

        {module.tags.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1">
            {module.tags.slice(0, 3).map((tag) => (
              <span
                key={tag.id}
                className="rounded-md bg-[#EEF3E9] px-2 py-0.5 text-[10.5px] font-medium text-[#4b6043]"
              >
                {tag.name}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="mt-4 border-t border-[#EEF3E9] pt-3">
        <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-[#606F49]">
          <span>
            {percent >= 100
              ? "Completed"
              : percent > 0
                ? "In progress"
                : "Not started"}
          </span>
          <span className="font-semibold text-[#0F2E12]">{percent}%</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EEF3E9]">
          <div
            className="h-full rounded-full bg-[#3F7A2E] transition-all duration-500"
            style={{ width: `${Math.max(0, Math.min(100, percent))}%` }}
          />
        </div>
        <div className="mt-3 flex items-center justify-between">
          <span className="text-[11px] font-medium text-[#606F49]">
            {module.exam_periods.length > 0
              ? module.exam_periods.join(" / ").toUpperCase()
              : "CORE MODULE"}
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#245A1F]">
            <span>{percent > 0 && percent < 100 ? "Resume" : "Open"}</span>
            <ArrowRight
              className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
              strokeWidth={2}
              aria-hidden="true"
            />
          </span>
        </div>
      </div>
    </Link>
  );
}

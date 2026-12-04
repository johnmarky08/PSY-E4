import Link from "next/link";
import type { LibraryModule } from "@/lib/data/modules";
import { Badge } from "@/components/ui/Badge";
import { ProgressRing } from "./ProgressRing";

export function ModuleCard({ module }: { module: LibraryModule }) {
  const percent = module.progress?.percent ?? 0;
  const resumeHref = module.progress?.last_section_id
    ? `/study/${module.slug}?s=${module.progress.last_section_id}`
    : `/study/${module.slug}`;

  return (
    <Link
      href={resumeHref}
      data-sr-item=""
      className="group flex flex-col justify-between rounded-2xl border border-[#c7ddb5] bg-[#FAFDF8] p-4 shadow-news transition-all active:scale-[0.99] hover:border-[#87ab69] sm:p-5"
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

        <h4 className="mt-3 font-serif text-base font-bold leading-snug text-[#0F2E12] transition-colors group-hover:text-[#245A1F] sm:text-lg">
          {module.title}
        </h4>

        {module.subtitle && (
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#606F49]">
            {module.subtitle}
          </p>
        )}

        {module.tags.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1">
            {module.tags.slice(0, 3).map((tag) => (
              <span
                key={tag.id}
                className="rounded-md bg-[#ddead1]/70 px-2 py-0.5 text-[10px] font-medium text-[#4b6043]"
              >
                #{tag.name}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="mt-4 border-t border-[#ddead1] pt-3">
        <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-[#4b6043]">
          <span>
            {percent >= 100
              ? "Completed"
              : percent > 0
                ? "In progress"
                : "Not started"}
          </span>
          <span>{percent}%</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#ddead1]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#245A1F] to-[#6E9A47] transition-all duration-700"
            style={{ width: `${Math.max(0, Math.min(100, percent))}%` }}
          />
        </div>
        <div className="mt-3 flex items-center justify-between">
          <span className="text-[10px] font-semibold tracking-wide text-[#728359]">
            {module.exam_periods.length > 0
              ? module.exam_periods.join(" · ").toUpperCase()
              : "CORE MODULE"}
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#245A1F]">
            <span>{percent > 0 && percent < 100 ? "Resume" : "Open"}</span>
            <span aria-hidden="true">→</span>
          </span>
        </div>
      </div>
    </Link>
  );
}

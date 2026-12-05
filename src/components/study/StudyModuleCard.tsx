import Link from "next/link";
import { ArrowRight, BookOpen, CheckCircle2 } from "lucide-react";
import type { StudyLibraryItem } from "@/lib/data/study";
import { moduleImageUrl } from "@/lib/images/url";

function formatDifficulty(level: string | null) {
  if (!level) return null;
  return level.charAt(0).toUpperCase() + level.slice(1);
}

function formatExamPeriod(period: string) {
  return period.charAt(0).toUpperCase() + period.slice(1);
}

export function StudyModuleCard({ module }: { module: StudyLibraryItem }) {
  const percent = module.progress?.percent ?? 0;
  const isResuming = percent > 0 && percent < 100;
  const isCompleted = percent >= 100;
  const coverUrl = moduleImageUrl(module.cover_path);
  const resumeHref = module.progress?.last_section_id
    ? `/study/${module.slug}?s=${module.progress.last_section_id}`
    : `/study/${module.slug}`;

  const subjectLabel =
    module.subject?.name ??
    module.subject?.category?.name ??
    "Core Psychology";
  const difficultyLabel = formatDifficulty(module.difficulty);

  return (
    <article
      data-sr-item=""
      className="pq-search-snap-target group flex h-full min-w-0 flex-col justify-between overflow-hidden rounded-3xl border border-[#ddead1] bg-white shadow-news transition-all duration-220 hover:-translate-y-0.5 hover:border-[#87ab69]"
    >
      <div>
        {/* Top Botanical Visual Banner with Pattern 5: Zoom on Scroll inside overflow-hidden */}
        <Link
          href={resumeHref}
          aria-label={`Open ${module.title}`}
          className="relative block h-24 w-full overflow-hidden bg-[#2F6823] sm:h-28"
        >
          {coverUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element -- Supabase CDN path */
            <img
              src={coverUrl}
              alt=""
              loading="lazy"
              decoding="async"
              data-sr-zoom=""
              data-sr-zoom-min="0.96"
              data-sr-zoom-max="1.05"
              className="h-full w-full object-cover"
            />
          ) : (
            <div
              data-sr-zoom=""
              data-sr-zoom-min="0.96"
              data-sr-zoom-max="1.05"
              className="h-full w-full"
              style={{
                backgroundImage:
                  "radial-gradient(circle at 92% 8%, rgba(207, 225, 185, 0.28) 0%, rgba(207, 225, 185, 0.28) 28%, rgba(169, 199, 139, 0.18) 29%, rgba(169, 199, 139, 0.18) 48%, transparent 49%), linear-gradient(135deg, #245A1F 0%, #3F7A2E 58%, #578F42 100%)",
              }}
            />
          )}

          <div className="pointer-events-none absolute inset-x-4 top-3.5 flex items-center justify-between gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-[#0F2E12]/40 text-[#DCEBCA] backdrop-blur-xs">
              <BookOpen className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
            </span>

            <div className="flex items-center gap-1.5">
              {isCompleted && (
                <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#0F2E12]/60 px-2.5 py-1 text-[11px] font-semibold text-[#DCEBCA] backdrop-blur-xs">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#A9C78B]" strokeWidth={2} aria-hidden="true" />
                  <span>Completed</span>
                </span>
              )}
            </div>
          </div>
        </Link>

        {/* Card Content Body */}
        <div className="p-5 pb-4">
          <p className="text-xs font-semibold text-[#245A1F]">{subjectLabel}</p>

          <h3 className="mt-1.5 text-lg font-bold leading-snug text-[#0F2E12] transition-colors group-hover:text-[#245A1F]">
            <Link href={resumeHref} className="focus-visible:outline-none focus-visible:underline">
              {module.title}
            </Link>
          </h3>

          {module.subtitle && (
            <p className="mt-1 text-xs leading-relaxed text-[#606F49] sm:text-sm">
              {module.subtitle}
            </p>
          )}

          {/* Soft Botanical Tag & Exam Period Chips */}
          {(module.tags.length > 0 || module.exam_periods.length > 0) && (
            <div className="mt-3.5 flex flex-wrap gap-1.5">
              {module.tags.map((tag) => (
                <span
                  key={tag.id}
                  className="rounded-full bg-[#EEF3E9] px-2.5 py-1 text-[11px] font-semibold text-[#245A1F]"
                >
                  {tag.name}
                </span>
              ))}
              {module.exam_periods.map((ep) => (
                <span
                  key={ep}
                  className="rounded-full bg-[#EEF3E9] px-2.5 py-1 text-[11px] font-semibold text-[#245A1F]"
                >
                  {formatExamPeriod(ep)}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Footer Metadata + Full-Width Action CTA */}
      <div className="px-5 pb-5">
        <div className="border-t border-[#EEF3E9] pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#606F49]">
            <span>
              {module.sectionCount}{" "}
              {module.sectionCount === 1 ? "section" : "sections"}
              {difficultyLabel ? ` / ${difficultyLabel}` : ""}
            </span>
            <span className="font-semibold text-[#4b6043]">{percent}% read</span>
          </div>

          {percent > 0 && (
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#EEF3E9]">
              <div
                className="h-full rounded-full bg-[#3F7A2E] transition-all duration-500"
                style={{ width: `${Math.max(0, Math.min(100, percent))}%` }}
              />
            </div>
          )}

          <Link
            href={resumeHref}
            className={`mt-3.5 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all duration-200 active:scale-[0.99] ${
              isResuming
                ? "bg-[#245A1F] text-white hover:bg-[#3F7A2E]"
                : "border border-[#c7ddb5] bg-white text-[#0F2E12] hover:border-[#3F7A2E] hover:bg-[#EEF3E9]"
            }`}
          >
            <span>{isResuming ? "Resume module" : "Open module"}</span>
            <ArrowRight
              className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
              strokeWidth={2}
              aria-hidden="true"
            />
          </Link>
        </div>
      </div>
    </article>
  );
}

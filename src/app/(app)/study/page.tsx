import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Search } from "lucide-react";
import {
  StudyLibraryClient,
  type StudyFilterState,
} from "@/components/study/StudyLibraryClient";
import { StudyLibraryPageSkeleton } from "@/components/ui/AnimatedSkeleton";
import { loadStudyLibraryData } from "@/lib/data/study";
import { DIFFICULTIES, EXAM_PERIODS, type DifficultyLevel, type ExamPeriod } from "@/types/db";

export const metadata: Metadata = {
  title: "Module Library",
};

type RawStudySearchParams = {
  q?: string;
  category?: string;
  subject?: string;
  tag?: string;
  difficulty?: string;
  exam?: string;
  sort?: string;
};

async function StudyLibraryBody({
  searchParams,
}: {
  searchParams: Promise<RawStudySearchParams>;
}) {
  const raw = await searchParams;
  const difficulty = DIFFICULTIES.includes(raw.difficulty as DifficultyLevel)
    ? (raw.difficulty as DifficultyLevel)
    : undefined;
  const exam = EXAM_PERIODS.includes(raw.exam as ExamPeriod)
    ? (raw.exam as ExamPeriod)
    : undefined;
  const sort: "newest" | "az" = raw.sort === "az" ? "az" : "newest";

  const initialFilters: StudyFilterState = {
    q: (raw.q ?? "").slice(0, 200),
    category: raw.category ?? "",
    subject: raw.subject ?? "",
    tag: raw.tag ?? "",
    difficulty: difficulty ?? "",
    exam: exam ?? "",
    sort,
  };

  const data = await loadStudyLibraryData({
    q: initialFilters.q || undefined,
    category: initialFilters.category || undefined,
    subject: initialFilters.subject || undefined,
    tags: initialFilters.tag ? [initialFilters.tag] : undefined,
    difficulty,
    exam,
    sort,
  });

  return (
    <div className="w-full max-w-full overflow-x-clip sm:pb-14">
      {/* HERO BANNER - Pattern 6: Parallax ("STUDY CENTER / Your module library") */}
      <section data-pq-page-header className="pq-page-header-snap relative overflow-hidden bg-[#0F2E12] px-4 pb-10 pt-5 text-white sm:px-6 sm:pb-20 sm:pt-9 lg:px-8">
        <div
          aria-hidden="true"
          data-sr-parallax="0.28"
          className="pointer-events-none absolute -inset-y-10 inset-x-0"
          style={{
            backgroundImage:
              "radial-gradient(circle at 82% 28%, rgba(169,199,139,0.16) 0%, transparent 45%), linear-gradient(135deg, #0F2E12 0%, #153818 58%, #245A1F 100%)",
          }}
        />

        <div
          data-sr="up"
          className="relative mx-auto flex max-w-7xl flex-wrap items-end justify-between gap-4"
        >
          <div className="min-w-0 max-w-2xl">
            <div className="flex flex-wrap items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#CFE1B9] sm:text-xs">
              <span>Study Center</span>
              <ChevronRight
                className="h-3.5 w-3.5 opacity-75"
                strokeWidth={2}
                aria-hidden="true"
              />
              <span className="text-[#DCEBCA]">Module Library</span>
            </div>

            <h1 className="mt-2 text-2xl font-bold text-white sm:text-3xl lg:text-[2rem]">
              Your module library
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-[#CFE1B9]/90 sm:text-sm">
              Explore a topic in full-page or card view. Your place is saved as
              you read.
            </p>
          </div>

          <Link
            href="/search"
            className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl border border-white/15 bg-[#163B19] px-3.5 py-2 text-xs font-semibold text-[#DCEBCA] transition-colors hover:bg-[#245A1F] hover:text-white"
          >
            <Search className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            <span>Deep Content Search</span>
          </Link>
        </div>
      </section>

      {/* ELEVATED ROUNDED SHEET - Matches PSY E4 Dashboard & Auth Shell */}
      <div className="relative z-10 -mt-5 w-full max-w-full sm:mx-auto sm:-mt-12 sm:max-w-7xl sm:px-6 lg:px-8">
        <div className="min-w-0 w-full max-w-full rounded-t-[26px] border-t border-[#ddead1] bg-white px-4 pb-10 pt-5 shadow-sheet sm:rounded-3xl sm:border sm:p-8 sm:shadow-card">
          <StudyLibraryClient data={data} initialFilters={initialFilters} />
        </div>
      </div>
    </div>
  );
}

export default function StudyPage({
  searchParams,
}: {
  searchParams: Promise<RawStudySearchParams>;
}) {
  return (
    <Suspense fallback={<StudyLibraryPageSkeleton />}>
      <StudyLibraryBody searchParams={searchParams} />
    </Suspense>
  );
}

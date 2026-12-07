import {
  BookOpen,
  CheckCircle2,
  Layers,
  Trophy,
} from "lucide-react";
import { PsyE4LogoMark } from "@/components/ui/PsyE4Logo";

/**
 * Flat, modern UI preview compositions powered strictly by `lucide-react` icons
 * + official PSY E4 logo mark (zero embossed seals, zero custom icon SVGs)
 * and wired with Pattern 5 - Zoom on Scroll (`data-sr-zoom`) inside clipped frames.
 */

export function HeroCrestMedallion() {
  return (
    <div aria-hidden="true" className="group overflow-hidden rounded-2xl p-1">
      <div
        data-sr-zoom="" suppressHydrationWarning
        data-sr-zoom-min="0.94"
        data-sr-zoom-max="1.03"
        className="flex h-24 w-24 flex-col items-center justify-center gap-2 rounded-2xl border border-white/12 bg-[#153818] p-3 text-[#DCEBCA] sm:h-28 sm:w-28"
      >
        <PsyE4LogoMark size="md" mode="reveal" />
        <span className="text-[9.5px] font-semibold uppercase tracking-wider text-[#CFE1B9]">
          PSY E4
        </span>
      </div>
    </div>
  );
}

/**
 * Compact mobile visual study banner (`md:hidden`) demonstrating
 * Pattern 5 - Zoom on Scroll ("Image grows as it passes") with flat Lucide icons.
 */
export function MobileStudyZoomBanner() {
  return (
    <div
      aria-hidden="true"
      className="overflow-hidden rounded-2xl border border-[#ddead1] bg-[#EEF3E9] p-2.5 md:hidden"
    >
      <div
        data-sr-zoom="" suppressHydrationWarning
        data-sr-zoom-min="0.94"
        data-sr-zoom-max="1.03"
        className="flex items-center justify-between gap-3 rounded-xl border border-[#ddead1] bg-white px-3.5 py-2.5"
      >
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#3F7A2E]">
            Interactive Curriculum
          </p>
          <p className="mt-0.5 text-xs font-semibold leading-snug text-[#0F2E12]">
            Read, Recall, and Compete Weekly
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EEF3E9] text-[#245A1F]">
            <BookOpen className="h-4 w-4" strokeWidth={1.9} />
          </span>
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EEF3E9] text-[#245A1F]">
            <Layers className="h-4 w-4" strokeWidth={1.9} />
          </span>
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#245A1F] text-white">
            <Trophy className="h-4 w-4" strokeWidth={1.9} />
          </span>
        </div>
      </div>
    </div>
  );
}

export function StudyHeroIllustration() {
  return (
    <div
      className="relative mx-auto w-full max-w-md overflow-hidden rounded-2xl border border-[#ddead1] bg-[#EEF3E9]/70 p-4 select-none"
      aria-hidden="true"
    >
      <div
        data-sr-zoom="" suppressHydrationWarning
        data-sr-zoom-min="0.93"
        data-sr-zoom-max="1.03"
        className="space-y-3 rounded-2xl border border-[#ddead1] bg-white p-4 shadow-card"
      >
        {/* Top preview header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#EEF3E9] pb-3">
          <div className="flex items-center gap-2.5">
            <PsyE4LogoMark size="sm" tone="on-light" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#0F2E12]">
                Cognitive &amp; Behavioral Core
              </p>
              <p className="text-[11px] text-[#606F49]">
                Structured Study Workflow
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#EEF3E9] px-2.5 py-1 text-[10.5px] font-semibold text-[#245A1F]">
            <CheckCircle2 className="h-3 w-3" strokeWidth={2} />
            <span>Active</span>
          </span>
        </div>

        {/* Visual hierarchy preview tiles with flat Lucide icons */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-[#EEF3E9] bg-[#F8FAF6] p-2.5">
            <BookOpen className="h-4 w-4 text-[#245A1F]" strokeWidth={1.9} />
            <p className="mt-2 text-xs font-semibold text-[#0F2E12]">Modules</p>
            <p className="text-[10.5px] text-[#606F49]">Auto-saved</p>
          </div>
          <div className="rounded-xl border border-[#EEF3E9] bg-[#F8FAF6] p-2.5">
            <Layers className="h-4 w-4 text-[#245A1F]" strokeWidth={1.9} />
            <p className="mt-2 text-xs font-semibold text-[#0F2E12]">Leitner</p>
            <p className="text-[10.5px] text-[#606F49]">5-box deck</p>
          </div>
          <div className="rounded-xl border border-[#c7ddb5] bg-[#EEF3E9] p-2.5">
            <Trophy className="h-4 w-4 text-[#245A1F]" strokeWidth={1.9} />
            <p className="mt-2 text-xs font-semibold text-[#0F2E12]">Sprints</p>
            <p className="text-[10.5px] text-[#245A1F]">Weekly Rank</p>
          </div>
        </div>

        {/* Clean progress preview bar */}
        <div className="rounded-xl bg-[#0F2E12] px-3.5 py-2.5 text-white">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium text-[#CFE1B9]">Term Retention Target</span>
            <span className="font-semibold text-[#A9C78B]">Box 1 to Box 5</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/12">
            <div className="h-full w-4/5 rounded-full bg-[#6E9A47]" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function MasteryGearsIllustration() {
  return (
    <div className="overflow-hidden rounded-2xl p-1" aria-hidden="true">
      <div
        data-sr-zoom="" suppressHydrationWarning
        data-sr-zoom-min="0.93"
        data-sr-zoom-max="1.03"
        className="flex items-center gap-3 rounded-2xl border border-[#ddead1] bg-white p-3.5 shadow-news"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF3E9] text-[#245A1F]">
          <Layers className="h-5 w-5" strokeWidth={1.9} />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold leading-snug text-[#0F2E12]">
            Spaced Mastery
          </p>
          <p className="text-[11px] leading-snug text-[#606F49]">
            Adaptive Recall Intervals
          </p>
        </div>
      </div>
    </div>
  );
}

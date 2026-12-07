import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ChevronRight,
  Clock,
  HelpCircle,
  Layers,
  Search,
  Trophy,
} from "lucide-react";
import { LeaderboardTable } from "@/components/leaderboard/LeaderboardTable";
import { DashboardDirectoryNav } from "@/components/module/DashboardDirectoryNav";
import {
  HeroCrestMedallion,
  MobileStudyZoomBanner,
  StudyHeroIllustration,
} from "@/components/module/DashboardIllustrations";
import {
  MasteryScrollytelling,
  ModuleHorizontalTrack,
} from "@/components/module/DashboardScrollScenes";
import { ModuleCard } from "@/components/module/ModuleCard";
import { ProgressRing } from "@/components/module/ProgressRing";
import { DashboardPageSkeleton } from "@/components/ui/AnimatedSkeleton";
import { Badge } from "@/components/ui/Badge";
import { loadDashboardData } from "@/lib/data/dashboard";
import { GuestPrompt } from "@/components/guest/GuestMode";
import {
  GuestContinueReading,
  GuestLocalCount,
} from "@/components/guest/GuestProgressViews";
import {
  normalizeCourseName,
  PSYCHOLOGY_COURSE_NAME,
} from "@/lib/course";

function formatQuestionType(qt: string) {
  switch (qt) {
    case "multiple_choice":
      return "Multiple Choice";
    case "identification":
      return "Identification";
    case "true_false":
      return "True / False";
    default:
      return qt;
  }
}

async function DashboardContent() {
  const data = await loadDashboardData();
  const profile = data.profile;
  const isGuest = data.isGuest || !profile;

  const primaryReading = data.continueReading[0] ?? null;
  const primaryHref = primaryReading
    ? primaryReading.last_section_id
      ? `/study/${primaryReading.slug}?s=${primaryReading.last_section_id}`
      : `/study/${primaryReading.slug}`
    : "/study";

  const overallProgress =
    data.libraryModules.length > 0
      ? Math.round(
          data.libraryModules.reduce(
            (acc, m) => acc + (m.progress?.percent ?? 0),
            0,
          ) / data.libraryModules.length,
        )
      : data.continueReading.length > 0
        ? Math.round(
            data.continueReading.reduce((acc, m) => acc + m.percent, 0) /
              data.continueReading.length,
          )
        : 0;

  const directoryItems = [
    {
      num: "01",
      id: "section-reading",
      shortTitle: "Reading",
      title: "Continue Reading",
      meta: `${data.continueReading.length} active`,
      href: "#section-reading",
    },
    {
      num: "02",
      id: "section-practice",
      shortTitle: "Practice",
      title: "Flashcards & Practice",
      meta: `${data.dueFlashcards} due`,
      href: "#section-practice",
    },
    {
      num: "03",
      id: "section-challenges",
      shortTitle: "Challenges",
      title: "Timed Challenges",
      meta: `${data.challenges.length} live`,
      href: "#section-challenges",
    },
    {
      num: "04",
      id: "section-leaderboard",
      shortTitle: "Standing",
      title: "Weekly Standing",
      meta: data.weeklyRank ? `#${data.weeklyRank.rank}` : "Board",
      href: "#section-leaderboard",
    },
    {
      num: "05",
      id: "section-library",
      shortTitle: "Library",
      title: "Module Library",
      meta: `${data.libraryModules.length} open`,
      href: "#section-library",
    },
  ];

  const profileCourse =
    normalizeCourseName(profile?.course) || PSYCHOLOGY_COURSE_NAME;

  const profileSubline = profile
    ? [
        profileCourse,
        profile.year_level ? `Year ${profile.year_level}` : null,
        profile.section ? `Section ${profile.section}` : null,
      ]
        .filter(Boolean)
        .join(" / ")
    : "Browsing as a guest. Your progress is saved on this device only.";

  return (
    <div className="w-full max-w-full overflow-x-clip sm:pb-14">
      {/* HERO BANNER - Pattern 6: Parallax + Pattern 5: Zoom on Scroll (Dark surface with low-contrast border) */}
      <section data-pq-page-header className="relative overflow-hidden bg-[#0F2E12] px-4 pb-10 pt-5 text-white sm:px-6 sm:pb-20 sm:pt-9 lg:px-8 lg:pb-22">
        <div
          aria-hidden="true"
          data-sr-parallax="0.28" suppressHydrationWarning
          className="pq-page-header-glow pointer-events-none absolute -inset-y-10 inset-x-0"
          style={{
            backgroundImage:
              "radial-gradient(circle at 82% 30%, rgba(169,199,139,0.16) 0%, transparent 44%), linear-gradient(135deg, #0F2E12 0%, #153818 56%, #245A1F 100%)",
          }}
        />

        <div className="relative mx-auto flex max-w-7xl items-center justify-between gap-4">
          <div data-sr="left" suppressHydrationWarning className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1 text-[11px] font-medium text-[#CFE1B9] sm:text-xs">
              <span>{profileCourse}</span>
              <ChevronRight className="h-3.5 w-3.5 opacity-75" strokeWidth={2} aria-hidden="true" />
              <span className="text-[#DCEBCA]">Dashboard</span>
            </div>

            <h1 className="mt-1.5 text-xl font-bold text-white sm:mt-2 sm:text-2xl lg:text-[1.75rem]">
              {profile ? `Welcome back, ${profile.display_name}` : "Welcome to PSY E4"}
            </h1>
            <p className="mt-1 break-words text-xs leading-relaxed text-[#CFE1B9]/85 sm:text-sm">
              {profileSubline}
            </p>
          </div>

          {/* Mobile compact progress ring (< sm); Desktop Zoom-on-Scroll Badge (sm+) */}
          <div data-sr="right" suppressHydrationWarning className="shrink-0 sm:hidden">
            <div className="flex flex-col items-center rounded-2xl border border-white/10 bg-[#153818] px-2.5 py-2">
              <ProgressRing
                percent={overallProgress}
                size={40}
                strokeWidth={4}
                tone="dark"
              />
              <span className="mt-1 text-[9.5px] font-semibold uppercase tracking-wider text-[#B5C99A]">
                Overall
              </span>
            </div>
          </div>

          <div data-sr="right" suppressHydrationWarning className="hidden shrink-0 sm:block">
            <HeroCrestMedallion />
          </div>
        </div>
      </section>

      {/* ELEVATED SHEET - Mobile full-bleed rounded-t sheet -> sm+/lg+ 4.webp floating card */}
      <div className="relative z-10 -mt-5 w-full max-w-full sm:mx-auto sm:-mt-12 sm:max-w-7xl sm:px-6 lg:px-8">
        <div className="min-w-0 w-full max-w-full rounded-t-[26px] border-t border-[#ddead1] bg-white px-4 pb-8 pt-6 shadow-sheet sm:rounded-3xl sm:border sm:p-8 sm:shadow-card">
          {isGuest && (
            <GuestPrompt
              compact
              className="mb-6"
              title="You're Browsing as a Guest"
              message="Everything works, and your progress is saved on this device. Create an account or log in to keep it everywhere and join the leaderboard."
            />
          )}
          {/* SPOTLIGHT - Pattern 3: Scroll Triggered + Pattern 5: Zoom on Scroll */}
          <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-12 lg:gap-8">
            <div data-sr="up" suppressHydrationWarning className="min-w-0 space-y-4 md:col-span-7">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="leaf">
                  {primaryReading ? "Continue Study" : "Student Overview"}
                </Badge>
                {data.weeklyRank && (
                  <Badge tone="sage">
                    <Trophy className="h-3 w-3 text-[#3F7A2E]" strokeWidth={2} aria-hidden="true" />
                    <span>
                      Rank #{data.weeklyRank.rank} ({data.weeklyRank.score} pts)
                    </span>
                  </Badge>
                )}
              </div>

              <div className="space-y-2">
                <h2 className="text-xl font-bold text-[#0F2E12] sm:text-2xl">
                  {primaryReading ? primaryReading.title : "PSY E4 Study Hub"}
                </h2>

                <p className="max-w-xl text-xs leading-relaxed text-[#606F49] sm:text-sm">
                  {primaryReading ? (
                    <>
                      <strong className="font-semibold text-[#0F2E12]">
                        {primaryReading.percent}% complete
                      </strong>{" "}
                      with{" "}
                      <strong className="font-semibold text-[#245A1F]">
                        {isGuest ? <GuestLocalCount kind="due" /> : data.dueFlashcards} flashcards
                      </strong>{" "}
                      ready for spaced-repetition review today.
                    </>
                  ) : (
                    <>
                      Read published psychology modules, review key-term flashcards,
                      and compete in weekly timed challenges.
                    </>
                  )}
                </p>
              </div>

              {/* Primary + Secondary CTAs with clear affordance hierarchy (full text on mobile, zero ellipsis) */}
              <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
                <Link
                  href={primaryHref}
                  className="group inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-xl bg-[#245A1F] px-3 py-2.5 text-center text-xs font-semibold leading-tight text-white transition-all duration-200 active:scale-[0.98] hover:bg-[#3F7A2E] sm:px-5 sm:text-sm cursor-pointer"
                >
                  <span>
                    {primaryReading ? "Resume Module" : "Study Library"}
                  </span>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                </Link>
                <Link
                  href="/practice/flashcards"
                  className="inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-xl border border-[#c7ddb5] bg-[#F4F7F1] px-3 py-2.5 text-center text-xs font-semibold leading-tight text-[#245A1F] transition-all duration-200 active:scale-[0.98] hover:border-[#87ab69] hover:bg-[#EEF3E9] sm:px-5 sm:text-sm cursor-pointer"
                >
                  <Layers className="h-4 w-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />
                  <span>
                    Flashcards ({isGuest ? <GuestLocalCount kind="due" /> : data.dueFlashcards})
                  </span>
                </Link>
              </div>

              {/* Compact 4-KPI Strip (Pattern 3: Staggered Scroll Triggered, clean visual hierarchy) */}
              <div
                data-sr-group="" suppressHydrationWarning
                data-sr="up"
                data-sr-stagger="60"
                className="grid grid-cols-4 gap-2 pt-1 sm:gap-3"
              >
                <Link
                  href="/study"
                  data-sr-item="" suppressHydrationWarning
                  className="min-w-0 rounded-xl border border-[#EEF3E9] bg-[#F8FAF6] px-2 py-2.5 text-center transition-colors active:bg-[#EEF3E9] hover:border-[#c7ddb5] sm:p-3 sm:text-left cursor-pointer"
                >
                  <p className="text-[10px] font-medium text-[#606F49] sm:text-xs">
                    Reading
                  </p>
                  <p className="mt-0.5 text-lg font-bold text-[#0F2E12] sm:text-xl">
                    {isGuest ? <GuestLocalCount kind="reading" /> : data.continueReading.length}
                  </p>
                  <p className="hidden text-[11px] text-[#606F49] sm:block">
                    In Progress
                  </p>
                </Link>

                <Link
                  href="/practice/flashcards"
                  data-sr-item="" suppressHydrationWarning
                  className="min-w-0 rounded-xl border border-[#EEF3E9] bg-[#F8FAF6] px-2 py-2.5 text-center transition-colors active:bg-[#EEF3E9] hover:border-[#c7ddb5] sm:p-3 sm:text-left cursor-pointer"
                >
                  <p className="text-[10px] font-medium text-[#606F49] sm:text-xs">
                    Due
                  </p>
                  <p className="mt-0.5 text-lg font-bold text-[#245A1F] sm:text-xl">
                    {isGuest ? <GuestLocalCount kind="due" /> : data.dueFlashcards}
                  </p>
                  <p className="hidden text-[11px] text-[#606F49] sm:block">
                    Review Deck
                  </p>
                </Link>

                <Link
                  href="/challenge/leaderboard"
                  data-sr-item="" suppressHydrationWarning
                  className="min-w-0 rounded-xl border border-[#EEF3E9] bg-[#F8FAF6] px-2 py-2.5 text-center transition-colors active:bg-[#EEF3E9] hover:border-[#c7ddb5] sm:p-3 sm:text-left cursor-pointer"
                >
                  <p className="text-[10px] font-medium text-[#606F49] sm:text-xs">
                    Rank
                  </p>
                  <p className="mt-0.5 text-lg font-bold text-[#0F2E12] sm:text-xl">
                    {data.weeklyRank ? `#${data.weeklyRank.rank}` : "None"}
                  </p>
                  <p className="hidden text-[11px] text-[#606F49] sm:block">
                    {data.weeklyRank ? `${data.weeklyRank.score} pts` : "Unranked"}
                  </p>
                </Link>

                <Link
                  href="/challenge"
                  data-sr-item="" suppressHydrationWarning
                  className="min-w-0 rounded-xl border border-[#EEF3E9] bg-[#F8FAF6] px-2 py-2.5 text-center transition-colors active:bg-[#EEF3E9] hover:border-[#c7ddb5] sm:p-3 sm:text-left cursor-pointer"
                >
                  <p className="text-[10px] font-medium text-[#606F49] sm:text-xs">
                    Live
                  </p>
                  <p className="mt-0.5 text-lg font-bold text-[#0F2E12] sm:text-xl">
                    {data.challenges.length}
                  </p>
                  <p className="hidden text-[11px] text-[#606F49] sm:block">
                    Challenges
                  </p>
                </Link>
              </div>

              {/* Mobile compact Zoom-on-Scroll visual card (Pattern 5 on phones) */}
              <MobileStudyZoomBanner />
            </div>

            {/* Desktop Zoom-on-Scroll Hero UI Preview (Pattern 5 on md+) */}
            <div data-sr="right" suppressHydrationWarning className="hidden min-w-0 md:col-span-5 md:block">
              <StudyHeroIllustration />
            </div>
          </div>

          <hr className="my-6 border-[#EEF3E9] sm:my-8" />

          {/* TWO-COLUMN WORKSPACE (4.webp Sticky Left Directory + Right Choreographed Sections) */}
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
            {/* LEFT COLUMN (Desktop lg+): Sticky "In this dashboard" Card with Profile-menu gliding & delayed hover */}
            <aside
              data-sr="left" suppressHydrationWarning
              className="hidden min-w-0 space-y-5 lg:sticky lg:top-22 lg:col-span-4 lg:block"
            >
              <DashboardDirectoryNav
                items={directoryItems}
                overallProgress={overallProgress}
              />
            </aside>

            {/* RIGHT COLUMN: Sticky Search + Jump Rail + Sections 01-05 */}
            <div className="min-w-0 w-full max-w-full space-y-8 lg:col-span-8">
              {/* Quick Search & Section Jump Rail (kept non-sticky on Dashboard so section handoff headers & mobile scrollytelling never collide) */}
              <div
                data-sr="up" suppressHydrationWarning
                className="min-w-0 rounded-2xl border border-[#ddead1] bg-white p-3 shadow-news sm:p-3.5"
              >
                <label
                  htmlFor="dashboard-search"
                  className="sr-only"
                >
                  Find a Topic or Term
                </label>
                <form
                  action="/search"
                  method="get"
                  className="flex h-11 w-full max-w-full items-center gap-2 rounded-xl border border-[#c7ddb5] bg-[#FAFDF8] pl-3.5 pr-1.5 transition-all duration-150 focus-within:border-[#3F7A2E] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#A9C78B]/50"
                >
                  <Search
                    className="h-4 w-4 shrink-0 text-[#245A1F]"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  <input
                    id="dashboard-search"
                    name="q"
                    type="search"
                    enterKeyHint="search"
                    placeholder="Search modules, sections, or key terms..."
                    className="w-0 min-w-0 flex-1 bg-transparent text-base text-[#0F2E12] placeholder:text-[#606F49] focus:outline-none md:text-sm"
                  />
                  <button
                    type="submit"
                    className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg bg-[#245A1F] px-3.5 text-xs font-semibold text-white transition-colors active:scale-95 hover:bg-[#3F7A2E] cursor-pointer"
                  >
                    Search
                  </button>
                </form>

                {/* Pattern 4: Scroll-Spy Jump Rail (< lg) */}
                <nav
                  aria-label="Dashboard sections"
                  className="pq-scroll-x mt-2.5 flex w-full max-w-full min-w-0 items-center gap-1.5 lg:hidden"
                >
                  {directoryItems.map((item) => (
                    <a
                      key={item.num}
                      href={item.href}
                      data-sr-spy-link={item.id}
                      className="inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-xl border border-[#ddead1] bg-white px-3 py-1 text-xs font-semibold text-[#245A1F] transition-colors active:bg-[#ddead1] data-[active=true]:border-[#245A1F] data-[active=true]:bg-[#245A1F] data-[active=true]:text-white cursor-pointer"
                    >
                      <span className="font-bold opacity-85">{item.num}</span>
                      <span>{item.shortTitle}</span>
                    </a>
                  ))}
                </nav>
              </div>

              {/* SECTION 01: Continue Reading - Pattern 1: Sticky Positioning ("Headers pin, then hand off") */}
              <section
                id="section-reading"
                className="relative min-w-0 scroll-mt-20 space-y-4"
              >
                <div className="pq-sticky-handoff flex items-center justify-between gap-2 border-b border-[#EEF3E9] bg-white/95 py-2.5 backdrop-blur-md">
                  <div className="flex min-w-0 items-baseline gap-2.5">
                    <span className="text-base font-bold text-[#3F7A2E] sm:text-lg">
                      01
                    </span>
                    <h3 className="text-lg font-bold leading-snug text-[#0F2E12] sm:text-xl">
                      Continue Reading
                    </h3>
                  </div>
                  <Link
                    href="/study"
                    className="group inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#245A1F] transition-colors hover:bg-[#EEF3E9] cursor-pointer"
                  >
                    <span>All Modules</span>
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  </Link>
                </div>

                {isGuest ? (
                  <GuestContinueReading
                    modules={data.libraryModules.map((m) => ({ id: m.id, slug: m.slug, title: m.title }))}
                  />
                ) : data.continueReading.length === 0 ? (
                  <div className="rounded-2xl border border-[#ddead1] bg-[#F8FAF6] p-4 text-xs text-[#606F49] sm:p-5 sm:text-sm">
                    <p className="font-semibold text-[#0F2E12]">
                      No modules in progress yet.
                    </p>
                    <p className="mt-1">
                      Open the{" "}
                      <Link href="/study" className="font-semibold text-[#245A1F] underline cursor-pointer">
                        Study Library
                      </Link>{" "}
                      to start reading your first psychology module.
                    </p>
                  </div>
                ) : (
                  <div
                    data-sr-group="" suppressHydrationWarning
                    data-sr="up"
                    data-sr-stagger="65"
                    className="space-y-3"
                  >
                    {data.continueReading.map((mod) => {
                      const href = mod.last_section_id
                        ? `/study/${mod.slug}?s=${mod.last_section_id}`
                        : `/study/${mod.slug}`;
                      return (
                        <Link
                          key={mod.id}
                          href={href}
                          data-sr-item="" suppressHydrationWarning
                          className="group flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-[#ddead1] bg-white p-4 shadow-news active:scale-[0.99] hover:border-[#87ab69] cursor-pointer"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-3.5">
                            <ProgressRing percent={mod.percent} size={42} />
                            <div className="min-w-0 flex-1">
                              <h4 className="break-words text-sm font-bold leading-snug text-[#0F2E12] transition-colors group-hover:text-[#245A1F] sm:text-base">
                                {mod.title}
                              </h4>
                              <div className="mt-1.5 flex items-center gap-2.5">
                                <div className="h-1.5 max-w-36 flex-1 overflow-hidden rounded-full bg-[#EEF3E9]">
                                  <div
                                    className="h-full rounded-full bg-[#3F7A2E]"
                                    style={{ width: `${mod.percent}%` }}
                                  />
                                </div>
                                <span className="shrink-0 text-[11px] font-medium text-[#606F49]">
                                  {mod.percent}% read
                                </span>
                              </div>
                            </div>
                          </div>

                          <span className="pq-group-hover-accent-foreground inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border border-[#ddead1] bg-[#F8FAF6] px-3 text-xs font-semibold text-[#245A1F] transition-colors group-hover:border-[#245A1F] group-hover:bg-[#245A1F] group-hover:text-white">
                            <span className="hidden sm:inline">Continue</span>
                            <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* SECTION 02: Flashcards & Practice - Pattern 1 (Sticky Handoff) + Pattern 8 (Scrollytelling) */}
              <section
                id="section-practice"
                className="relative min-w-0 scroll-mt-20 space-y-4"
              >
                <div className="pq-sticky-handoff flex items-center justify-between gap-2 border-b border-[#EEF3E9] bg-white/95 py-2.5 backdrop-blur-md">
                  <div className="flex min-w-0 items-baseline gap-2.5">
                    <span className="text-base font-bold text-[#3F7A2E] sm:text-lg">
                      02
                    </span>
                    <h3 className="text-lg font-bold leading-snug text-[#0F2E12] sm:text-xl">
                      Flashcards &amp; Practice
                    </h3>
                  </div>
                  <Link
                    href="/practice"
                    className="group inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#245A1F] transition-colors hover:bg-[#EEF3E9] cursor-pointer"
                  >
                    <span>Practice Hub</span>
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  </Link>
                </div>

                <MasteryScrollytelling dueFlashcards={data.dueFlashcards} />
              </section>

              {/* SECTION 03: Timed Challenges - Pattern 1 (Sticky Handoff) */}
              <section
                id="section-challenges"
                className="relative min-w-0 scroll-mt-20 space-y-4"
              >
                <div className="pq-sticky-handoff flex items-center justify-between gap-2 border-b border-[#EEF3E9] bg-white/95 py-2.5 backdrop-blur-md">
                  <div className="flex min-w-0 items-baseline gap-2.5">
                    <span className="text-base font-bold text-[#3F7A2E] sm:text-lg">
                      03
                    </span>
                    <h3 className="text-lg font-bold leading-snug text-[#0F2E12] sm:text-xl">
                      Timed Challenges
                    </h3>
                  </div>
                  <Link
                    href="/challenge"
                    className="group inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#245A1F] transition-colors hover:bg-[#EEF3E9] cursor-pointer"
                  >
                    <span>All Challenges</span>
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  </Link>
                </div>

                {data.challenges.length === 0 ? (
                  <div className="rounded-2xl border border-[#ddead1] bg-[#F8FAF6] p-4 text-xs text-[#606F49] sm:p-5 sm:text-sm">
                    No timed challenges are open right now. Check back soon.
                  </div>
                ) : (
                  <div
                    data-sr-group="" suppressHydrationWarning
                    data-sr="up"
                    data-sr-stagger="70"
                    className="pq-scroll-x flex w-full max-w-full min-w-0 gap-3 md:grid md:grid-cols-2 md:gap-4 md:overflow-visible md:pb-0"
                  >
                    {data.challenges.map((challenge) => {
                      const minutes = Math.max(
                        1,
                        Math.round(challenge.time_limit_seconds / 60),
                      );
                      return (
                        <article
                          key={challenge.id}
                          data-sr-item="" suppressHydrationWarning
                          className="flex w-[85%] shrink-0 flex-col justify-between rounded-2xl border border-[#ddead1] bg-white p-4 shadow-news sm:w-[76%] sm:p-5 md:w-auto md:min-w-0 md:shrink"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <Badge tone={challenge.playedThisWeek ? "sage" : "moss"}>
                                {challenge.playedThisWeek
                                  ? "Counted"
                                  : "Weekly Ranked"}
                              </Badge>
                              <div className="flex items-center gap-2 text-[11px] font-medium text-[#606F49]">
                                <span className="inline-flex items-center gap-1">
                                  <HelpCircle className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                                  <span>{challenge.question_count}</span>
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                                  <span>{minutes}m</span>
                                </span>
                              </div>
                            </div>

                            <h4 className="mt-3 text-base font-bold text-[#0F2E12]">
                              {challenge.title}
                            </h4>
                            {challenge.description && (
                              <p className="mt-1 text-xs leading-relaxed text-[#606F49]">
                                {challenge.description}
                              </p>
                            )}

                            <div className="mt-3 flex flex-wrap gap-1.5">
                              {challenge.question_types.map((qt) => (
                                <span
                                  key={qt}
                                  className="rounded-md bg-[#EEF3E9] px-2 py-0.5 text-[10.5px] font-medium text-[#245A1F]"
                                >
                                  {formatQuestionType(qt)}
                                </span>
                              ))}
                            </div>
                          </div>

                          <div className="mt-4 flex items-center justify-between border-t border-[#EEF3E9] pt-3">
                            <span className="text-xs font-medium text-[#606F49]">
                              {challenge.best
                                ? `Best: ${challenge.best.score} pts`
                                : "No attempt yet"}
                            </span>
                            <Link
                              href="/challenge"
                              className="group inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[#245A1F] px-3.5 py-1.5 text-xs font-semibold text-white transition-all duration-200 active:scale-95 hover:bg-[#3F7A2E] cursor-pointer"
                            >
                              <span>Enter</span>
                              <ArrowRight
                                className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                                strokeWidth={2}
                                aria-hidden="true"
                              />
                            </Link>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* SECTION 04: Weekly Standing - Pattern 1 (Sticky Handoff) + Pattern 3 (Scroll Triggered) */}
              <section
                id="section-leaderboard"
                className="relative min-w-0 scroll-mt-20 space-y-4"
              >
                <div className="pq-sticky-handoff flex flex-wrap items-center justify-between gap-2 border-b border-[#EEF3E9] bg-white/95 py-2.5 backdrop-blur-md">
                  <div className="flex min-w-0 items-baseline gap-2.5">
                    <span className="text-base font-bold text-[#3F7A2E] sm:text-lg">
                      04
                    </span>
                    <h3 className="text-lg font-bold leading-snug text-[#0F2E12] sm:text-xl">
                      Weekly Standing
                    </h3>
                  </div>
                  <span className="text-xs text-[#606F49]">
                    First weekly attempt counts
                  </span>
                </div>

                <div data-sr="up" suppressHydrationWarning className="space-y-3">
                  <LeaderboardTable
                    rows={data.weeklyLeaderboard}
                    weeklyRank={data.weeklyRank}
                  />
                  {isGuest && (
                    <GuestPrompt
                      compact
                      title="To View the Full Leaderboard, Log In"
                      message="Guests see the top 5 with names hidden, and guest runs aren't ranked. Log in or create an account to see every rank and join the board."
                    />
                  )}
                </div>
              </section>

              {/* SECTION 05: Module Library - Pattern 1 (Sticky Handoff) + Pattern 7 (Horizontal Scroll) */}
              <section
                id="section-library"
                className="relative min-w-0 scroll-mt-20 space-y-4"
              >
                <div className="pq-sticky-handoff flex items-center justify-between gap-2 border-b border-[#EEF3E9] bg-white/95 py-2.5 backdrop-blur-md">
                  <div className="flex min-w-0 items-baseline gap-2.5">
                    <span className="text-base font-bold text-[#3F7A2E] sm:text-lg">
                      05
                    </span>
                    <h3 className="text-lg font-bold leading-snug text-[#0F2E12] sm:text-xl">
                      Module Library
                    </h3>
                  </div>
                  <Link
                    href="/study"
                    className="group inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#245A1F] transition-colors hover:bg-[#EEF3E9] cursor-pointer"
                  >
                    <span>Browse All</span>
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  </Link>
                </div>

                {data.libraryModules.length === 0 ? (
                  <div className="rounded-2xl border border-[#ddead1] bg-[#F8FAF6] p-4 text-xs text-[#606F49] sm:p-5 sm:text-sm">
                    New psychology modules will appear here as soon as they are
                    published.
                  </div>
                ) : data.libraryModules.length > 1 ? (
                  <ModuleHorizontalTrack modules={data.libraryModules.slice(0, 5)} />
                ) : (
                  <div
                    data-sr-group="" suppressHydrationWarning
                    data-sr="up"
                    data-sr-stagger="60"
                    className="grid grid-cols-1 gap-4 md:grid-cols-2"
                  >
                    {data.libraryModules.map((module) => (
                      <ModuleCard key={module.id} module={module} />
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardPageSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}

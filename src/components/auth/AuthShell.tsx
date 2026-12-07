import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  KeyRound,
  Layers,
  ShieldCheck,
  Sparkles,
  Timer,
} from "lucide-react";
import { HeroCrestMedallion } from "@/components/module/DashboardIllustrations";
import { AnimatedContentSwap, BlurText } from "@/components/ui/MotionPrimitives";
import { PsyE4LogoMark } from "@/components/ui/PsyE4Logo";

const EYEBROWS = {
  login: { label: "Welcome Back", icon: ShieldCheck },
  signup: { label: "New Student", icon: Sparkles },
  recovery: { label: "Account Recovery", icon: KeyRound },
} as const;

const MOBILE_FEATURES = [
  { icon: BookOpen, label: "Course Modules" },
  { icon: Layers, label: "Flashcards" },
  { icon: Timer, label: "Timed Sprints" },
];

export function AuthShell({
  activeTab,
  heading,
  subheading,
  nextPath,
  children,
}: {
  activeTab?: "login" | "signup" | "recovery";
  heading: string;
  subheading: string;
  nextPath?: string;
  children: React.ReactNode;
}) {
  const loginHref = nextPath
    ? `/login?next=${encodeURIComponent(nextPath)}`
    : "/login";
  const signupHref = nextPath
    ? `/signup?next=${encodeURIComponent(nextPath)}`
    : "/signup";
  const eyebrow = EYEBROWS[activeTab ?? "login"];
  const EyebrowIcon = eyebrow.icon;

  return (
    <div className="w-full max-w-full overflow-x-clip sm:pb-12">
      {/* Mobile-First Compact Deep Moss Header with Pattern 6 - Parallax backdrop */}
      <section data-pq-page-header="" className="relative overflow-hidden bg-[#0F2E12] px-4 pb-10 pt-5 text-white sm:px-6 sm:pb-18 sm:pt-9 lg:px-8">
        <div
          aria-hidden="true"
          data-sr-parallax="0.26" suppressHydrationWarning
          className="pq-page-header-glow pointer-events-none absolute -inset-y-8 inset-x-0"
          style={{
            backgroundImage:
              "radial-gradient(circle at 82% 30%, rgba(169,199,139,0.16) 0%, transparent 45%), linear-gradient(135deg, #0F2E12 0%, #163B19 58%, #245A1F 100%)",
          }}
        />

        {/* Mobile-only decorative rings (the crest medallion takes over from sm+) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-12 h-44 w-44 rounded-full border border-white/10 sm:hidden"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-4 -top-2 h-24 w-24 rounded-full border border-[#A9C78B]/20 sm:hidden"
        />

        <div className="relative mx-auto flex max-w-5xl items-center justify-between gap-4">
          <div className="min-w-0 max-w-xl">
            <span className="mb-2.5 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#CFE1B9] sm:text-[11px]">
              <EyebrowIcon className="h-3.5 w-3.5 text-[#A9C78B]" strokeWidth={2} aria-hidden="true" />
              <span>{eyebrow.label}</span>
            </span>
            <div className="flex items-center gap-3">
              <BlurText
                as="h1"
                text={heading}
                triggerKey={activeTab ?? heading}
                className="text-xl font-bold text-white sm:text-3xl"
              />
            </div>

            <p className="mt-1.5 text-xs leading-relaxed text-[#CFE1B9]/90 sm:text-sm">
              {subheading}
            </p>

            {/* Compact feature chips: mirror the lg+ highlights panel on smaller screens */}
            {activeTab !== "recovery" && (
              <ul className="mt-4 flex flex-wrap gap-1.5 lg:hidden">
                {MOBILE_FEATURES.map(({ icon: Icon, label }) => (
                  <li
                    key={label}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#163B19]/80 px-2.5 py-1 text-[11px] font-medium text-[#DCEBCA]"
                  >
                    <Icon className="h-3.5 w-3.5 text-[#A9C78B]" strokeWidth={1.9} aria-hidden="true" />
                    <span>{label}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="hidden shrink-0 sm:block">
            <HeroCrestMedallion />
          </div>
        </div>
      </section>

      {/* Mobile-First Full-Bleed Bottom Sheet -> sm Centered Card -> lg Two-Column Split */}
      <div className="relative z-10 -mt-5 w-full max-w-full sm:mx-auto sm:-mt-10 sm:max-w-lg sm:px-6 lg:max-w-5xl lg:px-8">
        <div className="min-w-0 w-full max-w-full overflow-hidden rounded-t-[26px] border-t border-[#ddead1] bg-white shadow-sheet sm:rounded-3xl sm:border sm:shadow-card lg:grid lg:grid-cols-12">
          {/* Left Institutional Highlights Panel (Desktop lg+) */}
          <aside data-pq-page-header="" className="hidden min-w-0 flex-col justify-between bg-[#0F2E12] p-8 text-white lg:col-span-5 lg:flex">
            <div className="space-y-6">
              <div>
                <div className="flex items-center gap-3">
                  <PsyE4LogoMark size="md" mode="reveal" />
                  <span className="inline-flex items-center rounded-full border border-white/10 bg-[#163B19] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#A9C78B]">
                    PSY E4 Academic Hub
                  </span>
                </div>
                <h2 className="mt-4 text-2xl font-bold text-white">
                  Read, Practice, and Master Core Psychology.
                </h2>
              </div>

              <ul className="space-y-4 text-sm text-[#CFE1B9]">
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#163B19] text-[#A9C78B]">
                    <BookOpen className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-semibold text-white">Curated Course Modules</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#B5C99A]">
                      Structured psychology readings with automatic section progress
                      and key-term glossaries.
                    </p>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#163B19] text-[#A9C78B]">
                    <Layers className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-semibold text-white">Leitner Spaced Repetition</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#B5C99A]">
                      Every bolded key term feeds into your 5-box flashcard deck and
                      weak-spot drills.
                    </p>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#163B19] text-[#A9C78B]">
                    <Timer className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-semibold text-white">Weekly Timed Sprints</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#B5C99A]">
                      Test accuracy and recall speed on the department leaderboard.
                    </p>
                  </div>
                </li>
              </ul>
            </div>

            <div className="mt-8 rounded-2xl border border-white/10 bg-[#153818] p-4 text-xs text-[#B5C99A]">
              <p className="inline-flex items-center gap-1.5 font-semibold text-[#DCEBCA]">
                <ShieldCheck className="h-4 w-4 text-[#A9C78B]" strokeWidth={2} aria-hidden="true" />
                <span>University Account Security</span>
              </p>
              <p className="mt-1 leading-relaxed">
                Sign in with either your unique username or registered email address.
              </p>
            </div>
          </aside>

          {/* Right Form Container (Mobile-First Primary View) */}
          <div className="min-w-0 px-4 pb-8 pt-5 sm:p-8 lg:col-span-7 lg:p-10">
            {(activeTab === "login" || activeTab === "signup") && (
              <div
                role="tablist"
                aria-label="Authentication mode"
                className="relative mb-6 grid grid-cols-2 gap-1 rounded-xl border border-[#ddead1] bg-[#EEF3E9] p-1 cursor-pointer"
              >
                {/* Gliding light-green active tab indicator */}
                <span
                  aria-hidden="true"
                  className={`pq-nav-active-pill pointer-events-none absolute bottom-1 top-1 w-[calc(50%-0.25rem)] rounded-lg bg-[#DCEBCA] shadow-2xs transition-transform duration-260 ease-[var(--pq-ease-out)] ${
                    activeTab === "signup"
                      ? "translate-x-[calc(100%+0.25rem)] left-1"
                      : "translate-x-0 left-1"
                  }`}
                />
                <Link
                  href={loginHref}
                  role="tab"
                  aria-selected={activeTab === "login"}
                  className={`cursor-pointer relative z-10 flex min-h-10 min-w-0 items-center justify-center rounded-lg text-center text-[13px] font-semibold sm:text-sm transition-colors duration-200 outline-none ${
                    activeTab === "login"
                      ? "pq-nav-active-text pq-nav-active-accent-text text-[#0F2E12]"
                      : "text-[#4b6043] hover:text-[#0F2E12]"
                  }`}
                >
                  Sign In
                </Link>
                <Link
                  href={signupHref}
                  role="tab"
                  aria-selected={activeTab === "signup"}
                  className={`cursor-pointer relative z-10 flex min-h-10 min-w-0 items-center justify-center rounded-lg text-center text-[13px] font-semibold sm:text-sm transition-colors duration-200 outline-none ${
                    activeTab === "signup"
                      ? "pq-nav-active-text pq-nav-active-accent-text text-[#0F2E12]"
                      : "text-[#4b6043] hover:text-[#0F2E12]"
                  }`}
                >
                  Register
                </Link>
              </div>
            )}

            <AnimatedContentSwap
              swapKey={activeTab ?? heading}
              direction={activeTab === "signup" ? "forward" : "fade"}
            >
              {children}
            </AnimatedContentSwap>
            {activeTab !== "recovery" && (
              // Signing in is optional: one soft panel, no extra divider lines.
              <div className="pq-guest-prompt mt-6 flex flex-col gap-3 rounded-2xl border border-[#DFE4D8] bg-[#EDF0EA] p-4 sm:flex-row sm:items-center sm:justify-between dark:border-white/10 dark:bg-[#1A2A1C]">
                <div className="min-w-0 text-center sm:text-left">
                  <p className="pq-guest-prompt-title text-sm font-semibold text-[#0F2E12] dark:text-[#ECF6E5]">Just looking around?</p>
                  <p className="pq-guest-prompt-message mt-0.5 text-[11px] leading-relaxed text-[#606F49] sm:text-xs dark:text-[#B5C99A]">
                    Progress stays on this device and isn&apos;t ranked.
                  </p>
                </div>
                <Link
                  href={nextPath && !nextPath.startsWith("/account") ? nextPath : "/"}
                  className="pq-guest-prompt-login group inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#b3cf99] bg-white px-4 py-2 text-sm font-semibold text-[#245A1F] transition-colors hover:border-[#3F7A2E] hover:bg-[#FAFDF8] active:scale-[0.99] dark:border-white/15 dark:bg-[#1B331F] dark:text-[#DCEBCA] dark:hover:bg-[#25452A] cursor-pointer"
                >
                  <span>Continue as a Guest</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

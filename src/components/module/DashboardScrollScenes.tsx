"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useIsGuest } from "@/components/guest/GuestMode";
import { guestAwareProgress, useGuestReading } from "@/components/guest/GuestProgressViews";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import type { LibraryModule } from "@/lib/data/modules";
import { ProgressRing } from "@/components/module/ProgressRing";
import { Badge } from "@/components/ui/Badge";
import { getPreferredScrollBehavior } from "@/lib/scroll-behavior";

type StageDefinition = {
  idx: number;
  badge: string;
  badgeTone: "moss" | "leaf" | "sage";
  title: string;
  copy: string;
  highlights: string[];
  cta: string;
  href: string;
};

/**
 * Pattern 8 + Pattern 2 - Scrollytelling with Stage-Synced Panel Hover,
 * and Smooth Staggered Element/Text Reveals ("Steps play, scene stays put").
 */
export function MasteryScrollytelling({
  dueFlashcards,
}: {
  dueFlashcards: number;
}) {
  const [activeStep, setActiveStep] = useState(0);
  const [revealedSteps, setRevealedSteps] = useState<boolean[]>([
    true,
    false,
    false,
  ]);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneCardRef = useRef<HTMLDivElement | null>(null);
  const stepRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.pqDashboardPracticeSnap = "true";
    return () => {
      delete root.dataset.pqDashboardPracticeSnap;
    };
  }, []);

  const steps: StageDefinition[] = [
    {
      idx: 0,
      badge: `${dueFlashcards} Due Today`,
      badgeTone: "moss",
      title: "Leitner Spaced-Repetition Deck",
      copy: "Every bolded key term in published modules automatically enters Box 1 and advances up to Box 5 as you recall definitions accurately.",
      highlights: ["Box 1 to Box 5", "Auto-synced terms", "Daily intervals"],
      cta: "Review Due Flashcards",
      href: "/practice/flashcards",
    },
    {
      idx: 1,
      badge: "Untimed Builder",
      badgeTone: "leaf",
      title: "Custom Multi-Format Practice",
      copy: "Combine Multiple Choice, Identification, and True/False items from any module with immediate per-item feedback and explanations.",
      highlights: ["MCQ / ID / T-F", "Instant rationales", "Any module"],
      cta: "Start Custom Practice",
      href: "/practice",
    },
    {
      idx: 2,
      badge: "Adaptive Focus",
      badgeTone: "sage",
      title: "Targeted Weak-Spot Drills",
      copy: "PSY E4 tracks missed terms across past attempts and assembles focused recovery rounds until tricky concepts stick.",
      highlights: ["Missed-item queue", "Accuracy tracking", "Mastery lock-in"],
      cta: "Drill Weak Spots",
      href: "/practice/weak-spots",
    },
  ];

  // Dynamically measure both the section's sticky handoff bar and the pinned scene cradle
  // so mobile storytelling panels never tuck or clip above under the sticky stack.
  useEffect(() => {
    const container = containerRef.current;
    const scene = sceneCardRef.current;
    if (!container || !scene) return;

    const handoffEl = container
      .closest("section")
      ?.querySelector<HTMLElement>(".pq-sticky-handoff");

    const updateOffsets = () => {
      const handoffH = handoffEl ? handoffEl.offsetHeight : 46;
      const sceneH = scene.offsetHeight;
      container.style.setProperty("--pq-handoff-h", `${handoffH}px`);
      container.style.setProperty("--pq-scrolly-scene-h", `${sceneH}px`);
      container.style.setProperty(
        "--pq-scrolly-offset-top",
        `${handoffH + sceneH + 14}px`,
      );
    };

    updateOffsets();

    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(updateOffsets);
      ro.observe(scene);
      if (handoffEl) ro.observe(handoffEl);
      return () => ro.disconnect();
    }

    window.addEventListener("resize", updateOffsets, { passive: true });
    return () => window.removeEventListener("resize", updateOffsets);
  }, []);

  // Observe step panels for smooth staggered element/text entrance + active stage tracking
  useEffect(() => {
    const nodes = stepRefs.current.filter(
      (n): n is HTMLDivElement => n !== null,
    );
    if (nodes.length === 0 || typeof window === "undefined") {
      return;
    }

    let revealObserver: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      revealObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              const idx = Number(
                (entry.target as HTMLElement).dataset.scrollyStep || 0,
              );
              setRevealedSteps((prev) => {
                if (prev[idx]) return prev;
                const next = [...prev];
                next[idx] = true;
                return next;
              });
              revealObserver?.unobserve(entry.target);
            }
          });
        },
        { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
      );
      nodes.forEach((node) => revealObserver?.observe(node));
    }

    let rafId = 0;

    const computeStepAnchor = (el: HTMLElement) => {
      if (window.innerWidth < 640 && sceneCardRef.current) {
        const sceneBottom = sceneCardRef.current.getBoundingClientRect().bottom;
        if (sceneBottom > 0) return sceneBottom + 14;
      }
      const marginTop =
        parseFloat(window.getComputedStyle(el).scrollMarginTop) || 140;
      return marginTop;
    };

    const syncActiveStageFromScroll = () => {
      const anchorY = computeStepAnchor(nodes[0]);
      const vh = window.innerHeight || 1;
      const readingFocusY =
        window.innerWidth < 640
          ? Math.min(vh * 0.72, anchorY + 76)
          : Math.min(vh * 0.56, anchorY + 64);

      let bestIdx = 0;
      let bestDist = Number.POSITIVE_INFINITY;

      nodes.forEach((node, i) => {
        const rect = node.getBoundingClientRect();
        const centerDist = Math.abs(rect.top + rect.height * 0.25 - readingFocusY);
        if (centerDist < bestDist) {
          bestDist = centerDist;
          bestIdx = i;
        }
      });

      setActiveStep((prev) => (prev === bestIdx ? prev : bestIdx));
      setRevealedSteps((prev) => {
        if (prev[bestIdx]) return prev;
        const next = [...prev];
        next[bestIdx] = true;
        return next;
      });
    };

    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        syncActiveStageFromScroll();
      });
    };

    syncActiveStageFromScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      revealObserver?.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const jumpToStage = useCallback((idx: number) => {
    setActiveStep(idx);
    setRevealedSteps((prev) => {
      const next = [...prev];
      next[idx] = true;
      return next;
    });
    const el = stepRefs.current[idx];
    if (!el || typeof window === "undefined") return;

    if (window.innerWidth < 640 && sceneCardRef.current) {
      const container = containerRef.current;
      const headerH =
        parseFloat(
          getComputedStyle(document.documentElement).getPropertyValue(
            "--pq-header-h",
          ),
        ) || 56;
      const handoffH = container
        ? parseFloat(container.style.getPropertyValue("--pq-handoff-h")) || 46
        : 46;
      const pinnedTotal = headerH + handoffH + sceneCardRef.current.offsetHeight + 12;
      const targetY =
        window.scrollY + el.getBoundingClientRect().top - pinnedTotal;
      window.scrollTo({
        top: Math.max(0, targetY),
        behavior: getPreferredScrollBehavior(),
      });
      return;
    }

    el.scrollIntoView({
      behavior: getPreferredScrollBehavior(),
      block: "start",
    });
  }, []);

  return (
    <div
      ref={containerRef}
      data-sr-scrolly=""
      className="grid min-w-0 grid-cols-1 items-start gap-3 sm:grid-cols-12 sm:gap-6"
    >
      {/* PINNED SCENE ("Scene stays put" on mobile & desktop; opaque mobile cradle prevents any panel text bleed or top cutoff) */}
      <div
        ref={sceneCardRef}
        className="sticky top-[calc(var(--pq-header-h,56px)+var(--pq-handoff-h,44px))] z-15 -mx-1 min-w-0 border-b border-[#EEF3E9] bg-white/98 px-1 pb-2.5 pt-1.5 backdrop-blur-md sm:col-span-5 sm:top-[calc(var(--pq-header-h,64px)+3.5rem)] sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none"
      >
        <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#0F2E12] p-3.5 text-white shadow-card sm:p-5">
          {/* Smooth Animated Title Header + Interactive Step Dots (title only) */}
          <div className="relative flex items-center justify-between gap-3">
            <div className="grid min-w-0 flex-1 grid-cols-1 overflow-hidden">
              {steps.map((s) => (
                <div
                  key={s.title}
                  data-scene-active={activeStep === s.idx ? "true" : "false"}
                  aria-hidden={activeStep !== s.idx}
                  className="pq-stage-scene [grid-area:1/1] flex min-w-0 items-center gap-2"
                >
                  <span className="h-2 w-2 shrink-0 rounded-full bg-[#A9C78B]" />
                  <span className="text-xs font-semibold leading-snug text-[#DCEBCA] sm:text-sm">
                    {s.title}
                  </span>
                </div>
              ))}
            </div>

            <div
              className="flex shrink-0 items-center gap-1.5 cursor-pointer"
              role="tablist"
              aria-label="Practice modes"
            >
              {steps.map((s) => (
                <button
                  key={s.idx}
                  type="button"
                  role="tab"
                  aria-selected={activeStep === s.idx}
                  aria-label={s.title}
                  onClick={() => jumpToStage(s.idx)}
                  className={`h-2 rounded-full transition-all duration-250 cursor-pointer ${
                    activeStep === s.idx
                      ? "w-6 bg-[#A9C78B]"
                      : "w-2 bg-white/25 hover:bg-white/50"
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Elevated lighter dark card (#153818) for clean dark-mode depth without harsh borders */}
          <div className="relative mt-2.5 grid grid-cols-1 overflow-hidden rounded-xl border border-white/10 bg-[#153818] p-2.5 sm:mt-3.5 sm:p-4">
            {/* SCENE 1: 5-Box Leitner Spaced-Repetition Queue */}
            <div
              data-scene-active={activeStep === 0 ? "true" : "false"}
              aria-hidden={activeStep !== 0}
              className="pq-stage-scene [grid-area:1/1] space-y-2.5"
            >
              <div
                style={{ "--stagger": "35ms" } as React.CSSProperties}
                className="pq-stage-el flex items-center justify-between text-[11px] text-[#CFE1B9]"
              >
                <span className="font-semibold text-white">
                  5-Box Leitner Queue
                </span>
                <span className="rounded-full bg-[#245A1F] px-2 py-0.5 text-[10px] font-semibold text-[#DCEBCA]">
                  {dueFlashcards} cards due
                </span>
              </div>

              <div className="grid grid-cols-5 gap-1.5 pt-1">
                {[
                  { box: "B1", pct: "88%", active: true },
                  { box: "B2", pct: "68%", active: true },
                  { box: "B3", pct: "52%", active: false },
                  { box: "B4", pct: "38%", active: false },
                  { box: "B5", pct: "76%", active: true },
                ].map((b, idx) => (
                  <div
                    key={b.box}
                    style={
                      {
                        "--stagger": `${75 + idx * 45}ms`,
                      } as React.CSSProperties
                    }
                    className={`pq-stage-el rounded-lg border p-1.5 text-center transition-colors ${
                      b.active
                        ? "border-white/15 bg-[#1F4B22]"
                        : "border-white/8 bg-[#0F2E12]/55"
                    }`}
                  >
                    <div className="mx-auto flex h-8 w-2.5 items-end overflow-hidden rounded-full bg-white/12 sm:h-11">
                      <div
                        style={
                          {
                            height: b.pct,
                            "--stagger": `${125 + idx * 55}ms`,
                          } as React.CSSProperties
                        }
                        className="pq-stage-bar-y w-full rounded-full bg-[#A9C78B]"
                      />
                    </div>
                    <span className="mt-1 block text-[10px] font-semibold text-[#DCEBCA]">
                      {b.box}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* SCENE 2: Multi-Format Practice Mixer */}
            <div
              data-scene-active={activeStep === 1 ? "true" : "false"}
              aria-hidden={activeStep !== 1}
              className="pq-stage-scene [grid-area:1/1] space-y-2"
            >
              <div
                style={{ "--stagger": "35ms" } as React.CSSProperties}
                className="pq-stage-el flex items-center justify-between text-[11px]"
              >
                <span className="font-semibold text-white">
                  Question Format Mixer
                </span>
                <span className="rounded-full bg-[#245A1F] px-2 py-0.5 text-[10px] font-semibold text-[#DCEBCA]">
                  Instant Feedback
                </span>
              </div>

              <div className="space-y-1.5 pt-0.5">
                {[
                  { label: "Multiple Choice", tag: "4 options" },
                  { label: "Identification", tag: "Exact key term" },
                  { label: "True / False", tag: "Concept check" },
                ].map((q, idx) => (
                  <div
                    key={q.label}
                    style={
                      {
                        "--stagger": `${85 + idx * 60}ms`,
                      } as React.CSSProperties
                    }
                    className="pq-stage-el flex items-center justify-between rounded-lg border border-white/10 bg-[#1C4520] px-2.5 py-1.5 text-[11px]"
                  >
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#DCEBCA]">
                      <span className="pq-contrast-check flex h-4 w-4 items-center justify-center rounded-full bg-[#6E9A47]">
                        <Check className="h-2.5 w-2.5" strokeWidth={2.8} aria-hidden="true" />
                      </span>
                      <span>{q.label}</span>
                    </span>
                    <span className="text-[10px] font-medium text-[#A9C78B]">
                      {q.tag}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* SCENE 3: Adaptive Missed-Term Recovery */}
            <div
              data-scene-active={activeStep === 2 ? "true" : "false"}
              aria-hidden={activeStep !== 2}
              className="pq-stage-scene [grid-area:1/1] space-y-2.5"
            >
              <div
                style={{ "--stagger": "35ms" } as React.CSSProperties}
                className="pq-stage-el flex items-center justify-between text-[11px]"
              >
                <span className="font-semibold text-white">
                  Missed-Term Recovery
                </span>
                <span className="rounded-full bg-[#245A1F] px-2 py-0.5 text-[10px] font-semibold text-[#DCEBCA]">
                  Auto-Prioritized
                </span>
              </div>

              <div className="space-y-2 pt-0.5">
                {[
                  {
                    term: "Classical Conditioning",
                    status: "Recovered 92%",
                    width: "92%",
                  },
                  {
                    term: "Schedules of Reinforcement",
                    status: "Target next (58%)",
                    width: "58%",
                  },
                ].map((item, idx) => (
                  <div
                    key={item.term}
                    style={
                      {
                        "--stagger": `${85 + idx * 75}ms`,
                      } as React.CSSProperties
                    }
                    className="pq-stage-el rounded-lg border border-white/10 bg-[#1C4520] px-2.5 py-1.5"
                  >
                    <div className="flex flex-wrap justify-between gap-x-2 gap-y-0.5 text-[10px] text-[#CFE1B9]">
                      <span className="font-medium text-white">
                        {item.term}
                      </span>
                      <span className="shrink-0 font-semibold text-[#A9C78B]">
                        {item.status}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/12">
                      <div
                        style={
                          {
                            width: item.width,
                            "--stagger": `${145 + idx * 80}ms`,
                          } as React.CSSProperties
                        }
                        className="pq-stage-bar-x h-full rounded-full bg-[#A9C78B]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* STORYTELLING PANELS (uniform 1px border, stage-synced hover, title-only) */}
      <div className="min-w-0 space-y-4 pb-3 sm:col-span-7 sm:space-y-5 sm:pb-6">
        {steps.map((step, i) => {
          const isCurrent = activeStep === i;
          const isRevealed = revealedSteps[i] ?? false;

          return (
            <div
              key={step.title}
              ref={(el) => {
                stepRefs.current[i] = el;
              }}
              data-scrolly-step={i}
              data-sr-step={i}
              data-stage-active={isCurrent ? "true" : "false"}
              data-step-revealed={isRevealed ? "true" : "false"}
              onClick={(e) => {
                if ((e.target as HTMLElement).closest("a")) return;
                jumpToStage(i);
              }}
              className="pq-scrolly-step pq-scrolly-panel rounded-2xl border p-4 sm:p-5 cursor-pointer"
            >
              <div
                aria-hidden="true"
                className="pq-panel-glow pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full"
              />

              <div
                style={{ "--step-delay": "0ms" } as React.CSSProperties}
                className="pq-step-reveal-el relative flex items-center justify-between gap-2"
              >
                <Badge tone={step.badgeTone}>{step.badge}</Badge>
              </div>

              <h4
                style={{ "--step-delay": "55ms" } as React.CSSProperties}
                className="pq-step-reveal-el pq-panel-title relative mt-2.5 text-base font-bold sm:text-lg"
              >
                {step.title}
              </h4>

              <p
                style={{ "--step-delay": "110ms" } as React.CSSProperties}
                className="pq-step-reveal-el relative mt-1.5 text-xs leading-relaxed text-[#606F49] sm:text-sm"
              >
                {step.copy}
              </p>

              <div
                style={{ "--step-delay": "165ms" } as React.CSSProperties}
                className="pq-step-reveal-el relative mt-3 flex flex-wrap items-center gap-1.5"
              >
                {step.highlights.map((chip) => (
                  <span
                    key={chip}
                    className={`rounded-lg border px-2.5 py-0.5 text-[11px] font-medium transition-colors duration-200 ${
                      isCurrent
                        ? "border-[#c7ddb5] bg-[#EEF3E9] text-[#0F2E12]"
                        : "border-[#EEF3E9] bg-[#F8FAF6] text-[#606F49]"
                    }`}
                  >
                    {chip}
                  </span>
                ))}
              </div>

              <div
                style={{ "--step-delay": "215ms" } as React.CSSProperties}
                className="pq-step-reveal-el relative mt-4"
              >
                <Link
                  href={step.href}
                  className="pq-panel-cta inline-flex min-h-10 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold active:scale-95 cursor-pointer"
                >
                  <span>{step.cta}</span>
                  <span aria-hidden="true" className="pq-panel-cta-arrow">
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
                  </span>
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Pattern 7 - Native horizontal module rail. Mobile touch gestures move the
 * cards directly, while vertical page scrolling stays reserved for sections.
 */
export function ModuleHorizontalTrack({
  modules,
}: {
  modules: LibraryModule[];
}) {
  const isGuest = useIsGuest();
  const guestReading = useGuestReading();
  if (modules.length <= 1) {
    return null;
  }

  return (
    <div className="min-w-0 w-full max-w-full rounded-2xl border border-[#ddead1] bg-[#EEF3E9]/65 p-4 shadow-card sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#245A1F]">
          Browse {modules.length} modules
        </span>
        <span className="text-[11px] text-[#606F49]">Swipe or scroll sideways</span>
      </div>

      <div
        role="region"
        aria-label="Module library. Scroll horizontally to browse."
        tabIndex={0}
        className="pq-scroll-x flex w-full max-w-full min-w-0 snap-x snap-proximity gap-3 pb-3 pt-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#3F7A2E] sm:gap-4"
      >
        {modules.map((module) => {
          const progress = guestAwareProgress(isGuest, guestReading, module.id, module.progress);
          const percent = progress?.percent ?? 0;
          const resumeHref = progress?.last_section_id
            ? `/study/${module.slug}?s=${progress.last_section_id}`
            : `/study/${module.slug}`;

          return (
            <Link
              key={module.id}
              href={resumeHref}
              className="group flex min-w-0 w-[calc(100vw-4.125rem)] max-w-[256px] shrink-0 snap-start flex-col justify-between rounded-2xl border border-[#ddead1] bg-white p-4 shadow-news transition-[transform,border-color,box-shadow] duration-200 ease-out active:scale-[0.99] hover:-translate-y-0.5 hover:border-[#87ab69] hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F7A2E] sm:w-[296px] sm:max-w-none sm:p-5 cursor-pointer"
            >
              <div className="min-w-0">
                <div className="flex min-w-0 items-start justify-between gap-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    {module.subject ? (
                      <Badge tone="leaf" className="max-w-full break-words [overflow-wrap:anywhere]">
                        {module.subject.name}
                      </Badge>
                    ) : (
                      <Badge tone="sage">Core Module</Badge>
                    )}
                  </div>
                  <ProgressRing percent={percent} size={38} />
                </div>

                <h4 className="mt-3 min-w-0 break-words text-base font-bold leading-snug text-[#0F2E12] [overflow-wrap:anywhere] transition-colors group-hover:text-[#245A1F]">
                  {module.title}
                </h4>

                {module.subtitle && (
                  <p className="mt-1 min-w-0 break-words text-xs leading-relaxed text-[#606F49] [overflow-wrap:anywhere]">
                    {module.subtitle}
                  </p>
                )}
              </div>

              <div className="mt-4 border-t border-[#EEF3E9] pt-3">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EEF3E9]">
                  <div
                    className="h-full rounded-full bg-[#3F7A2E]"
                    style={{ width: `${Math.max(0, Math.min(100, percent))}%` }}
                  />
                </div>
                <div className="mt-2.5 flex items-center justify-between text-xs">
                  <span className="text-[11px] font-medium text-[#606F49]">
                    {module.difficulty ? module.difficulty : "Core"}
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#245A1F]">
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
        })}
      </div>
    </div>
  );
}

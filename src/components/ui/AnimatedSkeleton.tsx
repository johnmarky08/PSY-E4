"use client";

import React, { useEffect, useRef } from "react";
import { initScrollReveal } from "@/lib/scroll-reveal";
import { RouteSkeletonGate } from "@/components/ui/NavigationFeedback";

/**
 * Scope wrapper that activates PSY E4's 8-pattern scroll-reveal & post-load
 * entrance choreography directly inside skeleton loading states.
 */
export function SkeletonRevealScope({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <RouteSkeletonGate>
      <SkeletonRevealScopeContent className={className}>
        {children}
      </SkeletonRevealScopeContent>
    </RouteSkeletonGate>
  );
}

function SkeletonRevealScopeContent({
  children,
  className,
}: {
  children: React.ReactNode;
  className: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const cleanup = initScrollReveal(ref.current);
    return () => cleanup();
  }, []);

  return (
    <div
      ref={ref}
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={`w-full max-w-full overflow-x-clip ${className}`}
    >
      {children}
    </div>
  );
}

export function SkeletonBlock({
  dark = false,
  delayMs = 0,
  motion = "none",
  className = "",
}: {
  dark?: boolean;
  delayMs?: number;
  motion?: "none" | "drift-x" | "stretch" | "sway";
  className?: string;
}) {
  const motionClass =
    motion === "drift-x"
      ? "pq-skeleton-move-x"
      : motion === "stretch"
        ? "pq-skeleton-stretch"
        : motion === "sway"
          ? "pq-skeleton-sway"
          : "";

  return (
    <div
      aria-hidden="true"
      style={
        {
          "--sk-delay": `${delayMs}ms`,
        } as React.CSSProperties
      }
      className={`${dark ? "pq-skeleton-dark" : "pq-skeleton"} ${motionClass} ${className}`}
    />
  );
}

export function SkeletonIdleStatusPill({
  label = "Preparing Workspace",
  dark = true,
}: {
  label?: string;
  dark?: boolean;
}) {
  return (
    <div
      className={`inline-flex items-center rounded-full border px-3 py-1 text-[11px] font-semibold ${
        dark
          ? "border-white/12 bg-[#163B19]/85 text-[#DCEBCA]"
          : "border-[#c7ddb5] bg-[#EEF3E9] text-[#245A1F]"
      }`}
    >
      <span>{label}</span>
    </div>
  );
}

export function DashboardPageSkeleton() {
  return (
    <SkeletonRevealScope className="sm:pb-14">
      {/* Pattern 6 Parallax Hero Skeleton */}
      <section data-pq-page-header="" className="relative overflow-hidden bg-[#0F2E12] px-4 pb-10 pt-5 text-white sm:px-6 sm:pb-20 sm:pt-9 lg:px-8">
        <div
          aria-hidden="true"
          data-sr-parallax="0.26" suppressHydrationWarning
          className="pq-page-header-glow pointer-events-none absolute -inset-y-10 inset-x-0"
          style={{
            backgroundImage:
              "radial-gradient(circle at 82% 30%, rgba(169,199,139,0.16) 0%, transparent 44%), linear-gradient(135deg, #0F2E12 0%, #153818 56%, #245A1F 100%)",
          }}
        />
        <div
          data-sr="up" suppressHydrationWarning
          className="relative mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4"
        >
          <div className="space-y-2.5">
            <SkeletonIdleStatusPill label="Loading Dashboard" />
            <SkeletonBlock dark delayMs={60} motion="stretch" className="h-8 w-64 rounded-xl sm:h-10 sm:w-80" />
            <SkeletonBlock dark delayMs={120} motion="drift-x" className="h-4 w-52 rounded-lg sm:w-72" />
          </div>
          <SkeletonBlock dark delayMs={160} motion="sway" className="h-10 w-36 rounded-xl" />
        </div>
      </section>

      <div className="relative z-10 -mt-5 w-full max-w-full sm:mx-auto sm:-mt-12 sm:max-w-7xl sm:px-6 lg:px-8">
        <div className="rounded-t-[26px] border-t border-[#ddead1] bg-white px-4 pb-10 pt-5 shadow-sheet sm:rounded-3xl sm:border sm:p-8 sm:shadow-card">
          {/* Hero KPI Grid + Zoom Preview Skeleton */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
            <div data-sr="up" suppressHydrationWarning className="space-y-4 md:col-span-7">
              <SkeletonBlock delayMs={40} motion="stretch" className="h-7 w-3/4 rounded-xl" />
              <SkeletonBlock delayMs={90} className="h-4 w-full rounded-lg" />
              <div
                data-sr-group="" suppressHydrationWarning
                data-sr="up"
                data-sr-stagger="55"
                className="grid grid-cols-4 gap-2 pt-2 sm:gap-3"
              >
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    data-sr-item="" suppressHydrationWarning
                    className={`${i % 2 === 0 ? "pq-skeleton-idle-card" : "pq-skeleton-sway"} rounded-xl border border-[#EEF3E9] bg-[#F8FAF6] p-3`}
                    style={{ "--sk-delay": `${i * 120}ms` } as React.CSSProperties}
                  >
                    <SkeletonBlock delayMs={i * 80} motion="drift-x" className="h-3 w-12 rounded" />
                    <SkeletonBlock delayMs={i * 80 + 50} className="mt-2 h-6 w-10 rounded-lg" />
                  </div>
                ))}
              </div>
            </div>

            <div data-sr="right" suppressHydrationWarning className="hidden md:col-span-5 md:block">
              <div
                data-sr-zoom="" suppressHydrationWarning
                className="pq-skeleton-sway rounded-2xl border border-[#ddead1] bg-[#F8FAF6] p-5"
              >
                <SkeletonBlock delayMs={140} className="h-36 w-full rounded-xl" />
              </div>
            </div>
          </div>

          <hr className="my-6 border-[#EEF3E9] sm:my-8" />

          {/* Two-Column Directory + Sections Skeleton */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
            <aside data-sr="left" suppressHydrationWarning className="hidden lg:col-span-4 lg:block">
              <div className="overflow-hidden rounded-2xl border border-[#ddead1] bg-white p-4 shadow-news space-y-2.5">
                <SkeletonBlock delayMs={60} className="h-10 w-full rounded-xl" />
                {[0, 1, 2, 3, 4].map((i) => (
                  <SkeletonBlock
                    key={i}
                    delayMs={100 + i * 65}
                    motion={i % 2 === 1 ? "drift-x" : "stretch"}
                    className="h-9 w-full rounded-xl"
                  />
                ))}
              </div>
            </aside>

            <div
              data-sr-group="" suppressHydrationWarning
              data-sr="up"
              data-sr-stagger="70"
              className="space-y-5 lg:col-span-8"
            >
              <div data-sr-item="" suppressHydrationWarning>
                <SkeletonBlock delayMs={80} className="h-12 w-full rounded-xl" />
              </div>
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  data-sr-item="" suppressHydrationWarning
                  className={`${i === 1 ? "pq-skeleton-sway" : "pq-skeleton-idle-card"} rounded-3xl border border-[#ddead1] bg-[#FAFDF8] p-5 space-y-3`}
                  style={{ "--sk-delay": `${i * 150}ms` } as React.CSSProperties}
                >
                  <SkeletonBlock delayMs={i * 90} motion="stretch" className="h-5 w-48 rounded-lg" />
                  <SkeletonBlock delayMs={i * 90 + 60} className="h-24 w-full rounded-2xl" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </SkeletonRevealScope>
  );
}

export function StudyLibraryPageSkeleton() {
  return (
    <SkeletonRevealScope className="sm:pb-14">
      <section data-pq-page-header="" className="relative overflow-hidden bg-[#0F2E12] px-4 pb-10 pt-5 text-white sm:px-6 sm:pb-20 sm:pt-9 lg:px-8">
        <div
          aria-hidden="true"
          data-sr-parallax="0.26" suppressHydrationWarning
          className="pq-page-header-glow pointer-events-none absolute -inset-y-10 inset-x-0"
          style={{
            backgroundImage:
              "radial-gradient(circle at 82% 28%, rgba(169,199,139,0.16) 0%, transparent 45%), linear-gradient(135deg, #0F2E12 0%, #153818 58%, #245A1F 100%)",
          }}
        />
        <div data-sr="up" suppressHydrationWarning className="relative mx-auto max-w-7xl space-y-2.5">
          <SkeletonIdleStatusPill label="Loading Module Library" />
          <SkeletonBlock dark delayMs={60} className="h-8 w-60 rounded-xl sm:h-10 sm:w-72" />
          <SkeletonBlock dark delayMs={110} className="h-4 w-72 max-w-full rounded-lg" />
        </div>
      </section>

      <div className="relative z-10 -mt-5 w-full max-w-full sm:mx-auto sm:-mt-12 sm:max-w-7xl sm:px-6 lg:px-8">
        <div className="rounded-t-[26px] border-t border-[#ddead1] bg-white px-4 pb-10 pt-5 shadow-sheet sm:rounded-3xl sm:border sm:p-8 sm:shadow-card">
          {/* Sticky Search & Filter Skeleton */}
          <div
            data-sr="up" suppressHydrationWarning
            className="rounded-2xl border border-[#ddead1] bg-[#F8FAF6] p-4 space-y-3 sm:rounded-3xl sm:p-5"
          >
            <SkeletonBlock delayMs={40} className="h-11 w-full rounded-xl" />
            <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <SkeletonBlock
                  key={i}
                  delayMs={80 + i * 50}
                  motion={i % 2 === 0 ? "drift-x" : "none"}
                  className="h-10 w-full rounded-xl"
                />
              ))}
            </div>
          </div>

          {/* Staggered Module Cards Skeleton Grid */}
          <div
            data-sr-group="" suppressHydrationWarning
            data-sr="up"
            data-sr-stagger="70"
            className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3"
          >
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                data-sr-item="" suppressHydrationWarning
                className={`${i % 2 === 1 ? "pq-skeleton-sway" : "pq-skeleton-idle-card"} overflow-hidden rounded-3xl border border-[#ddead1] bg-white shadow-news`}
                style={{ "--sk-delay": `${i * 110}ms` } as React.CSSProperties}
              >
                <SkeletonBlock delayMs={i * 75} className="h-24 w-full sm:h-28" />
                <div className="p-5 space-y-3">
                  <SkeletonBlock delayMs={i * 75 + 40} motion="drift-x" className="h-3.5 w-28 rounded" />
                  <SkeletonBlock delayMs={i * 75 + 70} motion="stretch" className="h-6 w-4/5 rounded-lg" />
                  <SkeletonBlock delayMs={i * 75 + 100} className="h-4 w-full rounded" />
                  <div className="flex gap-2 pt-1">
                    <SkeletonBlock delayMs={i * 75 + 130} motion="drift-x" className="h-6 w-16 rounded-full" />
                    <SkeletonBlock delayMs={i * 75 + 150} className="h-6 w-20 rounded-full" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </SkeletonRevealScope>
  );
}

export function SearchPageAnimatedSkeleton() {
  return (
    <SkeletonRevealScope className="sm:pb-14">
      <section data-pq-page-header="" className="relative overflow-hidden bg-[#0F2E12] px-4 pb-10 pt-5 text-white sm:px-6 sm:pb-20 sm:pt-9 lg:px-8">
        <div
          aria-hidden="true"
          data-sr-parallax="0.26" suppressHydrationWarning
          className="pq-page-header-glow pointer-events-none absolute -inset-y-10 inset-x-0"
          style={{
            backgroundImage:
              "radial-gradient(circle at 82% 28%, rgba(169,199,139,0.16) 0%, transparent 45%), linear-gradient(135deg, #0F2E12 0%, #153818 58%, #245A1F 100%)",
          }}
        />
        <div data-sr="up" suppressHydrationWarning className="relative mx-auto max-w-7xl space-y-2.5">
          <SkeletonIdleStatusPill label="Indexing Study Passages" />
          <SkeletonBlock dark delayMs={60} className="h-8 w-64 rounded-xl sm:h-10 sm:w-80" />
          <SkeletonBlock dark delayMs={120} className="h-4 w-72 max-w-full rounded-lg" />
        </div>
      </section>

      <div className="relative z-10 -mt-5 w-full max-w-full sm:mx-auto sm:-mt-12 sm:max-w-7xl sm:px-6 lg:px-8">
        <div className="rounded-t-[26px] border-t border-[#ddead1] bg-white px-4 pb-10 pt-5 shadow-sheet sm:rounded-3xl sm:border sm:p-8 sm:shadow-card space-y-6">
          <div
            data-sr="up" suppressHydrationWarning
            className="pq-sticky-search rounded-2xl border border-[#ddead1] bg-[#F8FAF6] p-4 space-y-3 sm:rounded-3xl sm:p-5"
          >
            <SkeletonBlock delayMs={30} className="h-12 w-full rounded-xl" />
            <div className="flex gap-2 overflow-hidden">
              {[0, 1, 2, 3].map((i) => (
                <SkeletonBlock
                  key={i}
                  delayMs={70 + i * 45}
                  motion="drift-x"
                  className="h-7 w-24 shrink-0 rounded-full"
                />
              ))}
            </div>
          </div>

          <div
            data-sr-group="" suppressHydrationWarning
            data-sr="up"
            data-sr-stagger="65"
            className="space-y-4"
          >
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                data-sr-item="" suppressHydrationWarning
                className={`${i === 1 ? "pq-skeleton-sway" : "pq-skeleton-idle-card"} rounded-3xl border border-[#ddead1] bg-white p-5 shadow-news space-y-3`}
                style={{ "--sk-delay": `${i * 120}ms` } as React.CSSProperties}
              >
                <SkeletonBlock delayMs={i * 80} motion="stretch" className="h-5 w-52 rounded-lg" />
                <SkeletonBlock delayMs={i * 80 + 50} className="h-14 w-full rounded-xl" />
                <SkeletonBlock delayMs={i * 80 + 90} motion="stretch" className="h-14 w-full rounded-xl" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </SkeletonRevealScope>
  );
}

export function PracticeCenterAnimatedSkeleton() {
  return (
    <SkeletonRevealScope>
      <span className="sr-only">Loading Practice Center</span>
      <section data-pq-page-header="" className="relative overflow-hidden bg-[#0F2E12] px-4 pb-12 pt-6 text-white sm:px-6 sm:pb-18 sm:pt-9 lg:px-8">
        <div
          aria-hidden="true"
          data-sr-parallax="0.26" suppressHydrationWarning
          className="pq-page-header-glow pointer-events-none absolute -inset-y-10 inset-x-0"
          style={{
            backgroundImage:
              "radial-gradient(circle at 82% 24%, rgba(169,199,139,0.20) 0%, transparent 46%), linear-gradient(135deg, #0F2E12 0%, #173F1A 56%, #245A1F 100%)",
          }}
        />
        <div data-sr="up" suppressHydrationWarning className="relative mx-auto max-w-7xl">
          <SkeletonBlock dark delayMs={35} className="h-3.5 w-28 rounded-md" />
          <SkeletonBlock dark delayMs={75} motion="stretch" className="mt-2 h-9 w-52 rounded-xl sm:h-12 sm:w-64" />
          <SkeletonBlock dark delayMs={120} className="mt-2 h-4 w-72 max-w-full rounded-lg" />
          <div className="mt-4">
            <SkeletonBlock dark delayMs={165} className="h-8 w-48 rounded-full" />
          </div>
        </div>
      </section>

      <div className="relative z-10 -mt-5 w-full max-w-full rounded-t-[26px] border-t border-[#ddead1] bg-[#FCFDFB] px-4 pb-12 pt-5 shadow-sheet sm:mx-auto sm:-mt-10 sm:max-w-7xl sm:rounded-[30px] sm:border-0 sm:bg-transparent sm:px-6 sm:pt-10 sm:shadow-none lg:px-8">
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:gap-6">
          <section
            data-sr="up" suppressHydrationWarning
            aria-hidden="true"
            className="min-w-0 overflow-hidden rounded-2xl border border-[#ddead1] bg-white shadow-card lg:col-span-12"
          >
            <div className="flex items-center gap-3 bg-[#0F2E12] px-4 py-4 sm:px-5">
              <SkeletonBlock dark className="h-5 w-5 shrink-0 rounded-md" />
              <div className="min-w-0 flex-1 space-y-2">
                <SkeletonBlock dark className="h-4 w-40 rounded-md" />
                <SkeletonBlock dark className="h-3 w-64 max-w-full rounded-md" />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 p-4 sm:p-5 lg:grid-cols-12 lg:gap-8">
              <div className="min-w-0 lg:col-span-7 xl:col-span-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-2">
                    <SkeletonBlock delayMs={40} className="h-4 w-60 max-w-full rounded-md" />
                    <SkeletonBlock delayMs={65} className="h-3 w-52 max-w-full rounded-md" />
                  </div>
                  <div className="flex items-center gap-2">
                    <SkeletonBlock delayMs={85} className="h-3 w-16 rounded-md" />
                    <SkeletonBlock delayMs={95} className="h-3 w-10 rounded-md" />
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {[0, 1, 2, 3, 4, 5].map((index) => (
                    <div
                      key={index}
                      className="flex min-h-12 items-center justify-between gap-3 rounded-xl border border-[#ddead1] bg-[#FAFDF8] px-3.5 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <SkeletonBlock delayMs={100 + index * 25} className="h-5 w-5 shrink-0 rounded-md" />
                        <SkeletonBlock delayMs={110 + index * 25} className="h-3.5 w-28 max-w-[45vw] rounded-md" />
                      </div>
                      <SkeletonBlock delayMs={125 + index * 25} className="h-3 w-12 shrink-0 rounded-md" />
                    </div>
                  ))}
                </div>
              </div>

              <div className="min-w-0 border-t border-[#EEF3E9] pt-6 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0 xl:col-span-4">
                <SkeletonBlock delayMs={120} className="h-4 w-44 rounded-md" />
                <SkeletonBlock delayMs={145} className="mt-1.5 h-3 w-48 max-w-full rounded-md" />
                <div className="mt-3 flex flex-wrap gap-2">
                  {[0, 1, 2].map((index) => (
                    <SkeletonBlock key={index} delayMs={165 + index * 25} className="h-10 w-32 rounded-xl" />
                  ))}
                </div>

                <SkeletonBlock delayMs={205} className="mt-6 h-4 w-44 rounded-md" />
                <SkeletonBlock delayMs={230} className="mt-1.5 h-3 w-40 rounded-md" />
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <SkeletonBlock delayMs={255} className="h-11 w-28 rounded-xl" />
                  {[0, 1, 2, 3, 4].map((index) => (
                    <SkeletonBlock key={index} delayMs={270 + index * 20} className="h-9 w-10 rounded-lg" />
                  ))}
                </div>
                <SkeletonBlock delayMs={315} className="mt-3 h-16 w-full rounded-2xl" />
                <SkeletonBlock delayMs={355} className="mt-6 h-12 w-full rounded-xl" />
              </div>
            </div>
          </section>

          <div className="grid min-w-0 grid-cols-1 gap-5 md:grid-cols-2 lg:col-span-12">
            <section
              data-sr="up" suppressHydrationWarning
              aria-hidden="true"
              className="rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-7"
            >
              <div className="flex items-center gap-2.5">
                <SkeletonBlock className="h-5 w-5 rounded-md" />
                <SkeletonBlock className="h-5 w-32 rounded-md" />
              </div>
              <SkeletonBlock delayMs={60} className="mt-3 h-3.5 w-full rounded-md" />
              <SkeletonBlock delayMs={85} className="mt-1.5 h-3.5 w-4/5 rounded-md" />
              <SkeletonBlock delayMs={115} className="mt-5 h-3.5 w-32 rounded-md" />
              <SkeletonBlock delayMs={145} className="mt-2 h-11 w-full rounded-xl" />
              <SkeletonBlock delayMs={175} className="mt-4 h-4 w-56 max-w-full rounded-md" />
              <SkeletonBlock delayMs={205} className="mt-5 h-11 w-40 rounded-xl" />
            </section>

            <section
              data-sr="scale" suppressHydrationWarning
              aria-hidden="true"
              className="rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-7"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <SkeletonBlock className="h-5 w-5 rounded-md" />
                  <SkeletonBlock className="h-5 w-40 rounded-md" />
                </div>
                <SkeletonBlock className="h-3 w-16 rounded-md" />
              </div>
              <SkeletonBlock delayMs={70} className="mt-3 h-3.5 w-full rounded-md" />
              <SkeletonBlock delayMs={95} className="mt-1.5 h-3.5 w-4/5 rounded-md" />
              <SkeletonBlock delayMs={125} className="mt-5 h-4 w-32 rounded-md" />
              <div className="mt-3 flex flex-wrap gap-1.5">
                {[0, 1, 2, 3].map((index) => (
                  <SkeletonBlock key={index} delayMs={150 + index * 20} className="h-7 w-24 rounded-full" />
                ))}
              </div>
              <SkeletonBlock delayMs={245} className="mt-5 h-11 w-44 rounded-xl" />
            </section>
          </div>
        </div>
      </div>
    </SkeletonRevealScope>
  );
}

export function WeakSpotsAnimatedSkeleton() {
  return (
    <SkeletonRevealScope>
      <section data-pq-page-header="" className="relative overflow-hidden bg-[#0F2E12] px-4 pb-11 pt-5 text-white sm:px-6 sm:pb-16 sm:pt-8 lg:px-8">
        <div
          aria-hidden="true"
          className="pq-page-header-glow pointer-events-none absolute -inset-y-8 inset-x-0"
          style={{
            backgroundImage:
              "radial-gradient(circle at 82% 24%, rgba(169,199,139,0.18) 0%, transparent 45%), linear-gradient(135deg, #0F2E12 0%, #173F1A 58%, #245A1F 100%)",
          }}
        />
        <div data-sr="up" suppressHydrationWarning className="relative mx-auto max-w-5xl space-y-2.5">
          <SkeletonIdleStatusPill label="Loading Weak Spots" />
          <SkeletonBlock dark delayMs={60} className="h-9 w-60 rounded-xl" />
          <SkeletonBlock dark delayMs={110} className="h-4 w-80 max-w-full rounded-lg" />
        </div>
      </section>

      <div className="relative z-10 mx-auto -mt-5 max-w-5xl rounded-t-[26px] border-t border-[#ddead1] bg-white px-4 pb-12 pt-6 shadow-sheet sm:-mt-9 sm:rounded-3xl sm:border sm:p-8 sm:shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EEF3E9] pb-5">
          <div className="space-y-2">
            <SkeletonBlock delayMs={40} className="h-6 w-40 rounded-lg" />
            <SkeletonBlock delayMs={80} className="h-4 w-64 max-w-full rounded-lg" />
          </div>
          <SkeletonBlock delayMs={120} className="h-11 w-44 rounded-xl" />
        </div>
        <div className="mt-4 divide-y divide-[#EEF3E9]">
          {[0, 1, 2, 3, 4].map((index) => (
            <div key={index} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div className="min-w-0 flex-1 space-y-2">
                <SkeletonBlock delayMs={index * 55 + 50} className="h-4 w-48 max-w-full rounded-md" />
                <SkeletonBlock delayMs={index * 55 + 85} className="h-3.5 w-64 max-w-full rounded-md" />
              </div>
              <SkeletonBlock delayMs={index * 55 + 120} className="h-9 w-32 rounded-xl" />
            </div>
          ))}
        </div>
      </div>
    </SkeletonRevealScope>
  );
}

export function ChallengeAnimatedSkeleton() {
  return (
    <SkeletonRevealScope>
      <section data-pq-page-header="" className="relative overflow-hidden bg-[#0F2E12] px-4 pb-12 pt-6 text-white sm:px-6 sm:pb-18 sm:pt-9 lg:px-8">
        <div
          aria-hidden="true"
          data-sr-parallax="0.26" suppressHydrationWarning
          className="pq-page-header-glow pointer-events-none absolute -inset-y-10 inset-x-0"
          style={{
            backgroundImage:
              "radial-gradient(circle at 82% 24%, rgba(169,199,139,0.16) 0%, transparent 45%), linear-gradient(135deg, #0F2E12 0%, #173F1A 60%, #245A1F 100%)",
          }}
        />
        <div data-sr="up" suppressHydrationWarning className="relative mx-auto max-w-7xl space-y-2.5">
          <SkeletonIdleStatusPill label="Loading Timed Challenges" />
          <SkeletonBlock dark delayMs={60} className="h-9 w-64 rounded-xl" />
          <SkeletonBlock dark delayMs={110} className="h-4 w-72 max-w-full rounded-lg" />
        </div>
      </section>

      <div className="mx-auto -mt-5 grid max-w-7xl grid-cols-1 gap-5 rounded-t-[26px] bg-[#FCFDFB] px-4 pb-12 pt-5 sm:-mt-10 sm:bg-transparent sm:px-6 lg:grid-cols-12 lg:px-8">
        <div
          data-sr="left" suppressHydrationWarning
          className="pq-skeleton-idle-card rounded-3xl border border-[#ddead1] bg-white p-6 shadow-card space-y-4 lg:col-span-6"
        >
          <SkeletonBlock delayMs={50} className="h-6 w-44 rounded-lg" />
          <SkeletonBlock delayMs={100} className="h-12 w-full rounded-xl" />
          <SkeletonBlock delayMs={150} className="h-28 w-full rounded-2xl" />
          <SkeletonBlock delayMs={200} className="h-12 w-44 rounded-xl" />
        </div>

        <div
          data-sr="right" suppressHydrationWarning
          className="pq-skeleton-sway rounded-3xl border border-[#ddead1] bg-white p-6 shadow-card space-y-3 lg:col-span-6"
        >
          <SkeletonBlock delayMs={70} motion="stretch" className="h-6 w-48 rounded-lg" />
          {[0, 1, 2, 3, 4].map((i) => (
            <SkeletonBlock
              key={i}
              delayMs={110 + i * 55}
              motion={i % 2 === 1 ? "drift-x" : "none"}
              className="h-12 w-full rounded-xl"
            />
          ))}
        </div>
      </div>
    </SkeletonRevealScope>
  );
}

export function LeaderboardAnimatedSkeleton() {
  return (
    <RouteSkeletonGate>
      <div
        role="status"
        aria-busy="true"
        aria-label="Loading leaderboard"
        className="w-full max-w-full overflow-x-clip pb-12"
      >
      <div data-pq-page-header="" className="bg-[#0F2E12] pb-12 pt-6 text-white sm:pb-16 sm:pt-9">
        <div className="mx-auto max-w-6xl space-y-3.5 px-4 sm:px-6 lg:px-8">
          <div className="pq-skeleton-dark h-4 w-36 rounded-full" />
          <div className="pq-skeleton-dark h-7 w-32 rounded-full" />
          <div className="pq-skeleton-dark h-10 w-56 max-w-full rounded-2xl" />
          <div className="pq-skeleton-dark h-4 w-96 max-w-full rounded-lg" />
        </div>
      </div>

      <div className="relative z-10 mx-auto -mt-5 max-w-3xl px-4 sm:-mt-7 sm:px-6 lg:px-8">
        <div className="space-y-6 rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-7">
          {/* Header + Period Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-2">
              <div className="pq-skeleton h-6 w-40 rounded-xl" />
              <div className="pq-skeleton h-3.5 w-52 rounded-lg" />
            </div>
            <div className="pq-skeleton h-10 w-44 rounded-xl" />
          </div>

          {/* Top 3 Podium Skeleton */}
          <div className="grid grid-cols-3 items-end gap-2.5 rounded-2xl border border-[#EEF3E9] bg-[#F8FAF6] p-4 pt-6 sm:gap-4 sm:p-5">
            <div className="flex flex-col items-center gap-2">
              <div className="pq-skeleton h-10 w-10 rounded-full" />
              <div className="pq-skeleton h-3 w-16 rounded-md" />
              <div className="pq-skeleton h-16 w-full rounded-t-2xl" />
            </div>
            <div className="flex flex-col items-center gap-2">
              <div className="pq-skeleton h-12 w-12 rounded-full" />
              <div className="pq-skeleton h-3.5 w-20 rounded-md" />
              <div className="pq-skeleton h-24 w-full rounded-t-2xl" />
            </div>
            <div className="flex flex-col items-center gap-2">
              <div className="pq-skeleton h-10 w-10 rounded-full" />
              <div className="pq-skeleton h-3 w-16 rounded-md" />
              <div className="pq-skeleton h-14 w-full rounded-t-2xl" />
            </div>
          </div>

          {/* Ranked Rows Skeleton */}
          <div className="space-y-2.5">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#EEF3E9] px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <div className="pq-skeleton h-8 w-8 rounded-full" />
                  <div className="space-y-1.5">
                    <div className="pq-skeleton h-4 w-32 rounded-md" />
                    <div className="pq-skeleton h-3 w-20 rounded-md" />
                  </div>
                </div>
                <div className="pq-skeleton h-5 w-16 rounded-lg" />
              </div>
            ))}
          </div>
        </div>
      </div>
      </div>
    </RouteSkeletonGate>
  );
}

export function AccountAnimatedSkeleton() {
  return (
    <SkeletonRevealScope>
      <section data-pq-page-header="" className="relative overflow-hidden bg-[#0F2E12] px-4 pb-12 pt-6 text-white sm:px-6 sm:pb-18 sm:pt-9 lg:px-8">
        <div
          aria-hidden="true"
          data-sr-parallax="0.24" suppressHydrationWarning
          className="pq-page-header-glow pointer-events-none absolute -inset-y-10 inset-x-0"
          style={{
            backgroundImage:
              "radial-gradient(circle at 82% 24%, rgba(169,199,139,0.18) 0%, transparent 45%), linear-gradient(135deg, #0F2E12 0%, #173F1A 60%, #245A1F 100%)",
          }}
        />
        <div data-sr="up" suppressHydrationWarning className="relative mx-auto max-w-7xl space-y-2.5">
          <SkeletonIdleStatusPill label="Loading Account Profile" />
          <SkeletonBlock dark delayMs={60} className="h-9 w-52 rounded-xl" />
          <SkeletonBlock dark delayMs={110} className="h-4 w-72 max-w-full rounded-lg" />
        </div>
      </section>

      <div className="mx-auto -mt-5 grid max-w-7xl grid-cols-1 gap-5 rounded-t-[26px] bg-[#FCFDFB] px-4 pb-12 pt-5 sm:-mt-10 sm:bg-transparent sm:px-6 lg:grid-cols-12 lg:px-8">
        <div
          data-sr="up" suppressHydrationWarning
          className="pq-skeleton-idle-card rounded-3xl border border-[#ddead1] bg-white p-6 shadow-card space-y-4 lg:col-span-7"
        >
          <SkeletonBlock delayMs={50} className="h-6 w-40 rounded-lg" />
          <SkeletonBlock delayMs={90} className="h-16 w-full rounded-2xl" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SkeletonBlock delayMs={130} className="h-11 w-full rounded-xl" />
            <SkeletonBlock delayMs={160} className="h-11 w-full rounded-xl" />
          </div>
          <SkeletonBlock delayMs={200} className="h-11 w-36 rounded-xl" />
        </div>

        <div
          data-sr="right" suppressHydrationWarning
          className="pq-skeleton-idle-card rounded-3xl border border-[#ddead1] bg-white p-6 shadow-card space-y-4 lg:col-span-5"
        >
          <SkeletonBlock delayMs={80} className="h-6 w-44 rounded-lg" />
          <SkeletonBlock delayMs={140} className="h-28 w-full rounded-2xl" />
          <SkeletonBlock delayMs={190} className="h-20 w-full rounded-2xl" />
        </div>
      </div>
    </SkeletonRevealScope>
  );
}

export function AdminWorkspaceSkeleton({
  rows = 3,
}: {
  rows?: number;
}) {
  return (
    <SkeletonRevealScope className="space-y-4">
      <div
        data-sr="up" suppressHydrationWarning
        className="pq-skeleton-idle-card rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card space-y-4 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-2">
            <SkeletonIdleStatusPill
              dark={false}
              label="Loading Admin Workspace"
            />
            <SkeletonBlock delayMs={50} className="h-7 w-56 rounded-xl" />
          </div>
          <div className="flex gap-2">
            <SkeletonBlock delayMs={90} className="h-10 w-32 rounded-xl" />
            <SkeletonBlock delayMs={120} className="h-10 w-32 rounded-xl" />
          </div>
        </div>
        <div className="flex gap-3 overflow-hidden pt-1">
          {[0, 1, 2, 3, 4].map((i) => (
            <SkeletonBlock
              key={i}
              delayMs={80 + i * 40}
              className="h-7 w-24 shrink-0 rounded-lg"
            />
          ))}
        </div>
      </div>

      <div
        data-sr-group="" suppressHydrationWarning
        data-sr="up"
        data-sr-stagger="65"
        className="space-y-3.5"
      >
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            data-sr-item="" suppressHydrationWarning
            className="pq-skeleton-idle-card rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card space-y-3 sm:p-6"
            style={{ "--sk-delay": `${i * 120}ms` } as React.CSSProperties}
          >
            <div className="flex items-center justify-between gap-3">
              <SkeletonBlock delayMs={i * 75} className="h-6 w-60 max-w-[70%] rounded-lg" />
              <SkeletonBlock delayMs={i * 75 + 40} className="h-6 w-20 rounded-full" />
            </div>
            <SkeletonBlock delayMs={i * 75 + 70} className="h-4 w-72 max-w-full rounded" />
            <div className="flex flex-wrap gap-2 pt-1">
              <SkeletonBlock delayMs={i * 75 + 100} motion="drift-x" className="h-9 w-20 rounded-xl" />
              <SkeletonBlock delayMs={i * 75 + 120} className="h-9 w-24 rounded-xl" />
              <SkeletonBlock delayMs={i * 75 + 140} motion="drift-x" className="h-9 w-24 rounded-xl" />
            </div>
          </div>
        ))}
      </div>
    </SkeletonRevealScope>
  );
}

/**
 * Non-logo kinetic skeletons for internal Suspense boundaries (reader, quiz,
 * flashcards, auth form hydration, file parsing) so logo loading ONLY occurs post-login.
 */
export function ModuleReaderAnimatedSkeleton() {
  return (
    <SkeletonRevealScope className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="space-y-5">
        <div className="pq-skeleton-idle-card rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card space-y-3 sm:p-7">
          <SkeletonIdleStatusPill dark={false} label="Opening Study Module" />
          <SkeletonBlock delayMs={50} motion="stretch" className="h-8 w-3/4 rounded-xl" />
          <SkeletonBlock delayMs={95} motion="drift-x" className="h-4 w-1/2 rounded-lg" />
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="hidden space-y-2.5 rounded-3xl border border-[#ddead1] bg-white p-4 shadow-news lg:col-span-3 lg:block">
            {[0, 1, 2, 3, 4].map((i) => (
              <SkeletonBlock
                key={i}
                delayMs={70 + i * 55}
                motion={i % 2 === 0 ? "drift-x" : "stretch"}
                className="h-9 w-full rounded-xl"
              />
            ))}
          </div>

          <div className="pq-skeleton-sway rounded-3xl border border-[#ddead1] bg-white p-6 shadow-card space-y-4 lg:col-span-9 sm:p-8">
            <SkeletonBlock delayMs={60} motion="stretch" className="h-6 w-56 rounded-lg" />
            <SkeletonBlock delayMs={100} className="h-4 w-full rounded" />
            <SkeletonBlock delayMs={130} motion="stretch" className="h-4 w-11/12 rounded" />
            <SkeletonBlock delayMs={160} className="h-4 w-4/5 rounded" />
            <SkeletonBlock delayMs={200} className="h-32 w-full rounded-2xl" />
          </div>
        </div>
      </div>
    </SkeletonRevealScope>
  );
}

export function CompactStatusSkeleton({
  label = "Loading Workspace",
  sublabel,
  compact = false,
  fullScreen = false,
}: {
  label?: string;
  sublabel?: string;
  compact?: boolean;
  fullScreen?: boolean;
}) {
  return (
    <RouteSkeletonGate>
      <div
        role="status"
        aria-live="polite"
        className={`mx-auto flex w-full max-w-xl flex-col items-center justify-center text-center ${
          fullScreen
            ? "min-h-[60dvh] px-4 py-14"
            : compact
              ? "px-4 py-6"
              : "px-4 py-10"
        }`}
      >
      <div className="pq-skeleton-idle-card w-full rounded-3xl border border-[#ddead1] bg-white/95 p-5 shadow-card space-y-3.5 sm:p-6">
        <div className="flex justify-center">
          <SkeletonIdleStatusPill dark={false} label={label} />
        </div>
        {sublabel && (
          <p className="text-xs leading-relaxed text-[#606F49]">{sublabel}</p>
        )}
        <div className="space-y-2 pt-1">
          <SkeletonBlock delayMs={60} motion="stretch" className="h-3.5 w-4/5 mx-auto rounded-lg" />
          <SkeletonBlock delayMs={120} motion="drift-x" className="h-3.5 w-3/5 mx-auto rounded-lg" />
        </div>
      </div>
      </div>
    </RouteSkeletonGate>
  );
}

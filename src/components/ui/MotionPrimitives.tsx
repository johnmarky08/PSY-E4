"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";

/**
 * BlurText (inspired by reactbits.dev/text-animations/blur-text):
 * Re-animates smoothly whenever `text` or `triggerKey` changes, resolving
 * each word from soft focus into crisp alignment without layout shift.
 */
export function BlurText({
  text,
  triggerKey,
  as: Tag = "span",
  staggerMs = 26,
  className = "",
}: {
  text: string;
  triggerKey?: string | number;
  as?: "span" | "p" | "h1" | "h2" | "h3";
  staggerMs?: number;
  className?: string;
}) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const animKey = `${triggerKey ?? text}::${text}`;

  return (
    <Tag key={animKey} className={className}>
      {words.map((word, idx) => (
        <React.Fragment key={`${word}-${idx}`}>
          <span
            style={
              {
                "--pq-word-delay": `${Math.min(idx * staggerMs, 260)}ms`,
              } as React.CSSProperties
            }
            className="pq-blur-word"
          >
            {word}
          </span>
          {idx < words.length - 1 ? " " : ""}
        </React.Fragment>
      ))}
    </Tag>
  );
}

/**
 * CountUp (inspired by reactbits.dev/text-animations/count-up):
 * Smooth ease-out quintic numeric roll whenever `value` changes.
 */
export function CountUp({
  value,
  durationMs = 520,
  suffix = "",
  prefix = "",
  className = "",
}: {
  value: number;
  durationMs?: number;
  suffix?: string;
  prefix?: string;
  className?: string;
}) {
  const [display, setDisplay] = useState<number>(value);
  const prevRef = useRef<number>(value);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      prevRef.current = value;
      const id = window.requestAnimationFrame(() => setDisplay(value));
      return () => window.cancelAnimationFrame(id);
    }

    const from = prevRef.current;
    const to = value;
    prevRef.current = value;
    if (from === to) {
      const id = window.requestAnimationFrame(() => setDisplay(to));
      return () => window.cancelAnimationFrame(id);
    }

    let rafId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 4);
      setDisplay(Math.round(from + (to - from) * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [value, durationMs]);

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {display}
      {suffix}
    </span>
  );
}

/**
 * AnimatedContentSwap (inspired by reactbits.dev FadeContent / AnimatedContent):
 * Smoothly animates transitions when switching between modules, module sections,
 * tabs, flashcards, or quiz questions.
 */
export function AnimatedContentSwap({
  swapKey,
  direction = "fade",
  className = "",
  children,
}: {
  swapKey: string | number;
  direction?: "forward" | "backward" | "fade";
  className?: string;
  children: React.ReactNode;
}) {
  const animClass =
    direction === "forward"
      ? "pq-swap-forward"
      : direction === "backward"
        ? "pq-swap-backward"
        : "pq-swap-fade";

  return (
    <div key={swapKey} className={`${animClass} ${className}`}>
      {children}
    </div>
  );
}

export type GlidingTabItem<T extends string> = {
  id: T;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number;
};

/**
 * GlidingTabs (inspired by reactbits.dev RubberSegment / PillNav):
 * Segmented control with a smoothly gliding indicator pill.
 */
export function GlidingTabs<T extends string>({
  items,
  value,
  onChange,
  ariaLabel,
  variant = "light",
  size = "md",
  fullWidth = false,
  className = "",
}: {
  items: readonly GlidingTabItem<T>[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
  variant?: "light" | "moss" | "dark";
  size?: "sm" | "md";
  /** One row of equal-width tabs filling the container (no wrapping on narrow screens). */
  fullWidth?: boolean;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pill, setPill] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);

  useLayoutEffect(() => {
    const update = () => {
      const activeBtn = btnRefs.current[value];
      const container = containerRef.current;
      if (!activeBtn || !container) return;
      // Track the row too: a wrapped strip puts tabs on a second line.
      setPill({
        left: activeBtn.offsetLeft,
        top: activeBtn.offsetTop,
        width: activeBtn.offsetWidth,
        height: activeBtn.offsetHeight,
      });
    };

    update();
    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(update)
        : null;
    if (ro && containerRef.current) ro.observe(containerRef.current);
    window.addEventListener("resize", update);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [value, items]);

  const shellClass =
    variant === "dark"
      ? "border-white/15 bg-[#163B19]/90 text-[#DCEBCA]"
      : variant === "moss"
        ? "border-[#c7ddb5] bg-[#EEF3E9] text-[#4b6043]"
        : "border-[#ddead1] bg-white text-[#4b6043] shadow-2xs";

  const pillClass =
    variant === "dark"
      ? "pq-nav-active-pill bg-[#DCEBCA] text-[#0F2E12] shadow-sm"
      : variant === "moss"
        ? "pq-nav-active-pill bg-white text-[#0F2E12] shadow-2xs"
        : "pq-nav-active-pill bg-[#DCEBCA] text-[#0F2E12] shadow-2xs";

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      className={`cursor-pointer relative max-w-full items-center gap-1 rounded-xl border p-1 ${
        fullWidth ? "flex w-full flex-nowrap" : "inline-flex flex-wrap justify-center"
      } ${shellClass} ${className}`}
    >
      {pill && (
        <span
          aria-hidden="true"
          style={{
            transform: `translate3d(${pill.left}px, ${pill.top}px, 0)`,
            width: `${pill.width}px`,
            height: `${pill.height}px`,
          }}
          className={`pointer-events-none absolute left-0 top-0 rounded-lg transition-all duration-260 ease-[var(--pq-ease-out)] ${pillClass}`}
        />
      )}

      {items.map((item) => {
        const active = item.id === value;
        const activeText =
          variant === "moss"
            ? "pq-nav-active-text text-[#0F2E12]"
            : "pq-nav-active-text pq-nav-active-accent-text text-[#0F2E12]";
        const idleText =
          variant === "dark"
            ? "text-[#DCEBCA] hover:text-white"
            : "text-[#4b6043] hover:text-[#0F2E12]";

        return (
          <button
            key={item.id}
            ref={(el) => {
              btnRefs.current[item.id] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={`relative z-10 inline-flex items-center justify-center gap-1.5 rounded-lg text-center font-semibold transition-colors duration-200 outline-none focus:outline-none cursor-pointer ${
              fullWidth ? "min-w-0 flex-1 leading-tight" : ""
            } ${
              size === "sm"
                ? fullWidth
                  ? "min-h-8 px-1.5 py-1 text-[11px] sm:px-3 sm:text-xs"
                  : "min-h-8 px-3 py-1 text-xs"
                : fullWidth
                  ? "min-h-9 px-2 py-1.5 text-xs sm:px-3.5 sm:text-sm"
                  : "min-h-9 px-3.5 py-1.5 text-xs sm:text-sm"
            } ${active ? activeText : idleText}`}
          >
            {item.icon}
            <span>{item.label}</span>
            {item.badge !== undefined && (
              <span
                className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums transition-colors duration-200 ${
                  active
                    ? "pq-tab-badge-active"
                    : variant === "dark"
                      ? "bg-white/12 text-current"
                      : "pq-tab-badge"
                }`}
              >
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";

export const MODULE_DELETE_COMPLETE_MS = 220;
const MAX_PENDING_PROGRESS = 0.9;
const PENDING_PROGRESS_MS = 3500;

export function waitForModuleDeleteCompletion(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    window.setTimeout(resolve, MODULE_DELETE_COMPLETE_MS + 60);
  });
}

export function ModuleDeleteProgress({
  label,
  complete,
}: {
  label: string;
  complete: boolean;
}) {
  const [progress, setProgress] = useState(0);
  const progressRef = useRef(0);

  useEffect(() => {
    let frame = 0;
    const reducedMotion =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

    if (reducedMotion) {
      frame = window.requestAnimationFrame(() => {
        const next = complete ? 1 : MAX_PENDING_PROGRESS;
        progressRef.current = next;
        setProgress(next);
      });
      return () => window.cancelAnimationFrame(frame);
    }

    if (complete) {
      const startProgress = progressRef.current;
      const startedAt = performance.now();
      const finish = (now: number) => {
        const amount = Math.min(
          1,
          (now - startedAt) / MODULE_DELETE_COMPLETE_MS,
        );
        const eased = 1 - Math.pow(1 - amount, 3);
        const next = startProgress + (1 - startProgress) * eased;
        progressRef.current = next;
        setProgress(next);
        if (amount < 1) frame = window.requestAnimationFrame(finish);
      };
      frame = window.requestAnimationFrame(finish);
    } else {
      const startedAt = performance.now();
      const advance = (now: number) => {
        const elapsed = now - startedAt;
        const next = Math.min(
          MAX_PENDING_PROGRESS,
          (elapsed / PENDING_PROGRESS_MS) * MAX_PENDING_PROGRESS,
        );
        progressRef.current = next;
        setProgress(next);
        if (next < MAX_PENDING_PROGRESS) {
          frame = window.requestAnimationFrame(advance);
        }
      };
      frame = window.requestAnimationFrame(advance);
    }

    return () => window.cancelAnimationFrame(frame);
  }, [complete]);

  return (
    <div
      className="pq-module-delete-overlay"
      role="status"
      aria-live="polite"
      aria-busy={!complete}
      aria-atomic="true"
    >
      <span
        aria-hidden="true"
        className="pq-module-delete-strike"
        style={{ transform: `scaleX(${progress})` }}
      />
      <span className="sr-only">
        {complete ? `${label} complete` : label}
      </span>
    </div>
  );
}

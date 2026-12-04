"use client";

// Reports reading progress: watches section headings (full-page view) or the
// current card (card view), debounced 2 s, and calls saveReadingProgress.
import { useEffect, useRef } from "react";
import { saveReadingProgress } from "@/actions/progress";

export function ReadingTracker({
  moduleId,
  sectionIds,
  currentSectionId,
}: {
  moduleId: string;
  sectionIds: string[];
  /** Card view: the visible section. Omit in full-page view. */
  currentSectionId?: string;
}) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSent = useRef<string | null>(null);

  const report = (sectionId: string) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (lastSent.current === sectionId) return;
      lastSent.current = sectionId;
      void saveReadingProgress({
        moduleId,
        sectionId,
        index: Math.max(0, sectionIds.indexOf(sectionId)),
        total: Math.max(1, sectionIds.length),
      });
    }, 2000);
  };

  useEffect(() => {
    if (currentSectionId) {
      report(currentSectionId);
      return;
    }
    const headings = Array.from(document.querySelectorAll<HTMLElement>("[data-section-id]"));
    if (headings.length === 0) {
      if (sectionIds[0]) report(sectionIds[0]);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          // heading crossed the top of the viewport
          if (!e.isIntersecting && e.boundingClientRect.top < 0) {
            const id = e.target.getAttribute("data-section-id");
            if (id) report(id);
          }
        }
      },
      { threshold: 0 },
    );
    headings.forEach((h) => observer.observe(h));
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentSectionId, moduleId]);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  return null;
}

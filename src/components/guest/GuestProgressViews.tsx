"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ProgressRing } from "@/components/module/ProgressRing";
import { useIsGuest } from "@/components/guest/GuestMode";
import {
  GUEST_PROGRESS_EVENT,
  countGuestDueFlashcards,
  getGuestReading,
  type GuestReadingEntry,
} from "@/lib/guest/store";

/** Re-reads guest progress after mount and whenever it changes (hydration-safe). */
function useGuestSnapshot<T>(read: () => T, initial: T): T {
  const [value, setValue] = useState<T>(initial);
  useEffect(() => {
    const update = () => setValue(read());
    update();
    window.addEventListener(GUEST_PROGRESS_EVENT, update);
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener(GUEST_PROGRESS_EVENT, update);
      window.removeEventListener("storage", update);
    };
    // read is a stable module function at every call site
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return value;
}

/** Guest reading progress keyed by module id (empty until mounted). */
export function useGuestReading(): Record<string, GuestReadingEntry> {
  return useGuestSnapshot(getGuestReading, {});
}

type ModuleProgress = { percent: number; last_section_id: string | null } | null | undefined;

/** A module's progress, using the guest's device progress when nobody is signed in. */
export function guestAwareProgress(
  isGuest: boolean,
  reading: Record<string, GuestReadingEntry>,
  moduleId: string,
  progress: ModuleProgress,
): { percent: number; last_section_id: string | null } | null {
  if (!isGuest) return progress ?? null;
  const entry = reading[moduleId];
  return entry ? { percent: entry.percent, last_section_id: entry.last_section_id } : (progress ?? null);
}

export function useGuestAwareProgress(moduleId: string, progress: ModuleProgress) {
  const isGuest = useIsGuest();
  const reading = useGuestReading();
  return guestAwareProgress(isGuest, reading, moduleId, progress);
}

function readInProgressCount() {
  return Object.values(getGuestReading()).filter((r) => r.percent < 100).length;
}

/** A device-side count for a guest's dashboard stat. */
export function GuestLocalCount({ kind }: { kind: "reading" | "due" }) {
  const value = useGuestSnapshot(kind === "due" ? countGuestDueFlashcards : readInProgressCount, 0);
  return <>{value}</>;
}

/** "Continue reading" from the guest's device progress (published modules only). */
export function GuestContinueReading({
  modules,
}: {
  modules: { id: string; slug: string; title: string }[];
}) {
  const reading = useGuestReading();
  const byId = new Map(modules.map((m) => [m.id, m]));
  const list = Object.entries(reading)
    .filter(([id, r]) => r.percent < 100 && byId.has(id))
    .sort((a, b) => b[1].updated_at.localeCompare(a[1].updated_at))
    .slice(0, 5)
    .map(([id, r]) => ({ ...byId.get(id)!, percent: r.percent, last_section_id: r.last_section_id }));

  if (list.length === 0) {
    return (
      <div className="rounded-2xl border border-[#ddead1] bg-[#F8FAF6] p-4 text-xs text-[#606F49] sm:p-5 sm:text-sm">
        <p className="font-semibold text-[#0F2E12]">No modules in progress yet.</p>
        <p className="mt-1">
          Open the{" "}
          <Link href="/study" className="font-semibold text-[#245A1F] underline cursor-pointer">
            Study Library
          </Link>{" "}
          to start reading. As a guest, your progress is saved on this device.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {list.map((mod) => {
        const href = mod.last_section_id ? `/study/${mod.slug}?s=${mod.last_section_id}` : `/study/${mod.slug}`;
        return (
          <Link
            key={mod.id}
            href={href}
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
                    <div className="h-full rounded-full bg-[#3F7A2E]" style={{ width: `${mod.percent}%` }} />
                  </div>
                  <span className="shrink-0 text-[11px] font-medium text-[#606F49]">{mod.percent}% read</span>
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
  );
}

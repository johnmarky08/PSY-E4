"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { importGuestProgress } from "@/actions/guest-import";
import { toast } from "@/components/ui/Toaster";
import {
  clearGuestImportableProgress,
  getGuestFlashcards,
  getGuestReading,
  hasGuestProgressToImport,
} from "@/lib/guest/store";

/**
 * Mounted for signed-in users. If this device has guest progress from before signing
 * in, it is brought into the account once (reading progress and flashcard boxes; guest
 * quiz attempts stay unranked and are not imported), then cleared from the device.
 */
export function GuestProgressImporter() {
  const router = useRouter();
  const started = useRef(false);

  useEffect(() => {
    if (started.current || !hasGuestProgressToImport()) return;
    started.current = true;

    const reading = Object.entries(getGuestReading()).map(([moduleId, r]) => ({
      moduleId,
      percent: r.percent,
      lastSectionId: r.last_section_id,
      completedAt: r.completed_at,
    }));
    const flashcards = Object.entries(getGuestFlashcards()).map(([key, c]) => ({
      key,
      box: c.box,
      nextReviewAt: c.next_review_at,
      lastReviewedAt: c.last_reviewed_at,
      reviewCount: c.review_count,
    }));

    void importGuestProgress({ reading, flashcards })
      .then((res) => {
        if (!res.ok) {
          // Keep the device copy so a later visit can try again (e.g. rate limited).
          started.current = false;
          return;
        }
        clearGuestImportableProgress();
        if (res.data.reading + res.data.flashcards > 0) {
          toast.success("Your progress from this device was added to your account.");
          router.refresh();
        }
      })
      .catch(() => {
        started.current = false;
      });
  }, [router]);

  return null;
}

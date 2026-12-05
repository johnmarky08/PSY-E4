import { Suspense } from "react";
import type { Metadata } from "next";
import { PracticeCenterClient } from "@/components/practice/PracticeCenterClient";
import { PracticeCenterAnimatedSkeleton } from "@/components/ui/AnimatedSkeleton";
import { loadPracticeCenterData } from "@/lib/data/practice";

export const metadata: Metadata = {
  title: "Weak Spots Practice",
};

async function WeakSpotsContent() {
  const data = await loadPracticeCenterData();
  return <PracticeCenterClient data={data} focusWeakSpotsOnly />;
}

export default function WeakSpotsPage() {
  return (
    <Suspense fallback={<PracticeCenterAnimatedSkeleton />}>
      <WeakSpotsContent />
    </Suspense>
  );
}

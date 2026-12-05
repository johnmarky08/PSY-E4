import { Suspense } from "react";
import type { Metadata } from "next";
import { PracticeCenterClient } from "@/components/practice/PracticeCenterClient";
import { PracticeCenterAnimatedSkeleton } from "@/components/ui/AnimatedSkeleton";
import { loadPracticeCenterData } from "@/lib/data/practice";

export const metadata: Metadata = {
  title: "Practice Center",
};

async function PracticePageContent({
  searchParams,
}: {
  searchParams: Promise<{ module?: string }>;
}) {
  const [params, data] = await Promise.all([
    searchParams,
    loadPracticeCenterData(),
  ]);

  return (
    <PracticeCenterClient data={data} initialModuleParam={params.module} />
  );
}

export default function PracticePage({
  searchParams,
}: {
  searchParams: Promise<{ module?: string }>;
}) {
  return (
    <Suspense fallback={<PracticeCenterAnimatedSkeleton />}>
      <PracticePageContent searchParams={searchParams} />
    </Suspense>
  );
}

import { Suspense } from "react";
import type { Metadata } from "next";
import { QuizResultsHost } from "@/components/quiz/ResultsView";
import { CompactStatusSkeleton } from "@/components/ui/AnimatedSkeleton";
import { loadQuizResultsData } from "@/lib/data/practice";

export const metadata: Metadata = {
  title: "Practice Results",
};

async function PracticeResultsContent({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const { attemptId } = await params;
  const data = await loadQuizResultsData(attemptId, "practice");

  return (
    <QuizResultsHost
      attemptId={data.attemptId}
      expectedMode="practice"
      serverResults={data.serverResults}
      isPreviewMode={data.isPreviewMode}
      isGuestAttempt={data.isGuestAttempt}
      isGuest={data.isGuest}
      previewTerms={data.previewTerms}
    />
  );
}

export default function PracticeResultsPage({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <CompactStatusSkeleton
          fullScreen
          label="Loading practice results"
          sublabel="Gathering your answers and progress."
        />
      }
    >
      <PracticeResultsContent params={params} />
    </Suspense>
  );
}

import { Suspense } from "react";
import type { Metadata } from "next";
import { QuizResultsHost } from "@/components/quiz/ResultsView";
import { RouteSkeletonGate } from "@/components/ui/NavigationFeedback";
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
        <RouteSkeletonGate>
          <div
            role="status"
            aria-busy="true"
            aria-label="Loading practice results"
            className="min-h-[70dvh] bg-[#0B220E]"
          />
        </RouteSkeletonGate>
      }
    >
      <PracticeResultsContent params={params} />
    </Suspense>
  );
}

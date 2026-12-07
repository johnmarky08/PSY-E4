import { Suspense } from "react";
import type { Metadata } from "next";
import { QuizResultsHost } from "@/components/quiz/ResultsView";
import { CompactStatusSkeleton } from "@/components/ui/AnimatedSkeleton";
import { loadQuizResultsData } from "@/lib/data/practice";

export const metadata: Metadata = {
  title: "Challenge Results",
};

async function ChallengeResultsContent({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const { attemptId } = await params;
  const data = await loadQuizResultsData(attemptId, "challenge");

  return (
    <QuizResultsHost
      attemptId={data.attemptId}
      expectedMode="challenge"
      serverResults={data.serverResults}
      isPreviewMode={data.isPreviewMode}
      isGuestAttempt={data.isGuestAttempt}
      isGuest={data.isGuest}
      previewTerms={data.previewTerms}
    />
  );
}

export default function ChallengeResultsPage({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <CompactStatusSkeleton
          fullScreen
          label="Loading Challenge Results"
          sublabel="Gathering your answers and score."
        />
      }
    >
      <ChallengeResultsContent params={params} />
    </Suspense>
  );
}

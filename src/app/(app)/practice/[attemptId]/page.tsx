import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { QuizPlayHost } from "@/components/quiz/QuizPlayer";
import { CompactStatusSkeleton } from "@/components/ui/AnimatedSkeleton";
import { RouteSkeletonGate } from "@/components/ui/NavigationFeedback";
import { loadQuizPlayData } from "@/lib/data/practice";

export const metadata: Metadata = {
  title: "Practice Quiz",
};

async function PracticeAttemptContent({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const { attemptId } = await params;
  const data = await loadQuizPlayData(attemptId, "practice");

  if (data.serverPlay?.attempt.status === "finished") {
    redirect(`/practice/${attemptId}/results`);
  }

  return (
    <QuizPlayHost
      attemptId={data.attemptId}
      expectedMode="practice"
      serverPlay={data.serverPlay}
      isPreviewMode={data.isPreviewMode}
      isGuestAttempt={data.isGuestAttempt}
      previewTerms={data.previewTerms}
    />
  );
}

export default function PracticeAttemptPage({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <RouteSkeletonGate>
          <div className="min-h-[75dvh] bg-[#0B220E] pt-10">
            <CompactStatusSkeleton
              label="Preparing Practice Session"
              sublabel="Assembling questions and mastery distractors"
            />
          </div>
        </RouteSkeletonGate>
      }
    >
      <PracticeAttemptContent params={params} />
    </Suspense>
  );
}

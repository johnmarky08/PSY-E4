import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { QuizPlayHost } from "@/components/quiz/QuizPlayer";
import { CompactStatusSkeleton } from "@/components/ui/AnimatedSkeleton";
import { RouteSkeletonGate } from "@/components/ui/NavigationFeedback";
import { loadQuizPlayData } from "@/lib/data/practice";

export const metadata: Metadata = {
  title: "Timed Challenge",
};

async function ChallengeAttemptContent({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const { attemptId } = await params;
  const data = await loadQuizPlayData(attemptId, "challenge");

  if (data.serverPlay?.attempt.status === "finished") {
    redirect(`/challenge/${attemptId}/results`);
  }

  return (
    <QuizPlayHost
      attemptId={data.attemptId}
      expectedMode="challenge"
      serverPlay={data.serverPlay}
      isPreviewMode={data.isPreviewMode}
      isGuestAttempt={data.isGuestAttempt}
      previewTerms={data.previewTerms}
    />
  );
}

export default function ChallengeAttemptPage({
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
              label="Starting Timed Challenge"
              sublabel="Synchronizing timer and topic questions"
            />
          </div>
        </RouteSkeletonGate>
      }
    >
      <ChallengeAttemptContent params={params} />
    </Suspense>
  );
}

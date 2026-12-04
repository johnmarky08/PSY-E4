import { Suspense } from "react";
import { InDevelopment } from "@/components/layout/InDevelopment";

async function ChallengeResultsContent({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const { attemptId } = await params;
  return (
    <InDevelopment
      sectionLabel="Challenge Center"
      pageTitle="Challenge Results"
      routeBadge={`/challenge/${attemptId}/results`}
      subRoutes={[
        { label: "Active Challenges", href: "/challenge" },
        { label: "Leaderboard", href: "/challenge/leaderboard" },
        { label: "Challenge Play", href: `/challenge/${attemptId}` },
        { label: "Challenge Results", href: `/challenge/${attemptId}/results`, active: true },
      ]}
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
        <InDevelopment
          sectionLabel="Challenge Center"
          pageTitle="Challenge Results"
          routeBadge="/challenge/[attemptId]/results"
        />
      }
    >
      <ChallengeResultsContent params={params} />
    </Suspense>
  );
}

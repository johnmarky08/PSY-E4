import { Suspense } from "react";
import { InDevelopment } from "@/components/layout/InDevelopment";

async function ChallengePlayContent({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const { attemptId } = await params;
  return (
    <InDevelopment
      sectionLabel="Challenge Center"
      pageTitle="Timed Challenge Play"
      routeBadge={`/challenge/${attemptId}`}
      subRoutes={[
        { label: "Active Challenges", href: "/challenge" },
        { label: "Leaderboard", href: "/challenge/leaderboard" },
        { label: "Challenge Play", href: `/challenge/${attemptId}`, active: true },
        { label: "Challenge Results", href: `/challenge/${attemptId}/results` },
      ]}
    />
  );
}

export default function ChallengePlayPage({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <InDevelopment
          sectionLabel="Challenge Center"
          pageTitle="Timed Challenge Play"
          routeBadge="/challenge/[attemptId]"
        />
      }
    >
      <ChallengePlayContent params={params} />
    </Suspense>
  );
}

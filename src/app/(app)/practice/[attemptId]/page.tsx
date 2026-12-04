import { Suspense } from "react";
import { InDevelopment } from "@/components/layout/InDevelopment";

async function PracticeAttemptContent({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const { attemptId } = await params;
  return (
    <InDevelopment
      sectionLabel="Practice Center"
      pageTitle="Practice Quiz Player"
      routeBadge={`/practice/${attemptId}`}
      subRoutes={[
        { label: "Practice Setup", href: "/practice" },
        { label: "Flashcards", href: "/practice/flashcards" },
        { label: "Weak Spots", href: "/practice/weak-spots" },
        { label: "Quiz Player", href: `/practice/${attemptId}`, active: true },
        { label: "Quiz Results", href: `/practice/${attemptId}/results` },
      ]}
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
        <InDevelopment
          sectionLabel="Practice Center"
          pageTitle="Practice Quiz Player"
          routeBadge="/practice/[attemptId]"
        />
      }
    >
      <PracticeAttemptContent params={params} />
    </Suspense>
  );
}

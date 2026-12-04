import { Suspense } from "react";
import { InDevelopment } from "@/components/layout/InDevelopment";

async function PracticeResultsContent({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const { attemptId } = await params;
  return (
    <InDevelopment
      sectionLabel="Practice Center"
      pageTitle="Practice Results"
      routeBadge={`/practice/${attemptId}/results`}
      subRoutes={[
        { label: "Practice Setup", href: "/practice" },
        { label: "Flashcards", href: "/practice/flashcards" },
        { label: "Weak Spots", href: "/practice/weak-spots" },
        { label: "Quiz Player", href: `/practice/${attemptId}` },
        { label: "Quiz Results", href: `/practice/${attemptId}/results`, active: true },
      ]}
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
        <InDevelopment
          sectionLabel="Practice Center"
          pageTitle="Practice Results"
          routeBadge="/practice/[attemptId]/results"
        />
      }
    >
      <PracticeResultsContent params={params} />
    </Suspense>
  );
}

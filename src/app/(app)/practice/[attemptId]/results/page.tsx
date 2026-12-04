// TEST UI — practice results with "Retry wrong ones".
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { requireUserPage } from "@/lib/auth/guards";
import { getAttemptResults } from "@/lib/data/quiz";
import { ResultsView } from "@/components/quiz/ResultsView";
import { RetryWrongButton } from "@/components/dev/StartAttempt";
import { uuid } from "@/lib/validation/common";

type Props = { params: Promise<{ attemptId: string }> };

export default function PracticeResultsPage(props: Props) {
  return (
    <main>
      <h1>Results</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <Results {...props} />
      </Suspense>
    </main>
  );
}

async function Results({ params }: Props) {
  const ctx = await requireUserPage();
  const { attemptId } = await params;
  if (!uuid.safeParse(attemptId).success) notFound();
  const data = await getAttemptResults(ctx, attemptId);
  if (!data) notFound();
  if (data.attempt.mode === "challenge") redirect(`/challenge/${attemptId}/results`);
  if (data.attempt.status === "in_progress") redirect(`/practice/${attemptId}`);
  return (
    <>
      <ResultsView data={data} />
      {data.attempt.user_id === ctx.user.id && data.attempt.status === "finished" && <RetryWrongButton attemptId={attemptId} />}
    </>
  );
}

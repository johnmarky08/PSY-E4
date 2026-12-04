// TEST UI — challenge score breakdown; answers only after the challenge ends.
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireUserPage } from "@/lib/auth/guards";
import { getAttemptResults } from "@/lib/data/quiz";
import { ResultsView } from "@/components/quiz/ResultsView";
import { uuid } from "@/lib/validation/common";

type Props = { params: Promise<{ attemptId: string }> };

export default function ChallengeResultsPage(props: Props) {
  return (
    <main>
      <h1>Challenge results</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <Results {...props} />
      </Suspense>
      <p><Link href="/challenge/leaderboard">Leaderboard</Link></p>
    </main>
  );
}

async function Results({ params }: Props) {
  const ctx = await requireUserPage();
  const { attemptId } = await params;
  if (!uuid.safeParse(attemptId).success) notFound();
  const data = await getAttemptResults(ctx, attemptId);
  if (!data) notFound();
  if (data.attempt.mode !== "challenge") redirect(`/practice/${attemptId}/results`);
  if (data.attempt.status === "in_progress") redirect(`/challenge/${attemptId}`);
  return (
    <>
      {data.challenge && <h2>{data.challenge.title}</h2>}
      <ResultsView data={data} />
    </>
  );
}

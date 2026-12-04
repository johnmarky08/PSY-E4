// TEST UI — timed challenge play (the timer is display only; the server enforces the deadline).
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { requireUserPage } from "@/lib/auth/guards";
import { getAttemptForPlay } from "@/lib/data/quiz";
import { QuizPlayer } from "@/components/quiz/QuizPlayer";
import { uuid } from "@/lib/validation/common";

type Props = { params: Promise<{ attemptId: string }> };

export default function ChallengePlayPage(props: Props) {
  return (
    <main>
      <Suspense fallback={<p>Loading…</p>}>
        <Play {...props} />
      </Suspense>
    </main>
  );
}

async function Play({ params }: Props) {
  const ctx = await requireUserPage();
  const { attemptId } = await params;
  if (!uuid.safeParse(attemptId).success) notFound();
  const data = await getAttemptForPlay(ctx, attemptId);
  if (!data) notFound();
  if (data.attempt.mode !== "challenge") redirect(`/practice/${attemptId}`);
  if (data.attempt.status !== "in_progress") redirect(`/challenge/${attemptId}/results`);
  return (
    <>
      <h1>{data.challenge?.title ?? "Challenge"}</h1>
      <QuizPlayer attemptId={attemptId} items={data.items} mode="challenge" deadline={data.deadline} />
    </>
  );
}

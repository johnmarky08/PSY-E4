// TEST UI — practice / weak-spots play.
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { requireUserPage } from "@/lib/auth/guards";
import { getAttemptForPlay } from "@/lib/data/quiz";
import { QuizPlayer } from "@/components/quiz/QuizPlayer";
import { uuid } from "@/lib/validation/common";

type Props = { params: Promise<{ attemptId: string }> };

export default function PracticePlayPage(props: Props) {
  return (
    <main>
      <h1>Practice</h1>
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
  if (data.attempt.mode === "challenge") redirect(`/challenge/${attemptId}`);
  if (data.attempt.status !== "in_progress") redirect(`/practice/${attemptId}/results`);
  return <QuizPlayer attemptId={attemptId} items={data.items} mode={data.attempt.mode} deadline={null} />;
}

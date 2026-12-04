// TEST UI — active challenges with your best score and weekly status.
import { Suspense } from "react";
import Link from "next/link";
import { requireUserPage } from "@/lib/auth/guards";
import { listActiveChallenges } from "@/lib/data/quiz";
import { StartChallengeButton } from "@/components/dev/StartAttempt";

export default function ChallengesPage() {
  return (
    <main>
      <h1>Challenge Center</h1>
      <p><Link href="/challenge/leaderboard">Leaderboard</Link></p>
      <Suspense fallback={<p>Loading…</p>}>
        <List />
      </Suspense>
    </main>
  );
}

async function List() {
  const ctx = await requireUserPage();
  const challenges = await listActiveChallenges(ctx);
  if (challenges.length === 0) return <p>No active challenges right now.</p>;
  return (
    <ul>
      {challenges.map((c) => (
        <li key={c.id}>
          <strong>{c.title}</strong> — {c.question_count} questions, {Math.round(c.time_limit_seconds / 60)} min ·{" "}
          best {c.best?.score ?? "–"} · {c.playedThisWeek ? "counted this week" : "not played this week"}{" "}
          <StartChallengeButton challengeId={c.id} />{" "}
          <Link href={`/challenge/leaderboard?scope=${c.id}`}>Leaderboard</Link>
          {c.description && <p>{c.description}</p>}
        </li>
      ))}
    </ul>
  );
}

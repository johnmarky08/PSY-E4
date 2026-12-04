// TEST UI — leaderboard: ?scope=<challengeId> (omit = overall) &period=all|weekly
import { Suspense } from "react";
import Link from "next/link";
import { requireUserPage } from "@/lib/auth/guards";
import { getLeaderboard, listActiveChallenges } from "@/lib/data/quiz";
import { formatDuration } from "@/lib/dates/week";
import { uuid } from "@/lib/validation/common";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function LeaderboardPage(props: Props) {
  return (
    <main>
      <h1>Leaderboard</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <Board {...props} />
      </Suspense>
    </main>
  );
}

async function Board({ searchParams }: Props) {
  const ctx = await requireUserPage();
  const sp = await searchParams;
  const scope = typeof sp.scope === "string" && uuid.safeParse(sp.scope).success ? sp.scope : null;
  const period = sp.period === "weekly" ? "weekly" : "all";
  const [rows, challenges] = await Promise.all([getLeaderboard(ctx, { challengeId: scope, period }), listActiveChallenges(ctx)]);
  const q = (s: string | null, p: string) => `/challenge/leaderboard?${s ? `scope=${s}&` : ""}period=${p}`;

  return (
    <>
      <nav style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Link href={q(null, period)}>Overall</Link>
        {challenges.map((c) => <Link key={c.id} href={q(c.id, period)}>{c.title}</Link>)}
        <span>|</span>
        <Link href={q(scope, "all")}>All time</Link>
        <Link href={q(scope, "weekly")}>This week</Link>
      </nav>
      <table>
        <thead>
          <tr><th>Rank</th><th>Name</th><th>Score</th><th>Time</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.user_id} style={r.is_me ? { fontWeight: "bold" } : undefined}>
              <td>{r.rank}</td>
              <td>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {r.avatar_url && <img src={r.avatar_url} alt="" width={20} height={20} />} {r.name}
                {r.is_me ? " (you)" : ""}
              </td>
              <td>{r.score}</td>
              <td>{formatDuration(r.duration_ms)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && <p>No scores yet.</p>}
    </>
  );
}

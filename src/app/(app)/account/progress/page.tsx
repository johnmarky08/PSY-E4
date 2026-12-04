// TEST UI — attempt history and reading progress.
import { Suspense } from "react";
import Link from "next/link";
import { requireUserPage } from "@/lib/auth/guards";
import { listMyAttempts } from "@/lib/data/quiz";

export default function ProgressPage() {
  return (
    <main>
      <h1>My progress</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <History />
      </Suspense>
    </main>
  );
}

async function History() {
  const ctx = await requireUserPage();
  const [attempts, { data: reading }] = await Promise.all([
    listMyAttempts(ctx),
    ctx.supabase
      .from("reading_progress")
      .select("percent, completed_at, module:modules(slug, title)")
      .eq("user_id", ctx.user.id)
      .order("updated_at", { ascending: false }),
  ]);
  return (
    <>
      <h2>Attempts</h2>
      <ul>
        {attempts.map((a) => (
          <li key={a.id}>
            {new Date(a.started_at).toLocaleString()} · {a.mode} · {a.status} · {a.correct_count}/{a.question_count} · {a.score} pts{" "}
            {a.status !== "in_progress" && (
              <Link href={`/${a.mode === "challenge" ? "challenge" : "practice"}/${a.id}/results`}>Results</Link>
            )}
          </li>
        ))}
      </ul>
      <h2>Reading</h2>
      <ul>
        {(reading ?? []).map((r, i) => {
          const m = Array.isArray(r.module) ? r.module[0] : r.module;
          return m ? (
            <li key={i}>
              <Link href={`/study/${m.slug}`}>{m.title}</Link> — {r.percent}%{r.completed_at ? " ✓" : ""}
            </li>
          ) : null;
        })}
      </ul>
    </>
  );
}

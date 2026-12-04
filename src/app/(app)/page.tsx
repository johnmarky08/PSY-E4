// TEST UI — home: continue reading, flashcards due, weekly rank, active challenges.
import { Suspense } from "react";
import Link from "next/link";
import { requireUserPage } from "@/lib/auth/guards";
import { getHomeData } from "@/lib/data/home";

export default function HomePage() {
  return (
    <main>
      <h1>Home</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <Home />
      </Suspense>
    </main>
  );
}

async function Home() {
  const ctx = await requireUserPage();
  const data = await getHomeData(ctx);
  return (
    <>
      <p>Hi, {ctx.profile.display_name}!</p>
      <h2>Continue reading</h2>
      {data.continueReading.length === 0 ? (
        <p>Nothing in progress. <Link href="/study">Browse modules</Link></p>
      ) : (
        <ul>
          {data.continueReading.map((m) => (
            <li key={m.id}>
              <Link href={`/study/${m.slug}${m.last_section_id ? `?s=${m.last_section_id}` : ""}`}>{m.title}</Link> — {m.percent}%
            </li>
          ))}
        </ul>
      )}
      <h2>Flashcards due today</h2>
      <p>{data.dueFlashcards} card(s) due. <Link href="/practice/flashcards">Review</Link></p>
      <h2>This week</h2>
      <p>{data.weeklyRank ? `Rank #${data.weeklyRank.rank} · ${data.weeklyRank.score} pts` : "No ranked challenge yet this week."}</p>
      <h2>Active challenges</h2>
      <ul>
        {data.challenges.map((c) => (
          <li key={c.id}>
            {c.title} — best {c.best?.score ?? "–"} <Link href="/challenge">Play</Link>
          </li>
        ))}
      </ul>
    </>
  );
}

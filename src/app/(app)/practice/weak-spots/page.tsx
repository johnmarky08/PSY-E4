// TEST UI — weak items summary, then start a weak-spots attempt.
import { Suspense } from "react";
import { requireUserPage } from "@/lib/auth/guards";
import { getWeakSummary } from "@/lib/data/quiz";
import { listLibraryModules } from "@/lib/data/modules";
import { StartAttemptForm } from "@/components/dev/StartAttempt";

export default function WeakSpotsPage() {
  return (
    <main>
      <h1>Weak spots</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <Weak />
      </Suspense>
    </main>
  );
}

async function Weak() {
  const ctx = await requireUserPage();
  const [weak, modules] = await Promise.all([getWeakSummary(ctx), listLibraryModules(ctx, { sort: "az" })]);
  if (weak.length < 5) return <p>No weak spots yet — keep practicing!</p>;
  return (
    <>
      <ul>
        {weak.slice(0, 30).map((w, i) => (
          <li key={i}>{w.label} — missed {w.misses}×</li>
        ))}
      </ul>
      <StartAttemptForm mode="weak_spots" modules={modules.map((m) => ({ id: m.id, title: m.title }))} />
    </>
  );
}

// TEST UI — practice setup form, then startAttempt.
import { Suspense } from "react";
import { requireUserPage } from "@/lib/auth/guards";
import { listLibraryModules } from "@/lib/data/modules";
import { StartAttemptForm } from "@/components/dev/StartAttempt";

export default function PracticePage() {
  return (
    <main>
      <h1>Practice Center</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <Setup />
      </Suspense>
    </main>
  );
}

async function Setup() {
  const ctx = await requireUserPage();
  const modules = await listLibraryModules(ctx, { sort: "az" });
  return <StartAttemptForm mode="practice" modules={modules.map((m) => ({ id: m.id, title: m.title }))} />;
}

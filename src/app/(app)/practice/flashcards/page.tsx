// TEST UI — Leitner deck. ?modules=<id,id>&all=1 (review all) &learning=1 (box ≤ 2 only)
import { Suspense } from "react";
import { requireUserPage } from "@/lib/auth/guards";
import { listLibraryModules } from "@/lib/data/modules";
import { getDeck } from "@/lib/data/flashcards";
import { Deck } from "@/components/flashcards/Deck";
import { uuid } from "@/lib/validation/common";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function FlashcardsPage(props: Props) {
  return (
    <main>
      <h1>Flashcards</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <Cards {...props} />
      </Suspense>
    </main>
  );
}

async function Cards({ searchParams }: Props) {
  const ctx = await requireUserPage();
  const sp = await searchParams;
  const raw = Array.isArray(sp.modules) ? sp.modules.join(",") : (sp.modules ?? "");
  const moduleIds = raw.split(",").filter((id) => uuid.safeParse(id).success).slice(0, 50);
  const modules = await listLibraryModules(ctx, { sort: "az" });

  return (
    <>
      <form action="/practice/flashcards">
        <fieldset>
          <legend>Modules</legend>
          {modules.map((m) => (
            <label key={m.id} style={{ display: "block" }}>
              <input type="checkbox" name="modules" value={m.id} defaultChecked={moduleIds.includes(m.id)} /> {m.title}
            </label>
          ))}
        </fieldset>
        <label><input type="checkbox" name="all" value="1" defaultChecked={sp.all === "1"} /> Review all</label>{" "}
        <label><input type="checkbox" name="learning" value="1" defaultChecked={sp.learning === "1"} /> Still learning only</label>{" "}
        <button type="submit">Load deck</button>
      </form>
      {moduleIds.length > 0 && (
        <Deck cards={await getDeck(ctx, moduleIds, { reviewAll: sp.all === "1", stillLearningOnly: sp.learning === "1" })} />
      )}
    </>
  );
}

// TEST UI — module library with filters (GET form), sort and progress.
import { Suspense } from "react";
import Link from "next/link";
import { requireUserPage } from "@/lib/auth/guards";
import { getLabels, listLibraryModules, type LibraryFilters } from "@/lib/data/modules";
import { DIFFICULTIES, EXAM_PERIODS, type DifficultyLevel, type ExamPeriod } from "@/types/db";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const str = (v: string | string[] | undefined) => (typeof v === "string" && v ? v : undefined);

export default function StudyPage(props: Props) {
  return (
    <main>
      <h1>Study Center</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <Library {...props} />
      </Suspense>
    </main>
  );
}

async function Library({ searchParams }: Props) {
  const ctx = await requireUserPage();
  const sp = await searchParams;
  const filters: LibraryFilters = {
    category: str(sp.category),
    subject: str(sp.subject),
    tags: str(sp.tags)?.split(",").filter(Boolean),
    difficulty: DIFFICULTIES.includes(sp.difficulty as DifficultyLevel) ? (sp.difficulty as DifficultyLevel) : undefined,
    year: Number(sp.year) >= 1 && Number(sp.year) <= 6 ? Number(sp.year) : undefined,
    exam: EXAM_PERIODS.includes(sp.exam as ExamPeriod) ? (sp.exam as ExamPeriod) : undefined,
    q: str(sp.q),
    sort: sp.sort === "az" ? "az" : "newest",
  };
  const [labels, modules] = await Promise.all([getLabels(ctx), listLibraryModules(ctx, filters)]);

  return (
    <>
      <form action="/study" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <input name="q" placeholder="Search titles" defaultValue={filters.q} />
        <select name="category" defaultValue={filters.category ?? ""}>
          <option value="">All categories</option>
          {labels.categories.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
        </select>
        <select name="subject" defaultValue={filters.subject ?? ""}>
          <option value="">All subjects</option>
          {labels.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select name="difficulty" defaultValue={filters.difficulty ?? ""}>
          <option value="">Any difficulty</option>
          {DIFFICULTIES.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        <select name="year" defaultValue={filters.year ? String(filters.year) : ""}>
          <option value="">Any year</option>
          {[1, 2, 3, 4].map((y) => <option key={y} value={y}>Year {y}</option>)}
        </select>
        <select name="exam" defaultValue={filters.exam ?? ""}>
          <option value="">Any exam period</option>
          {EXAM_PERIODS.map((e) => <option key={e} value={e}>{e}</option>)}
        </select>
        <input name="tags" placeholder="tag-slugs,comma" defaultValue={filters.tags?.join(",")} />
        <select name="sort" defaultValue={filters.sort}>
          <option value="newest">Newest</option>
          <option value="az">A–Z</option>
        </select>
        <button type="submit">Apply</button>
      </form>
      <ul>
        {modules.map((m) => (
          <li key={m.id}>
            <Link href={`/study/${m.slug}`}>{m.title}</Link>
            {m.subtitle ? ` — ${m.subtitle}` : ""} · {m.subject?.category?.name ?? "Uncategorized"} / {m.subject?.name ?? "–"} ·{" "}
            {m.difficulty ?? "–"} · progress {m.progress?.percent ?? 0}%
            {m.progress && m.progress.percent < 100 && m.progress.last_section_id && (
              <> · <Link href={`/study/${m.slug}?s=${m.progress.last_section_id}`}>Continue</Link></>
            )}
          </li>
        ))}
      </ul>
      {modules.length === 0 && <p>No modules match these filters.</p>}
    </>
  );
}

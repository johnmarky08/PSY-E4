// TEST UI — most-missed terms (needs ≥ 5 answers per term in the last N days).
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth/guards";
import { getMostMissedTerms } from "@/lib/data/admin";
import { uuid } from "@/lib/validation/common";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function ReportPage(props: Props) {
  return (
    <main>
      <h1>Most-missed terms</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <Report {...props} />
      </Suspense>
    </main>
  );
}

async function Report({ params, searchParams }: Props) {
  const ctx = await requireAdminPage();
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const sp = await searchParams;
  const days = Math.min(Math.max(Number(sp.days) || 90, 1), 3650);
  const rows = await getMostMissedTerms(ctx, id, days);
  return (
    <>
      <p>Last {days} days.</p>
      <table>
        <thead><tr><th>Term</th><th>Answers</th><th>Misses</th><th>Miss rate</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key_term_id}>
              <td>{r.term}</td><td>{r.answers}</td><td>{r.misses}</td><td>{Math.round(Number(r.miss_rate) * 100)}%</td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && <p>Not enough data yet.</p>}
    </>
  );
}

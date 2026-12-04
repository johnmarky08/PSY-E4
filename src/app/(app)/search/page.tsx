// TEST UI — search_content results grouped by module; snippets rendered as React elements.
import { Suspense } from "react";
import Link from "next/link";
import { requireUserPage } from "@/lib/auth/guards";
import { searchContent, splitSnippet } from "@/lib/data/modules";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function SearchPage(props: Props) {
  return (
    <main>
      <h1>Search</h1>
      <form action="/search">
        <input name="q" type="search" maxLength={200} aria-label="Search" />
        <button type="submit">Search</button>
      </form>
      <Suspense fallback={<p>Searching…</p>}>
        <Results {...props} />
      </Suspense>
    </main>
  );
}

async function Results({ searchParams }: Props) {
  const ctx = await requireUserPage();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  if (!q) return null;
  const groups = await searchContent(ctx, q);
  if (groups.length === 0) return <p>No results for “{q}”.</p>;
  return (
    <>
      {groups.map((g) => (
        <section key={g.slug}>
          <h2><Link href={`/study/${g.slug}`}>{g.title}</Link></h2>
          <ul>
            {g.hits.map((h) => (
              <li key={h.section_id}>
                <Link href={`/study/${g.slug}?s=${h.section_id}`}>{h.section_title ?? "Introduction"}</Link>
                <p>
                  {splitSnippet(h.snippet).map((part, i) => (part.marked ? <mark key={i}>{part.text}</mark> : <span key={i}>{part.text}</span>))}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

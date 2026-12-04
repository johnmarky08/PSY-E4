// TEST UI — reader: full page (?view=page) or one card per section (?view=cards&s=<index|sectionId>).
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUserPage } from "@/lib/auth/guards";
import { getReaderModule } from "@/lib/data/modules";
import { RichText } from "@/components/module/RichText";
import { ReadingTracker } from "@/components/module/ReadingTracker";
import { moduleImageUrl } from "@/lib/images/url";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function ReaderPage(props: Props) {
  return (
    <Suspense fallback={<p>Loading…</p>}>
      <Reader {...props} />
    </Suspense>
  );
}

async function Reader({ params, searchParams }: Props) {
  const ctx = await requireUserPage();
  const { slug } = await params;
  const sp = await searchParams;
  const mod = await getReaderModule(ctx, { slug: decodeURIComponent(slug).slice(0, 100) });
  if (!mod) notFound();

  const view = sp.view === "cards" ? "cards" : "page";
  const termSet = new Set(mod.termNormalized);
  const sectionIds = mod.sections.map((s) => s.id);
  const sParam = typeof sp.s === "string" ? sp.s : undefined;
  const byId = sParam ? sectionIds.indexOf(sParam) : -1;
  const byIndex = sParam && /^\d+$/.test(sParam) ? Number(sParam) : -1;
  const current = Math.min(Math.max(byId >= 0 ? byId : byIndex >= 0 ? byIndex : 0, 0), Math.max(0, sectionIds.length - 1));
  const cover = moduleImageUrl(mod.cover_path);

  return (
    <article>
      <header>
        {mod.status === "draft" && <p><strong>DRAFT</strong> (only admins can see this)</p>}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {cover && <img src={cover} alt="" loading="lazy" style={{ maxWidth: "100%" }} />}
        <h1>{mod.title}</h1>
        {mod.subtitle && <p>{mod.subtitle}</p>}
        <p>
          {mod.subject?.category?.name ?? "Uncategorized"} / {mod.subject?.name ?? "–"} · {mod.difficulty ?? "–"} · Years{" "}
          {mod.year_levels.join(", ") || "–"} · {mod.exam_periods.join(", ") || "–"}
        </p>
        <p>By {mod.authors.map((a) => a.name).join(", ") || "–"} · Tags: {mod.tags.map((t) => t.name).join(", ") || "–"}</p>
        <p>
          <Link href={`/study/${mod.slug}?view=page`}>Full page</Link> · <Link href={`/study/${mod.slug}?view=cards&s=0`}>Cards</Link> ·{" "}
          <Link href={`/practice?modules=${mod.id}`}>Practice this module</Link> ·{" "}
          <Link href={`/practice/flashcards?modules=${mod.id}`}>Flashcards</Link>
        </p>
      </header>

      {view === "page" ? (
        <>
          <nav aria-label="Table of contents">
            <ol>
              {mod.sections.map((s) => (
                <li key={s.id}><a href={`#section-${s.id}`}>{s.title ?? "Introduction"}</a></li>
              ))}
            </ol>
          </nav>
          {mod.sections.map((s) => (
            <section key={s.id}>
              <RichText doc={s.content} termSet={termSet} />
            </section>
          ))}
          <ReadingTracker moduleId={mod.id} sectionIds={sectionIds} />
        </>
      ) : (
        <>
          {mod.sections[current] && (
            <section>
              <RichText doc={mod.sections[current].content} termSet={termSet} />
            </section>
          )}
          <p>
            {current > 0 && <Link href={`/study/${mod.slug}?view=cards&s=${current - 1}`}>← Previous</Link>}{" "}
            Card {current + 1} / {mod.sections.length}{" "}
            {current < mod.sections.length - 1 && <Link href={`/study/${mod.slug}?view=cards&s=${current + 1}`}>Next →</Link>}
          </p>
          {sectionIds[current] && <ReadingTracker moduleId={mod.id} sectionIds={sectionIds} currentSectionId={sectionIds[current]} />}
        </>
      )}
      {mod.footer ? (
        <footer>
          <RichText doc={mod.footer} />
        </footer>
      ) : null}
    </article>
  );
}

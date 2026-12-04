// TEST UI — reader exactly as students see it, plus a sample quiz (not saved).
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth/guards";
import { getReaderModule } from "@/lib/data/modules";
import { previewAutoQuestions } from "@/actions/questions";
import { RichText } from "@/components/module/RichText";
import { ActionForm } from "@/components/dev/ActionForm";
import { uuid } from "@/lib/validation/common";

type Props = { params: Promise<{ id: string }> };

export default function PreviewPage(props: Props) {
  return (
    <main>
      <Suspense fallback={<p>Loading…</p>}>
        <Preview {...props} />
      </Suspense>
    </main>
  );
}

async function Preview({ params }: Props) {
  const ctx = await requireAdminPage();
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const mod = await getReaderModule(ctx, { id });
  if (!mod) notFound();
  const termSet = new Set(mod.termNormalized);
  return (
    <>
      <p><em>Preview ({mod.status})</em></p>
      <h1>{mod.title}</h1>
      {mod.subtitle && <p>{mod.subtitle}</p>}
      {mod.sections.map((s) => (
        <section key={s.id}>
          <RichText doc={s.content} termSet={termSet} />
        </section>
      ))}
      {mod.footer ? <footer><RichText doc={mod.footer} /></footer> : null}
      <h2>Sample quiz</h2>
      <ActionForm action={previewAutoQuestions} fixed={{ moduleId: id }} submitLabel="Generate sample" fields={[{ name: "count", type: "number", defaultValue: 5 }]} />
    </>
  );
}

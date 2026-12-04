// Editor page: ModuleEditor (edit lock, drafts, save) + status controls.
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth/guards";
import { getModuleForEditor } from "@/lib/data/admin";
import { getLabels } from "@/lib/data/modules";
import { setStatus } from "@/actions/modules";
import { ActionButton } from "@/components/dev/ActionForm";
import { ModuleEditor } from "@/components/editor/ModuleEditor";
import { uuid } from "@/lib/validation/common";
import type { DocNode } from "@/lib/content/schema";

type Props = { params: Promise<{ id: string }> };

export default function EditModulePage(props: Props) {
  return (
    <main>
      <Suspense fallback={<p>Loading…</p>}>
        <Editor {...props} />
      </Suspense>
    </main>
  );
}

async function Editor({ params }: Props) {
  const ctx = await requireAdminPage();
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const [data, labels] = await Promise.all([getModuleForEditor(ctx, id), getLabels(ctx)]);
  if (!data) notFound();
  const m = data.module;
  return (
    <>
      <h1>Edit: {m.title as string}</h1>
      <p>
        Status: {m.status as string}{" "}
        <ActionButton action={setStatus} arg={{ moduleId: id, status: m.status === "published" ? "draft" : "published" }} label={m.status === "published" ? "Unpublish" : "Publish"} />
        · <Link href={`/admin/modules/${id}/preview`}>Preview</Link> · <Link href={`/admin/modules/${id}/questions`}>Questions</Link> ·{" "}
        <Link href={`/admin/modules/${id}/flashcards`}>Flashcards</Link>
      </p>
      <details>
        <summary>Subject ids (for the metadata JSON)</summary>
        <ul>{labels.subjects.map((s) => <li key={s.id}>{s.name}: <code>{s.id}</code></li>)}</ul>
      </details>
      <ModuleEditor
        moduleId={id}
        initialDoc={data.doc as DocNode}
        initialMeta={data.meta}
        initialUpdatedAt={m.updated_at as string}
        terms={data.terms as never}
        sections={data.sections}
      />
    </>
  );
}

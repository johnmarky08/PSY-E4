// TEST UI — categories, subjects, tags: add, rename, merge, delete.
import { Suspense } from "react";
import { requireAdminPage } from "@/lib/auth/guards";
import { getLabels } from "@/lib/data/modules";
import { deleteLabel, mergeTags, upsertCategory, upsertSubject, upsertTag } from "@/actions/labels";
import { ActionButton, ActionForm } from "@/components/dev/ActionForm";

export default function LabelsPage() {
  return (
    <main>
      <h1>Labels</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <Labels />
      </Suspense>
    </main>
  );
}

async function Labels() {
  const ctx = await requireAdminPage();
  const { categories, subjects, tags } = await getLabels(ctx);
  const catOptions = categories.map((c) => ({ value: c.id, label: c.name }));
  return (
    <>
      <h2>Categories</h2>
      <ul>
        {categories.map((c) => (
          <li key={c.id}>
            {c.name} <code>{c.id}</code> <ActionButton action={deleteLabel} arg={{ kind: "category", id: c.id }} label="Delete" confirmText="Delete category?" />
          </li>
        ))}
      </ul>
      <ActionForm action={upsertCategory} submitLabel="Save category (leave id empty to add)" fields={[{ name: "id", label: "id (to rename)" }, { name: "name" }, { name: "position", type: "number", defaultValue: 0 }]} />

      <h2>Subjects</h2>
      <ul>
        {subjects.map((s) => (
          <li key={s.id}>
            {s.name} ({categories.find((c) => c.id === s.category_id)?.name}) <code>{s.id}</code>{" "}
            <ActionButton action={deleteLabel} arg={{ kind: "subject", id: s.id }} label="Delete" confirmText="Delete subject?" />
          </li>
        ))}
      </ul>
      <ActionForm
        action={upsertSubject}
        submitLabel="Save subject"
        fields={[{ name: "id", label: "id (to rename)" }, { name: "categoryId", type: "select", options: catOptions }, { name: "name" }, { name: "position", type: "number", defaultValue: 0 }]}
      />

      <h2>Tags</h2>
      <ul>
        {tags.map((t) => (
          <li key={t.id}>
            {t.name} <code>{t.id}</code> <ActionButton action={deleteLabel} arg={{ kind: "tag", id: t.id }} label="Delete" confirmText="Delete tag?" />
          </li>
        ))}
      </ul>
      <ActionForm action={upsertTag} submitLabel="Save tag" fields={[{ name: "id", label: "id (to rename)" }, { name: "name" }]} />
      <h3>Merge tags</h3>
      <ActionForm
        action={mergeTags}
        submitLabel="Merge"
        fields={[
          { name: "sourceIds", type: "multiselect", options: tags.map((t) => ({ value: t.id, label: t.name })) },
          { name: "targetId", type: "select", options: tags.map((t) => ({ value: t.id, label: t.name })) },
        ]}
      />
    </>
  );
}

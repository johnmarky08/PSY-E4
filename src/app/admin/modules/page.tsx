// TEST UI — modules table: status, subject, updated, who is editing; actions.
import { Suspense } from "react";
import Link from "next/link";
import { requireAdminPage } from "@/lib/auth/guards";
import { listAdminModules } from "@/lib/data/admin";
import { duplicateModule, setStatus, trashModule } from "@/actions/modules";
import { ActionButton } from "@/components/dev/ActionForm";

export default function AdminModulesPage() {
  return (
    <main>
      <h1>Modules</h1>
      <p><Link href="/admin/modules/new">+ New module</Link></p>
      <Suspense fallback={<p>Loading…</p>}>
        <Table />
      </Suspense>
    </main>
  );
}

async function Table() {
  const ctx = await requireAdminPage();
  const modules = await listAdminModules(ctx);
  return (
    <table>
      <thead>
        <tr><th>Title</th><th>Status</th><th>Subject</th><th>Updated</th><th>Editing</th><th>Actions</th></tr>
      </thead>
      <tbody>
        {modules.map((m) => (
          <tr key={m.id}>
            <td>{m.title}</td>
            <td>{m.status}</td>
            <td>{m.subject ?? "–"}</td>
            <td>{new Date(m.updated_at).toLocaleString()}</td>
            <td>{m.editingBy ?? ""}</td>
            <td>
              <Link href={`/admin/modules/${m.id}/edit`}>Edit</Link> · <Link href={`/admin/modules/${m.id}/preview`}>Preview</Link> ·{" "}
              <Link href={`/admin/modules/${m.id}/questions`}>Questions</Link> · <Link href={`/admin/modules/${m.id}/flashcards`}>Flashcards</Link> ·{" "}
              <Link href={`/admin/modules/${m.id}/report`}>Report</Link>{" "}
              <ActionButton
                action={setStatus}
                arg={{ moduleId: m.id, status: m.status === "published" ? "draft" : "published" }}
                label={m.status === "published" ? "Unpublish" : "Publish"}
              />
              <ActionButton action={duplicateModule} arg={m.id} label="Duplicate" />
              <ActionButton action={trashModule} arg={m.id} label="Trash" confirmText="Move this module to the trash?" />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

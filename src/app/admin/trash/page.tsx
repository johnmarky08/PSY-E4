// TEST UI — trashed modules and sections; expired items are purged when this page loads.
import { Suspense } from "react";
import { requireAdminPage } from "@/lib/auth/guards";
import { listTrash } from "@/lib/data/admin";
import { purgeExpiredModules } from "@/lib/server/modules";
import { purgeModule, purgeSection, restoreModule, restoreSection } from "@/actions/modules";
import { ActionButton } from "@/components/dev/ActionForm";

export default function TrashPage() {
  return (
    <main>
      <h1>Trash</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <Trash />
      </Suspense>
    </main>
  );
}

async function Trash() {
  const ctx = await requireAdminPage();
  const purged = await purgeExpiredModules(); // auto-purge on load (admin verified above)
  const { modules, sections } = await listTrash(ctx);
  return (
    <>
      {purged > 0 && <p>{purged} expired module(s) were permanently deleted.</p>}
      <h2>Modules</h2>
      <ul>
        {modules.map((m) => (
          <li key={m.id}>
            {m.title} — trashed {new Date(m.deleted_at as string).toLocaleString()}{" "}
            <ActionButton action={restoreModule} arg={m.id} label="Restore" />
            <ActionButton action={purgeModule} arg={m.id} label="Delete now" confirmText="Permanently delete this module and its images?" />
          </li>
        ))}
      </ul>
      <h2>Sections</h2>
      <ul>
        {sections.map((s) => {
          const mod = Array.isArray(s.module) ? s.module[0] : s.module;
          return (
            <li key={s.id}>
              {s.title ?? "Introduction"} (in {mod?.title}){" "}
              <ActionButton action={restoreSection} arg={s.id} label="Restore" />
              <ActionButton action={purgeSection} arg={s.id} label="Delete now" confirmText="Permanently delete this section?" />
            </li>
          );
        })}
      </ul>
    </>
  );
}

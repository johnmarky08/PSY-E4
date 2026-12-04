// TEST UI — blank module or Import from Word.
import { Suspense } from "react";
import { requireAdminPage } from "@/lib/auth/guards";
import { createModule } from "@/actions/modules";
import { ActionForm } from "@/components/dev/ActionForm";
import { DocxImport } from "@/components/editor/DocxImport";

export default function NewModulePage() {
  return (
    <main>
      <h1>New module</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <NewModule />
      </Suspense>
    </main>
  );
}

// Rendered only after the admin check, so the form never ends up in a static prerender.
async function NewModule() {
  await requireAdminPage();
  return (
    <>
      <h2>Blank module</h2>
      <ActionForm action={createModule} submitLabel="Create draft" fields={[{ name: "title" }]} />
      <DocxImport />
    </>
  );
}

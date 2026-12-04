// TEST UI — manual flashcards CRUD + reorder.
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth/guards";
import { listManualFlashcards } from "@/lib/data/admin";
import { createFlashcard, deleteFlashcard, reorderFlashcards, updateFlashcard } from "@/actions/flashcards";
import { ActionButton, ActionForm } from "@/components/dev/ActionForm";
import { uuid } from "@/lib/validation/common";

type Props = { params: Promise<{ id: string }> };

export default function AdminFlashcardsPage(props: Props) {
  return (
    <main>
      <h1>Manual flashcards</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <Cards {...props} />
      </Suspense>
    </main>
  );
}

async function Cards({ params }: Props) {
  const ctx = await requireAdminPage();
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const cards = await listManualFlashcards(ctx, id);
  return (
    <>
      <ol>
        {cards.map((c) => (
          <li key={c.id}>
            {c.front} → {c.back} <ActionButton action={deleteFlashcard} arg={c.id} label="Delete" confirmText="Delete this card?" />
          </li>
        ))}
      </ol>
      {cards.length > 1 && (
        <ActionButton action={reorderFlashcards} arg={{ moduleId: id, ids: [...cards].reverse().map((c) => c.id) }} label="Reverse order (reorder demo)" />
      )}
      <h2>New card</h2>
      <ActionForm action={createFlashcard} fixed={{ moduleId: id }} submitLabel="Create" fields={[{ name: "front", type: "textarea" }, { name: "back", type: "textarea" }]} />
      <h2>Edit card</h2>
      <ActionForm
        action={updateFlashcard}
        fixed={{ moduleId: id }}
        submitLabel="Update"
        fields={[
          { name: "id", label: "Card id", defaultValue: cards[0]?.id ?? "" },
          { name: "front", type: "textarea" },
          { name: "back", type: "textarea" },
        ]}
      />
    </>
  );
}

// TEST UI — manual questions CRUD, hide, preview of generated auto questions.
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth/guards";
import { listManualQuestions } from "@/lib/data/admin";
import { createQuestion, deleteQuestion, previewAutoQuestions, reorderQuestions, setQuestionHidden, updateQuestion } from "@/actions/questions";
import { ActionButton, ActionForm } from "@/components/dev/ActionForm";
import { uuid } from "@/lib/validation/common";

type Props = { params: Promise<{ id: string }> };

const EXAMPLE = {
  type: "multiple_choice",
  prompt: "Who first described classical conditioning?",
  choices: [
    { id: "a", text: "Ivan Pavlov" },
    { id: "b", text: "B. F. Skinner" },
    { id: "c", text: "John Watson" },
  ],
  correctChoiceId: "a",
  explanation: "Pavlov described it while studying digestion in dogs.",
};

export default function QuestionsPage(props: Props) {
  return (
    <main>
      <h1>Manual questions</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <Questions {...props} />
      </Suspense>
    </main>
  );
}

async function Questions({ params }: Props) {
  const ctx = await requireAdminPage();
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const questions = await listManualQuestions(ctx, id);
  return (
    <>
      <ol>
        {questions.map((q) => (
          <li key={q.id}>
            [{q.type}] {q.prompt} {q.is_hidden ? "(hidden)" : ""}{" "}
            <ActionButton action={setQuestionHidden} arg={{ id: q.id, hidden: !q.is_hidden }} label={q.is_hidden ? "Show" : "Hide"} />
            <ActionButton action={deleteQuestion} arg={q.id} label="Delete" confirmText="Delete this question?" />
          </li>
        ))}
      </ol>
      {questions.length > 1 && (
        <ActionButton action={reorderQuestions} arg={{ moduleId: id, ids: [...questions].reverse().map((q) => q.id) }} label="Reverse order (reorder demo)" />
      )}

      <h2>Create question (JSON)</h2>
      <p>
        Types: <code>multiple_choice</code> (choices + correctChoiceId), <code>identification</code> (answer, acceptedAnswers),{" "}
        <code>true_false</code> (isTrue). Optional: sectionId, promptImagePath, explanation.
      </p>
      <ActionForm action={createQuestion} passField="q" fixed={{}} submitLabel="Create" fields={[{ name: "q", type: "json", defaultValue: { ...EXAMPLE, moduleId: id } }]} />

      <h2>Update question (JSON, include id)</h2>
      <ActionForm action={updateQuestion} passField="q" submitLabel="Update" fields={[{ name: "q", type: "json", defaultValue: { id: questions[0]?.id ?? "<question id>", ...EXAMPLE, moduleId: id } }]} />

      <h2>Preview generated auto questions (not saved)</h2>
      <ActionForm action={previewAutoQuestions} fixed={{ moduleId: id }} submitLabel="Generate sample" fields={[{ name: "count", type: "number", defaultValue: 10 }]} />
    </>
  );
}

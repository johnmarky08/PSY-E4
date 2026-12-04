// TEST UI — challenge CRUD, activate/deactivate.
import { Suspense } from "react";
import { requireAdminPage } from "@/lib/auth/guards";
import { listAdminModules, listChallengesAdmin } from "@/lib/data/admin";
import { createChallenge, deleteChallenge, setChallengeActive, updateChallenge } from "@/actions/challenges";
import { ActionButton, ActionForm, type Field } from "@/components/dev/ActionForm";

export default function AdminChallengesPage() {
  return (
    <main>
      <h1>Challenges</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <Challenges />
      </Suspense>
    </main>
  );
}

const TYPES = [
  { value: "multiple_choice", label: "Multiple choice" },
  { value: "identification", label: "Identification" },
  { value: "true_false", label: "True / false" },
];

async function Challenges() {
  const ctx = await requireAdminPage();
  const [challenges, modules] = await Promise.all([listChallengesAdmin(ctx), listAdminModules(ctx)]);
  const fields: Field[] = [
    { name: "title" },
    { name: "description", type: "textarea" },
    { name: "moduleIds", label: "Modules", type: "multiselect", options: modules.map((m) => ({ value: m.id, label: `${m.title} (${m.status})` })) },
    { name: "questionTypes", label: "Question types", type: "multiselect", options: TYPES, defaultValue: TYPES.map((t) => t.value) },
    { name: "questionCount", label: "Question count (5–100)", type: "number", defaultValue: 10 },
    { name: "timeLimitSeconds", label: "Time limit seconds (60–3600)", type: "number", defaultValue: 300 },
    { name: "isActive", label: "Active", type: "checkbox", defaultValue: true },
    { name: "startsAt", label: "Starts at", type: "datetime" },
    { name: "endsAt", label: "Ends at (optional; answers are revealed after this)", type: "datetime" },
  ];
  return (
    <>
      <ul>
        {challenges.map((c) => (
          <li key={c.id}>
            <strong>{c.title}</strong> <code>{c.id}</code> · {c.is_active ? "active" : "inactive"} · {c.question_count} q / {c.time_limit_seconds}s ·{" "}
            {c.ends_at ? `ends ${new Date(c.ends_at).toLocaleString()}` : "no end date"}{" "}
            <ActionButton action={setChallengeActive} arg={{ id: c.id, active: !c.is_active }} label={c.is_active ? "Deactivate" : "Activate"} />
            <ActionButton action={deleteChallenge} arg={c.id} label="Delete" confirmText="Delete this challenge and all its attempts?" />
          </li>
        ))}
      </ul>
      <h2>New challenge</h2>
      <ActionForm action={createChallenge} submitLabel="Create" fields={fields} />
      <h2>Update challenge</h2>
      <ActionForm action={updateChallenge} submitLabel="Update" fields={[{ name: "id", label: "Challenge id" }, ...fields]} />
    </>
  );
}

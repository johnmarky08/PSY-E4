// TEST UI — allowed email domains, leaderboard real names, trash retention.
import { Suspense } from "react";
import { requireAdminPage } from "@/lib/auth/guards";
import { getSettings } from "@/lib/data/admin";
import { updateSetting } from "@/actions/settings";
import { ActionForm } from "@/components/dev/ActionForm";

export default function SettingsPage() {
  return (
    <main>
      <h1>Settings</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <Settings />
      </Suspense>
    </main>
  );
}

async function Settings() {
  const ctx = await requireAdminPage();
  const s = await getSettings(ctx);
  return (
    <>
      <h2>Allowed email domains</h2>
      <p>Empty = anyone can sign up.</p>
      <ActionForm
        action={updateSetting}
        fixed={{ key: "allowed_email_domains" }}
        submitLabel="Save domains"
        fields={[{ name: "value", type: "csv", label: "Domains", defaultValue: (s.allowed_email_domains ?? []).join(", ") }]}
      />
      <h2>Leaderboard names</h2>
      <ActionForm
        action={updateSetting}
        fixed={{ key: "leaderboard_show_real_names" }}
        submitLabel="Save"
        fields={[{ name: "value", type: "checkbox", label: "Show display names instead of usernames", defaultValue: Boolean(s.leaderboard_show_real_names) }]}
      />
      <h2>Trash retention</h2>
      <ActionForm
        action={updateSetting}
        fixed={{ key: "trash_retention_days" }}
        submitLabel="Save"
        fields={[{ name: "value", type: "number", label: "Days (1–365)", defaultValue: s.trash_retention_days ?? 30 }]}
      />
    </>
  );
}

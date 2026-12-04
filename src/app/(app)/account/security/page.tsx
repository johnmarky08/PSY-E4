// TEST UI — username, password, delete account.
import { Suspense } from "react";
import { requireUserPage } from "@/lib/auth/guards";
import { changePassword, changeUsername, deleteAccount } from "@/actions/account";
import { ActionForm } from "@/components/dev/ActionForm";

export default function SecurityPage() {
  return (
    <main>
      <h1>Security</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <Security />
      </Suspense>
    </main>
  );
}

async function Security() {
  const { profile } = await requireUserPage();
  return (
    <>
      <h2>Username</h2>
      <p>Can be changed once every 30 days.</p>
      <ActionForm action={changeUsername} passField="username" submitLabel="Change username" fields={[{ name: "username", defaultValue: profile.username }]} />

      <h2>Password</h2>
      <ActionForm
        action={changePassword}
        submitLabel="Change password"
        fields={[
          { name: "currentPassword", label: "Current password", type: "password" },
          { name: "newPassword", label: "New password", type: "password" },
        ]}
      />

      <h2>Delete account</h2>
      <p>Enter your password and type DELETE.</p>
      <ActionForm
        action={deleteAccount}
        submitLabel="Delete my account"
        fields={[
          { name: "password", type: "password" },
          { name: "confirm", label: 'Type "DELETE"' },
        ]}
      />
    </>
  );
}

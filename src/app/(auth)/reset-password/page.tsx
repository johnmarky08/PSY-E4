// TEST UI — reached from the email link via /auth/callback (recovery session).
import { updatePassword } from "@/actions/auth";
import { ActionForm } from "@/components/dev/ActionForm";

export default function ResetPasswordPage() {
  return (
    <main style={{ padding: 24 }}>
      <h1>Set a new password</h1>
      <ActionForm action={updatePassword} submitLabel="Update password" fields={[{ name: "password", type: "password" }]} />
    </main>
  );
}

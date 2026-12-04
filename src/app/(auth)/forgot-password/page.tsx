// TEST UI
import { requestPasswordReset } from "@/actions/auth";
import { ActionForm } from "@/components/dev/ActionForm";

export default function ForgotPasswordPage() {
  return (
    <main style={{ padding: 24 }}>
      <h1>Forgot password</h1>
      <p>If an account exists for this email, we&apos;ll send a reset link.</p>
      <ActionForm action={requestPasswordReset} submitLabel="Send reset link" fields={[{ name: "email", type: "email" }]} />
    </main>
  );
}

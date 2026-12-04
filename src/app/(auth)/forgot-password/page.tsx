import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

export const metadata: Metadata = {
  title: "Forgot Password",
};

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      activeTab="recovery"
      heading="Password Recovery"
      subheading="Request a one-time link to set a new password"
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}

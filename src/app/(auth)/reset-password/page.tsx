import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";

export const metadata: Metadata = {
  title: "Reset Password",
};

export default function ResetPasswordPage() {
  return (
    <AuthShell
      activeTab="recovery"
      heading="Set New Password"
      subheading="Complete your password recovery to sign back in"
    >
      <ResetPasswordForm />
    </AuthShell>
  );
}

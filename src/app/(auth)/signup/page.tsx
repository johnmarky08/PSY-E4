import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { loadAllowedSignupDomains } from "@/lib/data/dashboard";
import { IS_SUPABASE_CONFIGURED } from "@/lib/env";
import { safeNextPath } from "@/lib/security/redirect";

export const metadata: Metadata = {
  title: "Register",
};

async function SignupContent({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const [params, allowedDomains] = await Promise.all([
    searchParams,
    loadAllowedSignupDomains(),
  ]);
  const nextPath = params.next ? safeNextPath(params.next) : undefined;

  return (
    <AuthShell
      activeTab="signup"
      heading="Create Your Account"
      subheading="Join PsychQuest to track module reading, flashcards, and challenge scores"
      nextPath={nextPath}
    >
      <RegisterForm
        nextPath={nextPath}
        allowedDomains={allowedDomains}
        isSupabaseConfigured={IS_SUPABASE_CONFIGURED}
      />
    </AuthShell>
  );
}

export default function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <AuthShell
          activeTab="signup"
          heading="Create Your Account"
          subheading="Join PsychQuest to track module reading, flashcards, and challenge scores"
        >
          <div className="h-96 animate-pulse rounded-2xl bg-[#EEF3E9]" />
        </AuthShell>
      }
    >
      <SignupContent searchParams={searchParams} />
    </Suspense>
  );
}

import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { CompactStatusSkeleton } from "@/components/ui/AnimatedSkeleton";
import { RouteSkeletonGate } from "@/components/ui/NavigationFeedback";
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
      subheading="Join PSY E4 to track module reading, flashcards, and challenge scores"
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
        <RouteSkeletonGate>
          <AuthShell
            activeTab="signup"
            heading="Create Your Account"
            subheading="Join PSY E4 to track module reading, flashcards, and challenge scores"
          >
            <CompactStatusSkeleton label="Preparing Registration" compact />
          </AuthShell>
        </RouteSkeletonGate>
      }
    >
      <SignupContent searchParams={searchParams} />
    </Suspense>
  );
}

import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";
import { CompactStatusSkeleton } from "@/components/ui/AnimatedSkeleton";
import { RouteSkeletonGate } from "@/components/ui/NavigationFeedback";
import { IS_SUPABASE_CONFIGURED } from "@/lib/env";
import { safeNextPath } from "@/lib/security/redirect";

export const metadata: Metadata = {
  title: "Sign In",
};

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string; notice?: string }>;
}) {
  const params = await searchParams;
  const nextPath = params.next ? safeNextPath(params.next) : undefined;
  const urlError = typeof params.error === "string" ? params.error : null;
  // The session watcher already showed the "signed in elsewhere" modal before coming here.
  const noticeShown = params.notice === "shown";

  return (
    <AuthShell
      activeTab="login"
      heading="Sign In to PSY E4"
      subheading="Access your psychology modules, flashcards, and weekly challenges"
      nextPath={nextPath}
    >
      <LoginForm
        nextPath={nextPath}
        urlError={urlError}
        noticeShown={noticeShown}
        isSupabaseConfigured={IS_SUPABASE_CONFIGURED}
      />
    </AuthShell>
  );
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string; notice?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <RouteSkeletonGate>
          <AuthShell
            activeTab="login"
            heading="Sign In to PSY E4"
            subheading="Access your psychology modules, flashcards, and weekly challenges"
          >
            <CompactStatusSkeleton label="Preparing Sign In" compact />
          </AuthShell>
        </RouteSkeletonGate>
      }
    >
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}

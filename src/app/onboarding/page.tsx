import { Suspense } from "react";
import type { Metadata } from "next";
import { AccountClient } from "@/components/account/AccountClient";
import { AppNav } from "@/components/layout/AppNav";
import { Footer } from "@/components/layout/Footer";
import { PageShell } from "@/components/layout/PageShell";
import { AccountAnimatedSkeleton } from "@/components/ui/AnimatedSkeleton";
import { PostLoginLogoGate } from "@/components/ui/PsychQuestLogo";
import { loadAccountPageData } from "@/lib/data/practice";

export const metadata: Metadata = {
  title: "Student Setup",
};

async function OnboardingBody() {
  const data = await loadAccountPageData("/onboarding");
  return (
    <div className="flex min-h-dvh min-w-0 w-full max-w-full flex-col overflow-x-clip">
      <PostLoginLogoGate />
      <AppNav
        profile={data.profile}
        dueFlashcardsCount={0}
        isPreviewMode={data.isPreviewMode}
      />
      <PageShell className="flex-1">
        <AccountClient data={data} activeView="overview" />
      </PageShell>
      <Footer hasMobileBottomNav />
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={<AccountAnimatedSkeleton />}>
      <OnboardingBody />
    </Suspense>
  );
}

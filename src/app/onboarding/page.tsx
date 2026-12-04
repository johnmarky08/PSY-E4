import { Suspense } from "react";
import { AppNav } from "@/components/layout/AppNav";
import { Footer } from "@/components/layout/Footer";
import { InDevelopment } from "@/components/layout/InDevelopment";
import { PageShell } from "@/components/layout/PageShell";
import { requireViewer } from "@/lib/data/dashboard";

async function OnboardingBody() {
  const viewer = await requireViewer("/onboarding");
  return (
    <div className="flex min-h-dvh min-w-0 w-full max-w-full flex-col overflow-x-clip">
      <AppNav
        profile={viewer.profile}
        dueFlashcardsCount={viewer.dueFlashcardsCount}
        isPreviewMode={viewer.isPreviewMode}
      />
      <PageShell className="flex-1">
        <InDevelopment
          sectionLabel="Student Setup"
          pageTitle="Student Onboarding"
          routeBadge="/onboarding"
          subRoutes={[
            { label: "Onboarding", href: "/onboarding", active: true },
            { label: "Account Profile", href: "/account" },
            { label: "Dashboard", href: "/" },
          ]}
        />
      </PageShell>
      <Footer hasMobileBottomNav />
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[#F3F6F0]" />}>
      <OnboardingBody />
    </Suspense>
  );
}

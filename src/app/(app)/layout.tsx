import { Suspense } from "react";
import { AppNav } from "@/components/layout/AppNav";
import { Footer } from "@/components/layout/Footer";
import { PageShell } from "@/components/layout/PageShell";
import { CompactStatusSkeleton } from "@/components/ui/AnimatedSkeleton";
import { TutorialOnboardingGate } from "@/components/tutorial/TutorialExperience";
import { SessionWatcher } from "@/components/auth/SessionWatcher";
import { loadAppViewer } from "@/lib/data/dashboard";
import { GuestModeProvider } from "@/components/guest/GuestMode";
import { GuestProgressImporter } from "@/components/guest/GuestProgressImporter";

async function AuthedAppChrome({ children }: { children: React.ReactNode }) {
  // Signing in is optional: guests get the same pages, with progress on their device.
  const viewer = await loadAppViewer();
  const profile = viewer.profile;

  return (
    <GuestModeProvider isGuest={viewer.isGuest}>
      <div className="flex min-h-dvh min-w-0 w-full max-w-full flex-col overflow-x-clip">
        <AppNav
          profile={profile}
          dueFlashcardsCount={viewer.dueFlashcardsCount}
          isPreviewMode={viewer.isPreviewMode}
          guestNav={viewer.isGuest}
        />
        {profile && (
          <TutorialOnboardingGate
            shouldPrompt={!viewer.isPreviewMode && !profile.tutorial_prompt_completed}
            userId={profile.id}
            role={profile.role}
          />
        )}
        {profile && !viewer.isPreviewMode && (
          <>
            <SessionWatcher />
            <GuestProgressImporter />
          </>
        )}
        <PageShell className="flex-1">{children}</PageShell>
        <Footer hasMobileBottomNav />
      </div>
    </GuestModeProvider>
  );
}

function AppChromeSkeleton() {
  return (
    <div className="flex min-h-dvh min-w-0 w-full max-w-full flex-col overflow-x-clip bg-[#F3F6F0]">
      <div className="h-14 border-b border-white/10 bg-[#0F2E12] md:h-16" />
      <CompactStatusSkeleton
        fullScreen
        label="Loading Your Workspace"
        sublabel="Preparing your page…"
      />
    </div>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<AppChromeSkeleton />}>
      <AuthedAppChrome>{children}</AuthedAppChrome>
    </Suspense>
  );
}

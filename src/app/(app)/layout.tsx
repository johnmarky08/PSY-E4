import { Suspense } from "react";
import { AppNav } from "@/components/layout/AppNav";
import { Footer } from "@/components/layout/Footer";
import { PageShell } from "@/components/layout/PageShell";
import { DashboardPageSkeleton } from "@/components/ui/AnimatedSkeleton";
import { requireViewer } from "@/lib/data/dashboard";

async function AuthedAppChrome({ children }: { children: React.ReactNode }) {
  const viewer = await requireViewer();
  return (
    <div className="flex min-h-dvh min-w-0 w-full max-w-full flex-col overflow-x-clip">
      <AppNav
        profile={viewer.profile}
        dueFlashcardsCount={viewer.dueFlashcardsCount}
        isPreviewMode={viewer.isPreviewMode}
      />
      <PageShell className="flex-1">{children}</PageShell>
      <Footer hasMobileBottomNav />
    </div>
  );
}

function AppChromeSkeleton() {
  return (
    <div className="flex min-h-dvh min-w-0 w-full max-w-full flex-col overflow-x-clip bg-[#F3F6F0]">
      <div className="h-14 border-b border-white/10 bg-[#0F2E12] md:h-16" />
      <DashboardPageSkeleton />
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

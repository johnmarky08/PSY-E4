import { Suspense } from "react";
import { AppNav } from "@/components/layout/AppNav";
import { Footer } from "@/components/layout/Footer";
import { PageShell } from "@/components/layout/PageShell";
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
      <div className="h-14 border-b border-[#245A1F] bg-[#0F2E12] md:h-16" />
      <div className="h-32 bg-[#0F2E12]" />
      <div className="-mt-5 flex-1 rounded-t-[26px] bg-[#FCFDFB] p-4 sm:mx-auto sm:-mt-10 sm:w-full sm:max-w-7xl sm:rounded-3xl sm:p-8">
        <div className="h-40 animate-pulse rounded-2xl bg-[#ddead1]/70" />
      </div>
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

import { Suspense } from "react";
import Link from "next/link";
import { AdminSidebar } from "@/components/layout/AdminSidebar";
import { AppNav } from "@/components/layout/AppNav";
import { Footer } from "@/components/layout/Footer";
import { PageShell } from "@/components/layout/PageShell";
import { requireAdminViewer } from "@/lib/data/dashboard";

async function AdminChrome({ children }: { children: React.ReactNode }) {
  const viewer = await requireAdminViewer();
  return (
    <div className="flex min-h-dvh min-w-0 w-full max-w-full flex-col overflow-x-clip">
      <AppNav
        profile={viewer.profile}
        dueFlashcardsCount={viewer.dueFlashcardsCount}
        isPreviewMode={viewer.isPreviewMode}
      />
      <PageShell className="flex-1">
        {/* Mobile-first compact Dark Moss Admin Banner with Pattern 6 — Parallax */}
        <section className="relative overflow-hidden bg-gradient-to-br from-[#0F2E12] via-[#1B461B] to-[#4b6043] px-4 pb-10 pt-4 text-white sm:px-6 sm:pb-18 sm:pt-8 lg:px-8">
          <div
            aria-hidden="true"
            data-sr-parallax="0.26"
            className="pointer-events-none absolute -inset-y-8 inset-x-0 opacity-20"
            style={{
              backgroundImage:
                "radial-gradient(circle at 80% 30%, #A9C78B 0%, transparent 45%)",
            }}
          />
          <div className="relative mx-auto flex max-w-7xl items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-[#A9C78B] sm:text-xs">
                <Link href="/" className="hover:underline">
                  Student Portal
                </Link>
                <span aria-hidden="true">›</span>
                <span className="text-[#DCEBCA]">Admin Console</span>
              </div>
              <p className="mt-1.5 font-serif text-xl font-bold text-white sm:mt-2 sm:text-3xl">
                PsychQuest Administration
              </p>
              <p className="mt-0.5 text-xs text-[#CFE1B9] sm:text-sm">
                Curriculum authoring, assessment management, and student controls
              </p>
            </div>
          </div>
        </section>

        {/* Mobile-first edge-to-edge sheet -> desktop 12-col console */}
        <div className="relative z-10 -mt-5 w-full max-w-full rounded-t-[26px] border-t border-[#ddead1] bg-[#FCFDFB] px-4 pb-10 pt-4 shadow-sheet sm:mx-auto sm:-mt-10 sm:max-w-7xl sm:rounded-none sm:border-0 sm:bg-transparent sm:px-6 sm:pt-0 sm:shadow-none lg:px-8">
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:gap-6">
            <div className="min-w-0 lg:sticky lg:top-22 lg:col-span-4 xl:col-span-3">
              <AdminSidebar />
            </div>
            <div className="min-w-0 lg:col-span-8 xl:col-span-9">{children}</div>
          </div>
        </div>
      </PageShell>
      <Footer />
    </div>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[#F3F6F0]" />}>
      <AdminChrome>{children}</AdminChrome>
    </Suspense>
  );
}

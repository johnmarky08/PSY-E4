import Link from "next/link";
import { ArrowLeft, ChevronRight, Compass } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { IS_SUPABASE_CONFIGURED } from "@/lib/env";
import { SignOutButton } from "./SignOutButton";

export type SubRouteLink = {
  label: string;
  href: string;
  active?: boolean;
};

export function InDevelopment({
  sectionLabel = "PSY E4 Portal",
  pageTitle,
  routeBadge,
  subRoutes = [],
  compact = false,
}: {
  sectionLabel?: string;
  pageTitle: string;
  routeBadge?: string;
  subRoutes?: SubRouteLink[];
  compact?: boolean;
}) {
  const showAccountSignOut = sectionLabel === "Student Account";

  if (compact) {
    return (
      <div
        data-sr="up" suppressHydrationWarning
        className="min-w-0 w-full max-w-full rounded-2xl border border-[#ddead1] bg-white p-5 shadow-card sm:rounded-3xl sm:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EEF3E9] pb-3.5">
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#606F49]">
            <span>{sectionLabel}</span>
            <ChevronRight className="h-3.5 w-3.5 text-[#849669]" strokeWidth={2} aria-hidden="true" />
            <span className="font-semibold text-[#0F2E12]">{pageTitle}</span>
          </div>
          {routeBadge && <Badge tone="sage">{routeBadge}</Badge>}
        </div>

        {subRoutes.length > 0 && (
          <nav
            aria-label={`${sectionLabel} sub-navigation`}
            className="pq-scroll-x mt-4 flex w-full max-w-full min-w-0 items-center gap-2"
          >
            {subRoutes.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`cursor-pointer inline-flex min-h-9 shrink-0 items-center rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  item.active
                    ? "bg-[#0F2E12] text-white"
                    : "border border-[#ddead1] bg-[#F4F7F1] text-[#245A1F] active:bg-[#ddead1] hover:bg-[#ddead1]"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        )}

        <div className="mx-auto max-w-md py-8 text-center sm:py-12">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#c7ddb5] bg-[#EEF3E9] text-[#245A1F]">
            <Compass className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
          </div>

          <h1 className="text-xl font-bold text-[#0F2E12] sm:text-2xl">
            In Development
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#606F49]">
            Only Dashboard is available for now
          </p>

          <div className="mt-6 flex flex-col items-center justify-center gap-2.5 sm:flex-row">
            <Link
              href="/"
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#245A1F] px-5 py-2.5 text-sm font-semibold text-white transition-all duration-200 active:scale-[0.98] hover:bg-[#3F7A2E] sm:w-auto cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              <span>Back to Dashboard</span>
            </Link>
            {showAccountSignOut && (
              <SignOutButton
                isPreviewMode={!IS_SUPABASE_CONFIGURED}
                variant="card"
              />
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-full overflow-x-clip sm:pb-12">
      {/* Mobile-first compact Dark Moss header with Pattern 6 - Parallax backdrop */}
      <section data-pq-page-header="" className="relative overflow-hidden bg-[#0F2E12] px-4 pb-10 pt-5 text-white sm:px-6 sm:pb-20 sm:pt-9 lg:px-8">
        <div
          aria-hidden="true"
          data-sr-parallax="0.26" suppressHydrationWarning
          className="pq-page-header-glow pointer-events-none absolute -inset-y-8 inset-x-0"
          style={{
            backgroundImage:
              "radial-gradient(circle at 82% 28%, rgba(169,199,139,0.16) 0%, transparent 45%), linear-gradient(135deg, #0F2E12 0%, #163B19 58%, #245A1F 100%)",
          }}
        />
        <div className="relative mx-auto max-w-5xl">
          <div className="flex flex-wrap items-center gap-1 text-[11px] font-medium text-[#CFE1B9] sm:text-xs">
            <Link href="/" className="hover:underline cursor-pointer">
              Dashboard
            </Link>
            <ChevronRight className="h-3.5 w-3.5 opacity-75" strokeWidth={2} aria-hidden="true" />
            <span>{sectionLabel}</span>
            <ChevronRight className="h-3.5 w-3.5 opacity-75" strokeWidth={2} aria-hidden="true" />
            <span className="text-[#DCEBCA]">{pageTitle}</span>
          </div>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="pq-heading text-xl font-bold text-white sm:text-2xl">
                {pageTitle}
              </p>
              <p className="mt-1 text-xs text-[#CFE1B9]/85 sm:text-sm">
                PSY E4 Academic Study Environment
              </p>
            </div>
            {routeBadge && (
              <span className="rounded-full border border-white/12 bg-[#163B19] px-3 py-1 text-[11px] font-semibold text-[#DCEBCA]">
                {routeBadge}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Mobile-first full-bleed rounded-t sheet -> sm+ centered elevated card */}
      <div className="relative z-10 -mt-5 w-full max-w-full sm:mx-auto sm:-mt-11 sm:max-w-5xl sm:px-6 lg:px-8">
        <div
          data-sr="up" suppressHydrationWarning
          className="min-w-0 w-full max-w-full rounded-t-[26px] border-t border-[#ddead1] bg-white px-4 pb-8 pt-5 shadow-sheet sm:rounded-3xl sm:border sm:p-8 sm:shadow-card"
        >
          {subRoutes.length > 0 && (
            <nav
              aria-label={`${sectionLabel} routes`}
              className="pq-scroll-x mb-6 flex w-full max-w-full min-w-0 items-center gap-2 border-b border-[#EEF3E9]"
            >
              {subRoutes.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`cursor-pointer inline-flex min-h-9 shrink-0 items-center rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    item.active
                      ? "bg-[#0F2E12] text-white"
                      : "border border-[#ddead1] bg-[#F4F7F1] text-[#245A1F] active:bg-[#ddead1] hover:bg-[#ddead1]"
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          )}

          <div className="mx-auto max-w-md py-8 text-center sm:py-12">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#c7ddb5] bg-[#EEF3E9] text-[#245A1F]">
              <Compass className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
            </div>

            <h1 className="text-xl font-bold text-[#0F2E12] sm:text-2xl">
              In Development
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#606F49]">
              Only Dashboard is available for now
            </p>

            <div className="mt-6 flex flex-col items-center justify-center gap-2.5 sm:flex-row">
              <Link
                href="/"
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#245A1F] px-5 py-2.5 text-sm font-semibold text-white transition-all duration-200 active:scale-[0.98] hover:bg-[#3F7A2E] sm:w-auto cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                <span>Back to Dashboard</span>
              </Link>
              {showAccountSignOut && (
                <SignOutButton
                  isPreviewMode={!IS_SUPABASE_CONFIGURED}
                  variant="card"
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

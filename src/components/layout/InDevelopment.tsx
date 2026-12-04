import Link from "next/link";
import { Badge } from "@/components/ui/Badge";

export type SubRouteLink = {
  label: string;
  href: string;
  active?: boolean;
};

export function InDevelopment({
  sectionLabel = "PsychQuest Portal",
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
  if (compact) {
    return (
      <div
        data-sr="up"
        className="min-w-0 w-full max-w-full rounded-2xl border border-[#ddead1] bg-white p-4 shadow-card sm:rounded-3xl sm:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EEF3E9] pb-3.5">
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#606F49]">
            <span>{sectionLabel}</span>
            <span aria-hidden="true">›</span>
            <span className="text-[#0F2E12]">{pageTitle}</span>
          </div>
          {routeBadge && <Badge tone="sage">{routeBadge}</Badge>}
        </div>

        {subRoutes.length > 0 && (
          <nav
            aria-label={`${sectionLabel} sub-navigation`}
            className="pq-scroll-x pq-snap-x mt-3.5 flex w-full max-w-full min-w-0 items-center gap-2 pb-2"
          >
            {subRoutes.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`pq-snap-item inline-flex min-h-9 shrink-0 items-center rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  item.active
                    ? "bg-[#0F2E12] text-white"
                    : "border border-[#c7ddb5] bg-[#F4F7F1] text-[#245A1F] active:bg-[#ddead1] hover:bg-[#ddead1]"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        )}

        <div className="mx-auto max-w-md py-8 text-center sm:py-12">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#b3cf99] bg-[#ddead1] text-[#245A1F] sm:h-14 sm:w-14">
            <svg
              className="h-6 w-6 sm:h-7 sm:w-7"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M11.42 15.17L17.25 21A2.652 2.652 0 0021 17.25l-5.877-5.877M11.42 15.17l2.496-3.03c.317-.384.74-.626 1.208-.766M11.42 15.17l-4.655 5.653a2.548 2.548 0 11-3.586-3.586l6.837-5.63m5.108-.233c.55-.164 1.163-.188 1.743-.14a4.5 4.5 0 004.486-6.336l-3.276 3.277a3.004 3.004 0 01-2.25-2.25l3.276-3.276a4.5 4.5 0 00-6.336 4.486c.091 1.076-.071 2.264-.904 2.95l-.102.085"
              />
            </svg>
          </div>

          <h1 className="font-serif text-2xl font-bold tracking-tight text-[#0F2E12] sm:text-4xl">
            In Development
          </h1>
          <div className="mx-auto my-3 h-1 w-12 rounded-full bg-[#3F7A2E]" />
          <p className="text-sm text-[#4b6043] sm:text-base">
            Only Dashboard is available for now
          </p>

          <div className="mt-6">
            <Link
              href="/"
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#245A1F] px-6 py-2.5 text-sm font-semibold text-white transition-colors active:scale-[0.98] hover:bg-[#3F7A2E] sm:w-auto"
            >
              <span>← Back to Dashboard</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-full overflow-x-clip sm:pb-12">
      {/* Mobile-first compact Dark Moss header with Pattern 6 — Parallax backdrop */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0F2E12] via-[#18441B] to-[#4b6043] px-4 pb-10 pt-4 text-white sm:px-6 sm:pb-20 sm:pt-9 lg:px-8">
        <div
          aria-hidden="true"
          data-sr-parallax="0.26"
          className="pointer-events-none absolute -inset-y-8 inset-x-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(circle at 82% 28%, #A9C78B 0%, transparent 45%), linear-gradient(125deg, rgba(169,199,139,0.16) 0%, transparent 48%)",
          }}
        />
        <div className="relative mx-auto max-w-5xl">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-[#A9C78B] sm:text-xs">
            <Link href="/" className="hover:underline">
              Dashboard
            </Link>
            <span aria-hidden="true">›</span>
            <span>{sectionLabel}</span>
            <span aria-hidden="true">›</span>
            <span className="text-[#DCEBCA]">{pageTitle}</span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-end justify-between gap-2 sm:mt-2.5">
            <div className="min-w-0">
              <p className="font-serif text-xl font-bold tracking-tight text-white sm:text-3xl">
                {pageTitle}
              </p>
              <p className="mt-0.5 text-xs text-[#CFE1B9] sm:text-sm">
                PsychQuest Academic Study Environment
              </p>
            </div>
            {routeBadge && (
              <span className="rounded-full border border-[#87ab69]/50 bg-[#0F2E12]/60 px-2.5 py-0.5 text-[10px] font-semibold text-[#DCEBCA] sm:px-3 sm:py-1 sm:text-[11px]">
                {routeBadge}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Mobile-first full-bleed rounded-t sheet -> sm+ centered elevated card */}
      <div className="relative z-10 -mt-5 w-full max-w-full sm:mx-auto sm:-mt-11 sm:max-w-5xl sm:px-6 lg:px-8">
        <div
          data-sr="up"
          className="min-w-0 w-full max-w-full rounded-t-[26px] border-t border-[#ddead1] bg-[#FCFDFB] px-4 pb-8 pt-5 shadow-sheet sm:rounded-3xl sm:border sm:p-10 sm:shadow-card"
        >
          {subRoutes.length > 0 && (
            <nav
              aria-label={`${sectionLabel} routes`}
              className="pq-scroll-x pq-snap-x mb-5 flex w-full max-w-full min-w-0 items-center gap-2 border-b border-[#EEF3E9] pb-3"
            >
              {subRoutes.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`pq-snap-item inline-flex min-h-9 shrink-0 items-center rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    item.active
                      ? "bg-[#0F2E12] text-white"
                      : "border border-[#c7ddb5] bg-[#F4F7F1] text-[#245A1F] active:bg-[#ddead1] hover:bg-[#ddead1]"
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          )}

          <div className="mx-auto max-w-md py-6 text-center sm:py-10">
            <div className="mx-auto mb-4 flex h-13 w-13 items-center justify-center rounded-2xl border border-[#b3cf99] bg-[#ddead1] text-[#245A1F] sm:h-14 sm:w-14">
              <svg
                className="h-6 w-6 sm:h-7 sm:w-7"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M11.42 15.17L17.25 21A2.652 2.652 0 0021 17.25l-5.877-5.877M11.42 15.17l2.496-3.03c.317-.384.74-.626 1.208-.766M11.42 15.17l-4.655 5.653a2.548 2.548 0 11-3.586-3.586l6.837-5.63m5.108-.233c.55-.164 1.163-.188 1.743-.14a4.5 4.5 0 004.486-6.336l-3.276 3.277a3.004 3.004 0 01-2.25-2.25l3.276-3.276a4.5 4.5 0 00-6.336 4.486c.091 1.076-.071 2.264-.904 2.95l-.102.085"
                />
              </svg>
            </div>

            <h1 className="font-serif text-2xl font-bold tracking-tight text-[#0F2E12] sm:text-4xl">
              In Development
            </h1>
            <div className="mx-auto my-3 h-1 w-12 rounded-full bg-[#3F7A2E]" />
            <p className="text-sm text-[#4b6043] sm:text-base">
              Only Dashboard is available for now
            </p>

            <div className="mt-6">
              <Link
                href="/"
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#245A1F] px-6 py-2.5 text-sm font-semibold text-white transition-colors active:scale-[0.98] hover:bg-[#3F7A2E] sm:w-auto"
              >
                <span>← Back to Dashboard</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

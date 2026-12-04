import { Suspense } from "react";
import { InDevelopment, type SubRouteLink } from "@/components/layout/InDevelopment";
import { requireAdminViewer } from "@/lib/data/dashboard";

async function GuardedAdminPageContent({
  sectionLabel = "Administration",
  pageTitle,
  routeBadge,
  subRoutes,
}: {
  sectionLabel?: string;
  pageTitle: string;
  routeBadge?: string;
  subRoutes?: SubRouteLink[];
}) {
  // Enforce admin check at page level too (layouts & pages render in parallel — docs/BACKEND.md #6)
  await requireAdminViewer();
  return (
    <InDevelopment
      compact
      sectionLabel={sectionLabel}
      pageTitle={pageTitle}
      routeBadge={routeBadge}
      subRoutes={subRoutes}
    />
  );
}

export function AdminInDevelopment(props: {
  sectionLabel?: string;
  pageTitle: string;
  routeBadge?: string;
  subRoutes?: SubRouteLink[];
}) {
  return (
    <Suspense fallback={<div className="h-64 rounded-3xl bg-transparent" />}>
      <GuardedAdminPageContent {...props} />
    </Suspense>
  );
}

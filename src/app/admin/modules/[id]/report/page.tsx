import { Suspense } from "react";
import { InDevelopment } from "@/components/layout/InDevelopment";
import { requireAdminViewer } from "@/lib/data/dashboard";
import { AdminModuleSubRoutes } from "@/lib/nav-data";

async function AdminModuleReportContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [, { id }] = await Promise.all([requireAdminViewer(), params]);
  return (
    <InDevelopment
      compact
      sectionLabel="Module Workspace"
      pageTitle="Most-Missed Terms Report"
      routeBadge={`/admin/modules/${id}/report`}
      subRoutes={AdminModuleSubRoutes(id).map((r) => ({
        label: r.name,
        href: r.link,
        active: r.name === "Missed Report",
      }))}
    />
  );
}

export default function AdminModuleReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="h-64" />}>
      <AdminModuleReportContent params={params} />
    </Suspense>
  );
}

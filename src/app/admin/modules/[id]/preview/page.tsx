import { Suspense } from "react";
import { InDevelopment } from "@/components/layout/InDevelopment";
import { requireAdminViewer } from "@/lib/data/dashboard";
import { AdminModuleSubRoutes } from "@/lib/nav-data";

async function AdminModulePreviewContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [, { id }] = await Promise.all([requireAdminViewer(), params]);
  return (
    <InDevelopment
      compact
      sectionLabel="Module Workspace"
      pageTitle="Module Preview"
      routeBadge={`/admin/modules/${id}/preview`}
      subRoutes={AdminModuleSubRoutes(id).map((r) => ({
        label: r.name,
        href: r.link,
        active: r.name === "Preview",
      }))}
    />
  );
}

export default function AdminModulePreviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="h-64" />}>
      <AdminModulePreviewContent params={params} />
    </Suspense>
  );
}

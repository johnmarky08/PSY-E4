import { Suspense } from "react";
import { InDevelopment } from "@/components/layout/InDevelopment";
import { requireAdminViewer } from "@/lib/data/dashboard";
import { AdminModuleSubRoutes } from "@/lib/nav-data";

async function AdminModuleEditContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [, { id }] = await Promise.all([requireAdminViewer(), params]);
  return (
    <InDevelopment
      compact
      sectionLabel="Module Workspace"
      pageTitle="Module Editor"
      routeBadge={`/admin/modules/${id}/edit`}
      subRoutes={AdminModuleSubRoutes(id).map((r) => ({
        label: r.name,
        href: r.link,
        active: r.name === "Editor",
      }))}
    />
  );
}

export default function AdminModuleEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="h-64" />}>
      <AdminModuleEditContent params={params} />
    </Suspense>
  );
}

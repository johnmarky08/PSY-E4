import { Suspense } from "react";
import { InDevelopment } from "@/components/layout/InDevelopment";
import { requireAdminViewer } from "@/lib/data/dashboard";
import { AdminModuleSubRoutes } from "@/lib/nav-data";

async function AdminModuleQuestionsContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [, { id }] = await Promise.all([requireAdminViewer(), params]);
  return (
    <InDevelopment
      compact
      sectionLabel="Module Workspace"
      pageTitle="Manual Questions"
      routeBadge={`/admin/modules/${id}/questions`}
      subRoutes={AdminModuleSubRoutes(id).map((r) => ({
        label: r.name,
        href: r.link,
        active: r.name === "Questions",
      }))}
    />
  );
}

export default function AdminModuleQuestionsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="h-64" />}>
      <AdminModuleQuestionsContent params={params} />
    </Suspense>
  );
}

import { Suspense } from "react";
import { InDevelopment } from "@/components/layout/InDevelopment";
import { requireAdminViewer } from "@/lib/data/dashboard";
import { AdminModuleSubRoutes } from "@/lib/nav-data";

async function AdminModuleFlashcardsContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [, { id }] = await Promise.all([requireAdminViewer(), params]);
  return (
    <InDevelopment
      compact
      sectionLabel="Module Workspace"
      pageTitle="Manual Flashcards"
      routeBadge={`/admin/modules/${id}/flashcards`}
      subRoutes={AdminModuleSubRoutes(id).map((r) => ({
        label: r.name,
        href: r.link,
        active: r.name === "Flashcards",
      }))}
    />
  );
}

export default function AdminModuleFlashcardsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="h-64" />}>
      <AdminModuleFlashcardsContent params={params} />
    </Suspense>
  );
}

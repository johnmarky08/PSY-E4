import { Suspense } from "react";
import type { Metadata } from "next";
import { ModuleReaderClient } from "@/components/study/ModuleReaderClient";
import { AdminWorkspaceSkeleton } from "@/components/ui/AnimatedSkeleton";
import { loadAdminModulePreviewData } from "@/lib/data/admin-loader";

export const metadata: Metadata = {
  title: "Module Student Preview",
};

async function AdminPreviewContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const viewParam = typeof sp.view === "string" ? sp.view : undefined;
  const data = await loadAdminModulePreviewData(id);

  return (
    <ModuleReaderClient
      module={data.module}
      isPreviewMode
      initialViewMode={viewParam === "cards" ? "cards" : "full"}
      adminPreviewBackHref={`/admin/modules/${data.module.id}/edit`}
    />
  );
}

export default function AdminModulePreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<AdminWorkspaceSkeleton rows={2} />}>
      <AdminPreviewContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

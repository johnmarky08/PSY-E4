import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminTrashClient } from "@/components/admin/AdminManagementClients";
import { AdminWorkspaceSkeleton } from "@/components/ui/AnimatedSkeleton";
import { loadAdminTrashData } from "@/lib/data/admin-loader";

export const metadata: Metadata = {
  title: "Trash & Recovery",
};

async function TrashAdminContent() {
  const data = await loadAdminTrashData();
  return (
    <AdminTrashClient
      isPreviewMode={data.isPreviewMode}
      modules={data.modules}
      previewModuleCatalog={data.previewModuleCatalog}
      sections={data.sections}
    />
  );
}

export default function AdminTrashPage() {
  return (
    <Suspense fallback={<AdminWorkspaceSkeleton rows={2} />}>
      <TrashAdminContent />
    </Suspense>
  );
}

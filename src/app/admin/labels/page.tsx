import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminLabelsClient } from "@/components/admin/AdminManagementClients";
import { AdminWorkspaceSkeleton } from "@/components/ui/AnimatedSkeleton";
import { loadAdminLabelsData } from "@/lib/data/admin-loader";

export const metadata: Metadata = {
  title: "Categories & Tags",
};

async function LabelsContent() {
  const data = await loadAdminLabelsData();
  return (
    <AdminLabelsClient
      isPreviewMode={data.isPreviewMode}
      categories={data.categories}
      subjects={data.subjects}
      tags={data.tags}
    />
  );
}

export default function AdminLabelsPage() {
  return (
    <Suspense fallback={<AdminWorkspaceSkeleton rows={2} />}>
      <LabelsContent />
    </Suspense>
  );
}

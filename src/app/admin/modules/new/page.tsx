import { Suspense } from "react";
import type { Metadata } from "next";
import { NewModuleClient } from "@/components/admin/NewModuleClient";
import { AdminWorkspaceSkeleton } from "@/components/ui/AnimatedSkeleton";
import { loadAdminLabelsData } from "@/lib/data/admin-loader";

export const metadata: Metadata = {
  title: "Create Module",
};

async function NewModuleContent() {
  const labels = await loadAdminLabelsData();
  return <NewModuleClient isPreviewMode={labels.isPreviewMode} />;
}

export default function AdminNewModulePage() {
  return (
    <Suspense fallback={<AdminWorkspaceSkeleton rows={2} />}>
      <NewModuleContent />
    </Suspense>
  );
}

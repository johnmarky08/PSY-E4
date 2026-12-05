import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminModulesClient } from "@/components/admin/AdminModulesClient";
import { AdminWorkspaceSkeleton } from "@/components/ui/AnimatedSkeleton";
import { loadAdminWorkspaceData } from "@/lib/data/admin-loader";

export const metadata: Metadata = {
  title: "Admin Workspace",
};

async function AdminRootContent() {
  const data = await loadAdminWorkspaceData();
  return <AdminModulesClient data={data} showOverviewStats />;
}

export default function AdminPage() {
  return (
    <Suspense fallback={<AdminWorkspaceSkeleton rows={3} />}>
      <AdminRootContent />
    </Suspense>
  );
}

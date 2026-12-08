import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminOverviewClient } from "@/components/admin/AdminOverviewClient";
import { AdminWorkspaceSkeleton } from "@/components/ui/AnimatedSkeleton";
import { loadAdminWorkspaceData } from "@/lib/data/admin-loader";

export const metadata: Metadata = {
  title: "Admin Overview",
};

async function AdminRootContent() {
  const data = await loadAdminWorkspaceData();
  return <AdminOverviewClient data={data} />;
}

export default function AdminPage() {
  return (
    <Suspense fallback={<AdminWorkspaceSkeleton rows={3} />}>
      <AdminRootContent />
    </Suspense>
  );
}

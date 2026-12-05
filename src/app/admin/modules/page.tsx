import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminModulesClient } from "@/components/admin/AdminModulesClient";
import { AdminWorkspaceSkeleton } from "@/components/ui/AnimatedSkeleton";
import { loadAdminWorkspaceData } from "@/lib/data/admin-loader";

export const metadata: Metadata = {
  title: "Content Management",
};

async function AdminModulesContent() {
  const data = await loadAdminWorkspaceData();
  return <AdminModulesClient data={data} />;
}

export default function AdminModulesPage() {
  return (
    <Suspense fallback={<AdminWorkspaceSkeleton rows={3} />}>
      <AdminModulesContent />
    </Suspense>
  );
}

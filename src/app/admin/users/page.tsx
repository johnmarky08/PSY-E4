import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminUsersClient } from "@/components/admin/AdminManagementClients";
import { AdminWorkspaceSkeleton } from "@/components/ui/AnimatedSkeleton";
import { loadAdminUsersData } from "@/lib/data/admin-loader";

export const metadata: Metadata = {
  title: "Accounts & Roles",
};

async function UsersAdminContent() {
  const data = await loadAdminUsersData();
  return (
    <AdminUsersClient
      isPreviewMode={data.isPreviewMode}
      currentUserId={data.currentUserId}
      passPercent={data.passPercent}
      users={data.users}
    />
  );
}

export default function AdminUsersPage() {
  return (
    <Suspense fallback={<AdminWorkspaceSkeleton rows={3} />}>
      <UsersAdminContent />
    </Suspense>
  );
}

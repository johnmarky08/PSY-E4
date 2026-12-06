import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminUserProgressDetails } from "@/components/admin/AdminUserProgressDetails";
import { AdminWorkspaceSkeleton } from "@/components/ui/AnimatedSkeleton";
import { loadAdminUserDetailsData } from "@/lib/data/admin-loader";

export const metadata: Metadata = {
  title: "User Progress",
};

async function AdminUserDetailsContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await loadAdminUserDetailsData(id);
  return (
    <AdminUserProgressDetails
      user={data.user}
      progress={data.progress}
      passPercent={data.passPercent}
      isPreviewMode={data.isPreviewMode}
    />
  );
}

export default function AdminUserDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<AdminWorkspaceSkeleton rows={4} />}>
      <AdminUserDetailsContent params={params} />
    </Suspense>
  );
}

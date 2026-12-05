import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminChallengesClient } from "@/components/admin/AdminManagementClients";
import { AdminWorkspaceSkeleton } from "@/components/ui/AnimatedSkeleton";
import { loadAdminChallengesData } from "@/lib/data/admin-loader";

export const metadata: Metadata = {
  title: "Timed Challenges Admin",
};

async function ChallengesAdminContent() {
  const data = await loadAdminChallengesData();
  return (
    <AdminChallengesClient
      isPreviewMode={data.isPreviewMode}
      modules={data.modules}
      challenges={data.challenges}
    />
  );
}

export default function AdminChallengesPage() {
  return (
    <Suspense fallback={<AdminWorkspaceSkeleton rows={2} />}>
      <ChallengesAdminContent />
    </Suspense>
  );
}

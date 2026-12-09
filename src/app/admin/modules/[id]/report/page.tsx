import { Suspense } from "react";
import type { Metadata } from "next";
import { ModuleReportClient } from "@/components/admin/ModuleAssessmentClient";
import { AdminWorkspaceSkeleton } from "@/components/ui/AnimatedSkeleton";
import { loadAdminReportData } from "@/lib/data/admin-loader";

export const metadata: Metadata = {
  title: "Module Missed Terms Report",
};

async function ReportContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await loadAdminReportData(id);
  return (
    <ModuleReportClient
      moduleId={data.moduleId}
      workspaceId={id}
      moduleTitle={data.moduleTitle}
      missedTerms={data.missedTerms}
    />
  );
}

export default function AdminModuleReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<AdminWorkspaceSkeleton rows={2} />}>
      <ReportContent params={params} />
    </Suspense>
  );
}

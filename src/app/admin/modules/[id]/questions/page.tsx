import { Suspense } from "react";
import type { Metadata } from "next";
import { ModuleAssessmentClient } from "@/components/admin/ModuleAssessmentClient";
import { AdminWorkspaceSkeleton } from "@/components/ui/AnimatedSkeleton";
import { loadAdminQuestionsData } from "@/lib/data/admin-loader";

export const metadata: Metadata = {
  title: "Module Questions & Flashcards",
};

async function QuestionsContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await loadAdminQuestionsData(id);
  return <ModuleAssessmentClient data={data} workspaceId={id} initialSection="questions" />;
}

export default function AdminModuleQuestionsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<AdminWorkspaceSkeleton rows={3} />}>
      <QuestionsContent params={params} />
    </Suspense>
  );
}

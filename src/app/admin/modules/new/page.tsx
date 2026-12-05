import { Suspense } from "react";
import type { Metadata } from "next";
import { NewModuleClient } from "@/components/admin/NewModuleClient";
import { AdminWorkspaceSkeleton } from "@/components/ui/AnimatedSkeleton";
import { loadAdminLabelsData } from "@/lib/data/admin-loader";

export const metadata: Metadata = {
  title: "Create Module",
};

async function NewModuleContent({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const [labels, params] = await Promise.all([loadAdminLabelsData(), searchParams]);
  const catMap = new Map(labels.categories.map((category) => [category.id, category.name]));
  const subjects = labels.subjects.map((subject) => ({
    id: subject.id,
    name: subject.name,
    categoryName: catMap.get(subject.category_id),
  }));

  return (
    <NewModuleClient
      isPreviewMode={labels.isPreviewMode}
      initialMode={params.mode === "blank" ? "blank" : "upload"}
      subjects={subjects}
    />
  );
}

export default function AdminNewModulePage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  return (
    <Suspense fallback={<AdminWorkspaceSkeleton rows={2} />}>
      <NewModuleContent searchParams={searchParams} />
    </Suspense>
  );
}

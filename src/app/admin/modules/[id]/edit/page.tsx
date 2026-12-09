import { Suspense } from "react";
import type { Metadata } from "next";
import { ModuleEditor } from "@/components/editor/ModuleEditor";
import { AdminWorkspaceSkeleton } from "@/components/ui/AnimatedSkeleton";
import type { DocNode } from "@/lib/content/schema";
import { loadAdminEditorData } from "@/lib/data/admin-loader";

export const metadata: Metadata = {
  title: "Edit Module",
};

async function EditModuleContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await loadAdminEditorData(id);

  return (
    <ModuleEditor
      moduleId={data.moduleId}
      workspaceId={id}
      slug={data.slug}
      initialStatus={data.status}
      initialDoc={data.doc as DocNode}
      initialMeta={data.meta}
      initialUpdatedAt={data.updatedAt}
      terms={data.terms}
      sections={data.sections}
      categories={data.categories}
      subjects={data.subjects}
      isPreviewMode={data.isPreviewMode}
    />
  );
}

export default function AdminEditModulePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<AdminWorkspaceSkeleton rows={3} />}>
      <EditModuleContent params={params} />
    </Suspense>
  );
}

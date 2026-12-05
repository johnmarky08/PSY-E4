import { Suspense } from "react";
import type { Metadata } from "next";
import { ModuleReaderClient } from "@/components/study/ModuleReaderClient";
import { ModuleReaderAnimatedSkeleton } from "@/components/ui/AnimatedSkeleton";
import { loadReaderModuleData } from "@/lib/data/study";

export const metadata: Metadata = {
  title: "Module Reader",
};

async function StudyReaderContent({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ s?: string; view?: string; format?: string }>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const { module, peerModules, requestedSlug, isPreviewMode } =
    await loadReaderModuleData(slug);

  return (
    <ModuleReaderClient
      module={module}
      peerModules={peerModules}
      requestedSlug={requestedSlug}
      initialSectionId={query.s}
      initialViewMode={query.view === "cards" ? "cards" : "full"}
      initialFormatMode={query.format === "original" ? "original" : "web"}
      isPreviewMode={isPreviewMode}
    />
  );
}

export default function StudyReaderPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ s?: string; view?: string; format?: string }>;
}) {
  return (
    <Suspense fallback={<ModuleReaderAnimatedSkeleton />}>
      <StudyReaderContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

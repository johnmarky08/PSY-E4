import { Suspense } from "react";
import { InDevelopment } from "@/components/layout/InDevelopment";

async function StudyReaderContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return (
    <InDevelopment
      sectionLabel="Study Center"
      pageTitle="Module Reader"
      routeBadge={`/study/${slug}`}
      subRoutes={[
        { label: "Module Library", href: "/study" },
        { label: "Module Reader", href: `/study/${slug}`, active: true },
        { label: "Search", href: "/search" },
      ]}
    />
  );
}

export default function StudyReaderPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <InDevelopment
          sectionLabel="Study Center"
          pageTitle="Module Reader"
          routeBadge="/study/[slug]"
        />
      }
    >
      <StudyReaderContent params={params} />
    </Suspense>
  );
}

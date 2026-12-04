import { InDevelopment } from "@/components/layout/InDevelopment";

export default function StudyPage() {
  return (
    <InDevelopment
      sectionLabel="Study Center"
      pageTitle="Module Library"
      routeBadge="/study"
      subRoutes={[
        { label: "Module Library", href: "/study", active: true },
        { label: "Module Reader", href: "/study/intro-to-conditioning" },
        { label: "Search", href: "/search" },
      ]}
    />
  );
}

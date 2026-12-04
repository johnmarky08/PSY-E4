import { InDevelopment } from "@/components/layout/InDevelopment";

export default function SearchPage() {
  return (
    <InDevelopment
      sectionLabel="Study Center"
      pageTitle="Search Modules & Key Terms"
      routeBadge="/search"
      subRoutes={[
        { label: "Module Library", href: "/study" },
        { label: "Search", href: "/search", active: true },
        { label: "Sample Reader", href: "/study/intro-to-conditioning" },
      ]}
    />
  );
}

import { InDevelopment } from "@/components/layout/InDevelopment";

export default function WeakSpotsPage() {
  return (
    <InDevelopment
      sectionLabel="Practice Center"
      pageTitle="Weak Spots Practice"
      routeBadge="/practice/weak-spots"
      subRoutes={[
        { label: "Practice Setup", href: "/practice" },
        { label: "Flashcards", href: "/practice/flashcards" },
        { label: "Weak Spots", href: "/practice/weak-spots", active: true },
        { label: "Quiz Player", href: "/practice/sample-attempt" },
        { label: "Quiz Results", href: "/practice/sample-attempt/results" },
      ]}
    />
  );
}

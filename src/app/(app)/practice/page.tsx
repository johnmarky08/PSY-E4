import { InDevelopment } from "@/components/layout/InDevelopment";

export default function PracticePage() {
  return (
    <InDevelopment
      sectionLabel="Practice Center"
      pageTitle="Practice Setup"
      routeBadge="/practice"
      subRoutes={[
        { label: "Practice Setup", href: "/practice", active: true },
        { label: "Flashcards", href: "/practice/flashcards" },
        { label: "Weak Spots", href: "/practice/weak-spots" },
        { label: "Quiz Player", href: "/practice/sample-attempt" },
        { label: "Quiz Results", href: "/practice/sample-attempt/results" },
      ]}
    />
  );
}

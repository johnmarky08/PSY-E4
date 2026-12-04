import { InDevelopment } from "@/components/layout/InDevelopment";

export default function PracticeFlashcardsPage() {
  return (
    <InDevelopment
      sectionLabel="Practice Center"
      pageTitle="Leitner Flashcards"
      routeBadge="/practice/flashcards"
      subRoutes={[
        { label: "Practice Setup", href: "/practice" },
        { label: "Flashcards", href: "/practice/flashcards", active: true },
        { label: "Weak Spots", href: "/practice/weak-spots" },
        { label: "Quiz Player", href: "/practice/sample-attempt" },
        { label: "Quiz Results", href: "/practice/sample-attempt/results" },
      ]}
    />
  );
}

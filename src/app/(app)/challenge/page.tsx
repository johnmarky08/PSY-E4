import { InDevelopment } from "@/components/layout/InDevelopment";

export default function ChallengePage() {
  return (
    <InDevelopment
      sectionLabel="Challenge Center"
      pageTitle="Active Timed Challenges"
      routeBadge="/challenge"
      subRoutes={[
        { label: "Active Challenges", href: "/challenge", active: true },
        { label: "Leaderboard", href: "/challenge/leaderboard" },
        { label: "Challenge Play", href: "/challenge/sample-attempt" },
        { label: "Challenge Results", href: "/challenge/sample-attempt/results" },
      ]}
    />
  );
}

import { InDevelopment } from "@/components/layout/InDevelopment";

export default function LeaderboardPage() {
  return (
    <InDevelopment
      sectionLabel="Challenge Center"
      pageTitle="Weekly & Overall Leaderboard"
      routeBadge="/challenge/leaderboard"
      subRoutes={[
        { label: "Active Challenges", href: "/challenge" },
        { label: "Leaderboard", href: "/challenge/leaderboard", active: true },
        { label: "Challenge Play", href: "/challenge/sample-attempt" },
        { label: "Challenge Results", href: "/challenge/sample-attempt/results" },
      ]}
    />
  );
}

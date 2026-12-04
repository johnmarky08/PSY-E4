import { InDevelopment } from "@/components/layout/InDevelopment";

export default function AccountProgressPage() {
  return (
    <InDevelopment
      sectionLabel="Student Account"
      pageTitle="Study Progress & Quiz History"
      routeBadge="/account/progress"
      subRoutes={[
        { label: "Profile", href: "/account" },
        { label: "Progress & History", href: "/account/progress", active: true },
        { label: "Security", href: "/account/security" },
      ]}
    />
  );
}

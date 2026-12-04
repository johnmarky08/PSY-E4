import { InDevelopment } from "@/components/layout/InDevelopment";

export default function AccountSecurityPage() {
  return (
    <InDevelopment
      sectionLabel="Student Account"
      pageTitle="Account Security"
      routeBadge="/account/security"
      subRoutes={[
        { label: "Profile", href: "/account" },
        { label: "Progress & History", href: "/account/progress" },
        { label: "Security", href: "/account/security", active: true },
      ]}
    />
  );
}

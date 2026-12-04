import { InDevelopment } from "@/components/layout/InDevelopment";

export default function AccountProfilePage() {
  return (
    <InDevelopment
      sectionLabel="Student Account"
      pageTitle="Profile Settings"
      routeBadge="/account"
      subRoutes={[
        { label: "Profile", href: "/account", active: true },
        { label: "Progress & History", href: "/account/progress" },
        { label: "Security", href: "/account/security" },
      ]}
    />
  );
}

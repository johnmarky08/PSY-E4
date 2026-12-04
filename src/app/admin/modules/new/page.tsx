import { AdminInDevelopment } from "@/components/admin/AdminInDevelopment";

export default function AdminNewModulePage() {
  return (
    <AdminInDevelopment
      pageTitle="New Module"
      routeBadge="/admin/modules/new"
      subRoutes={[
        { label: "All Modules", href: "/admin/modules" },
        { label: "New Module", href: "/admin/modules/new", active: true },
      ]}
    />
  );
}

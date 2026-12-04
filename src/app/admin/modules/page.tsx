import { AdminInDevelopment } from "@/components/admin/AdminInDevelopment";

export default function AdminModulesPage() {
  return (
    <AdminInDevelopment
      pageTitle="Modules"
      routeBadge="/admin/modules"
      subRoutes={[
        { label: "All Modules", href: "/admin/modules", active: true },
        { label: "New Module", href: "/admin/modules/new" },
      ]}
    />
  );
}

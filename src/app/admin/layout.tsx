// Admin shell: 404 for anyone who isn't an active admin (requireAdminPage).
import { Suspense } from "react";
import Link from "next/link";
import { requireAdminPage } from "@/lib/auth/guards";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<p style={{ padding: 16 }}>Loading…</p>}>
      <AdminGuard>{children}</AdminGuard>
    </Suspense>
  );
}

async function AdminGuard({ children }: { children: React.ReactNode }) {
  await requireAdminPage();
  return (
    <div style={{ display: "flex", gap: 24, padding: 16 }}>
      <nav aria-label="Admin" style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 160 }}>
        <Link href="/admin">Overview</Link>
        <Link href="/admin/modules">Modules</Link>
        <Link href="/admin/modules/new">New module</Link>
        <Link href="/admin/labels">Labels</Link>
        <Link href="/admin/challenges">Challenges</Link>
        <Link href="/admin/users">Users</Link>
        <Link href="/admin/trash">Trash</Link>
        <Link href="/admin/settings">Settings</Link>
        <Link href="/admin/audit">Audit log</Link>
        <Link href="/">← Back to app</Link>
      </nav>
      <div style={{ flex: 1, minWidth: 0 }}>{children}</div>
    </div>
  );
}

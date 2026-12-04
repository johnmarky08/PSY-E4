// TEST UI — security audit log (admin actions, password changes, rate-limit hits).
import { Suspense } from "react";
import { requireAdminPage } from "@/lib/auth/guards";
import { listAuditLog } from "@/lib/data/admin";

export default function AuditPage() {
  return (
    <main>
      <h1>Audit log</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <Log />
      </Suspense>
    </main>
  );
}

async function Log() {
  const ctx = await requireAdminPage();
  const rows = await listAuditLog(ctx, 200);
  return (
    <table>
      <thead><tr><th>When</th><th>Actor</th><th>Action</th><th>Target</th><th>Details</th></tr></thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id}>
            <td>{new Date(r.created_at).toLocaleString()}</td>
            <td><code>{r.actor_id ?? "–"}</code></td>
            <td>{r.action}</td>
            <td><code>{r.target ?? ""}</code></td>
            <td><code>{JSON.stringify(r.details)}</code></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

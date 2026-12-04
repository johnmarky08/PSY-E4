// TEST UI — admin overview counts.
import { Suspense } from "react";
import { requireAdminPage } from "@/lib/auth/guards";
import { getAdminOverview } from "@/lib/data/admin";

export default function AdminHome() {
  return (
    <main>
      <h1>Admin</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <Overview />
      </Suspense>
    </main>
  );
}

async function Overview() {
  const ctx = await requireAdminPage();
  const o = await getAdminOverview(ctx);
  return (
    <ul>
      <li>Published modules: {o.published}</li>
      <li>Drafts: {o.drafts}</li>
      <li>In trash: {o.trashed}</li>
      <li>Users: {o.users}</li>
      <li>Attempts this week: {o.attemptsThisWeek}</li>
    </ul>
  );
}

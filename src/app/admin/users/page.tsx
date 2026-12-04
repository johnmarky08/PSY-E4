// TEST UI — users: search, create, role, reset password, deactivate, delete, activity.
import { Suspense } from "react";
import Link from "next/link";
import { requireAdminPage } from "@/lib/auth/guards";
import { getUserActivity, listUsers } from "@/lib/data/admin";
import { createUser, deleteUser, sendPasswordReset, setActive, setRole } from "@/actions/users";
import { ActionButton, ActionForm } from "@/components/dev/ActionForm";
import { uuid } from "@/lib/validation/common";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function UsersPage(props: Props) {
  return (
    <main>
      <h1>Users</h1>
      <form action="/admin/users">
        <input name="q" placeholder="Search username, name or email" />
        <button type="submit">Search</button>
      </form>
      <Suspense fallback={<p>Loading…</p>}>
        <Users {...props} />
      </Suspense>
    </main>
  );
}

async function Users({ searchParams }: Props) {
  const ctx = await requireAdminPage();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 100) : undefined;
  const activityFor = typeof sp.activity === "string" && uuid.safeParse(sp.activity).success ? sp.activity : null;
  const [users, activity] = await Promise.all([listUsers(q), activityFor ? getUserActivity(ctx, activityFor) : Promise.resolve(null)]);
  return (
    <>
      <h2>Create user</h2>
      <ActionForm
        action={createUser}
        submitLabel="Create"
        fields={[
          { name: "email", type: "email" },
          { name: "username" },
          { name: "displayName", label: "Display name" },
          { name: "password", type: "password" },
          { name: "role", type: "select", options: [{ value: "student", label: "Student" }, { value: "admin", label: "Admin" }] },
        ]}
      />
      <table>
        <thead>
          <tr><th>User</th><th>Email</th><th>Role</th><th>Active</th><th>Last sign-in</th><th>Actions</th></tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id as string}>
              <td>@{u.username as string} — {u.display_name as string}</td>
              <td>{u.email}</td>
              <td>{u.role as string}</td>
              <td>{u.is_active ? "yes" : "no"}</td>
              <td>{u.last_sign_in_at ? new Date(u.last_sign_in_at).toLocaleString() : "–"}</td>
              <td>
                <ActionButton action={setRole} arg={{ userId: u.id, role: u.role === "admin" ? "student" : "admin" }} label={u.role === "admin" ? "Make student" : "Make admin"} />
                <ActionButton action={setActive} arg={{ userId: u.id, active: !u.is_active }} label={u.is_active ? "Deactivate" : "Reactivate"} />
                <ActionButton action={sendPasswordReset} arg={u.id} label="Send reset" />
                <ActionButton action={deleteUser} arg={u.id} label="Delete" confirmText="Permanently delete this user and all their data?" />
                <Link href={`/admin/users?activity=${u.id}`}>Activity</Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {activity && (
        <>
          <h2>Recent activity</h2>
          <ul>
            {activity.map((a) => (
              <li key={a.id}>{new Date(a.started_at).toLocaleString()} · {a.mode} · {a.status} · {a.correct_count}/{a.question_count} · {a.score}</li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

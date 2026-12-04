// Student app shell. The guard (signed in + active) streams in behind Suspense
// (required with cacheComponents); RLS remains the real security boundary.
import { Suspense } from "react";
import Link from "next/link";
import { requireUserPage } from "@/lib/auth/guards";
import { signOut } from "@/actions/auth";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ padding: 16 }}>
      <nav style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 16 }}>
        <Link href="/">Home</Link>
        <Link href="/study">Study</Link>
        <Link href="/practice">Practice</Link>
        <Link href="/practice/flashcards">Flashcards</Link>
        <Link href="/practice/weak-spots">Weak spots</Link>
        <Link href="/challenge">Challenges</Link>
        <Link href="/challenge/leaderboard">Leaderboard</Link>
        <Link href="/search">Search</Link>
        <Link href="/account">Account</Link>
        <Suspense fallback={null}>
          <UserMenu />
        </Suspense>
      </nav>
      <Suspense fallback={<p>Loading…</p>}>
        <Guard>{children}</Guard>
      </Suspense>
    </div>
  );
}

async function Guard({ children }: { children: React.ReactNode }) {
  await requireUserPage();
  return <>{children}</>;
}

async function UserMenu() {
  const { profile } = await requireUserPage();
  return (
    <span>
      @{profile.username}
      {profile.role === "admin" && (
        <>
          {" "}· <Link href="/admin">Admin</Link>
        </>
      )}{" "}
      <form action={signOut} style={{ display: "inline" }}>
        <button type="submit">Sign out</button>
      </form>
    </span>
  );
}

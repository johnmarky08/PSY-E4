// TEST UI — profile.
import { Suspense } from "react";
import Link from "next/link";
import { requireUserPage } from "@/lib/auth/guards";
import { updateProfile } from "@/actions/account";
import { ActionForm } from "@/components/dev/ActionForm";
import { AvatarUpload } from "@/components/dev/AvatarUpload";

export default function AccountPage() {
  return (
    <main>
      <h1>Account</h1>
      <p><Link href="/account/security">Security</Link> · <Link href="/account/progress">Progress</Link></p>
      <Suspense fallback={<p>Loading…</p>}>
        <Profile />
      </Suspense>
    </main>
  );
}

async function Profile() {
  const { profile, user } = await requireUserPage();
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {profile.avatar_url && <img src={profile.avatar_url} alt="Your avatar" width={64} height={64} />}
      <p>@{profile.username} · {profile.role}</p>
      <AvatarUpload userId={user.id} />
      <ActionForm
        action={updateProfile}
        submitLabel="Save profile"
        fields={[
          { name: "displayName", label: "Display name", defaultValue: profile.display_name },
          { name: "course", defaultValue: profile.course ?? "" },
          { name: "yearLevel", label: "Year level", type: "number", defaultValue: profile.year_level ?? "" },
          { name: "section", defaultValue: profile.section ?? "" },
        ]}
      />
    </>
  );
}

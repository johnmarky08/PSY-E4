import { Suspense } from "react";
import type { Metadata } from "next";
import { AccountClient } from "@/components/account/AccountClient";
import { AccountAnimatedSkeleton } from "@/components/ui/AnimatedSkeleton";
import { loadAccountPageData } from "@/lib/data/practice";

export const metadata: Metadata = {
  title: "Security & Password",
};

async function AccountSecurityContent() {
  const data = await loadAccountPageData("/account/security");
  return <AccountClient data={data} activeView="security" />;
}

export default function AccountSecurityPage() {
  return (
    <Suspense fallback={<AccountAnimatedSkeleton />}>
      <AccountSecurityContent />
    </Suspense>
  );
}

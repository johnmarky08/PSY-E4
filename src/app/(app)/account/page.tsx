import { Suspense } from "react";
import type { Metadata } from "next";
import { AccountClient } from "@/components/account/AccountClient";
import { AccountAnimatedSkeleton } from "@/components/ui/AnimatedSkeleton";
import { loadAccountPageData } from "@/lib/data/practice";

export const metadata: Metadata = {
  title: "My Account",
};

async function AccountPageContent() {
  const data = await loadAccountPageData("/account");
  return <AccountClient data={data} activeView="overview" />;
}

export default function AccountPage() {
  return (
    <Suspense fallback={<AccountAnimatedSkeleton />}>
      <AccountPageContent />
    </Suspense>
  );
}

import { Suspense } from "react";
import type { Metadata } from "next";
import { AccountClient } from "@/components/account/AccountClient";
import { AccountAnimatedSkeleton } from "@/components/ui/AnimatedSkeleton";
import { loadAccountPageData } from "@/lib/data/practice";

export const metadata: Metadata = {
  title: "My Progress",
};

async function AccountProgressContent() {
  const data = await loadAccountPageData("/account/progress");
  return <AccountClient data={data} activeView="progress" />;
}

export default function AccountProgressPage() {
  return (
    <Suspense fallback={<AccountAnimatedSkeleton />}>
      <AccountProgressContent />
    </Suspense>
  );
}

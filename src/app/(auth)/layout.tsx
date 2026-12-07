import { AppNav } from "@/components/layout/AppNav";
import { Footer } from "@/components/layout/Footer";
import { PageShell } from "@/components/layout/PageShell";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh min-w-0 w-full max-w-full flex-col overflow-x-clip">
      {/* Signing in is optional, so the sign-in pages keep the full site navigation:
          visitors can go back to the dashboard (or anywhere) as a guest. */}
      <AppNav profile={null} dueFlashcardsCount={0} guestNav />
      <PageShell className="flex-1">{children}</PageShell>
      <Footer hasMobileBottomNav />
    </div>
  );
}

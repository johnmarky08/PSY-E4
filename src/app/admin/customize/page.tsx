import { Suspense } from "react";
import { AdminSiteThemesClient } from "@/components/admin/AdminSiteThemesClient";
import { AdminWorkspaceSkeleton } from "@/components/ui/AnimatedSkeleton";
import { loadAdminSiteThemesData } from "@/lib/data/admin-loader";

async function SiteThemesContent() {
  const data = await loadAdminSiteThemesData();
  return (
    <AdminSiteThemesClient
      isPreviewMode={data.isPreviewMode}
      siteThemeConnectionsReady={data.siteThemeConnectionsReady}
      activeTheme={data.activeTheme}
      savedThemes={data.savedThemes}
      presets={data.presets}
    />
  );
}

export default function AdminSiteCustomizationPage() {
  return (
    <Suspense fallback={<AdminWorkspaceSkeleton rows={3} />}>
      <SiteThemesContent />
    </Suspense>
  );
}

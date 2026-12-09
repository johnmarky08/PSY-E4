import { ModuleWorkspaceFullscreen } from "@/components/admin/ModuleWorkspaceFullscreen";

export default function ModuleLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ModuleWorkspaceFullscreen>
      {children}
    </ModuleWorkspaceFullscreen>
  );
}
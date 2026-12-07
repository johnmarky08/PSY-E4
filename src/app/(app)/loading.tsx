import { CompactStatusSkeleton } from "@/components/ui/AnimatedSkeleton";

export default function AppRouteLoading() {
  return (
    <CompactStatusSkeleton
      fullScreen
      label="Loading Your Workspace"
      sublabel="Preparing your page…"
    />
  );
}

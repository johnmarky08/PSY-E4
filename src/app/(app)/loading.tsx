import { CompactStatusSkeleton } from "@/components/ui/AnimatedSkeleton";

export default function AppRouteLoading() {
  return (
    <CompactStatusSkeleton
      fullScreen
      label="Loading your workspace"
      sublabel="Preparing your page…"
    />
  );
}

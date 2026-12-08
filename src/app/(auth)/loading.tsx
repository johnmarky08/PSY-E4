import { CompactStatusSkeleton } from "@/components/ui/AnimatedSkeleton";

export default function AuthLoading() {
  return (
    <CompactStatusSkeleton
      compact
      label="Preparing Account Access"
      sublabel="Loading your sign-in page…"
    />
  );
}

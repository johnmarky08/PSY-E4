import { CompactStatusSkeleton } from "@/components/ui/AnimatedSkeleton";

export default function ChallengeResultsLoading() {
  return (
    <CompactStatusSkeleton
      fullScreen
      label="Loading Challenge Results"
      sublabel="Gathering your answers and score."
    />
  );
}

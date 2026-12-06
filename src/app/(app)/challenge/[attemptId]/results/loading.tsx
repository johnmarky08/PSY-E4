import { CompactStatusSkeleton } from "@/components/ui/AnimatedSkeleton";

export default function ChallengeResultsLoading() {
  return (
    <CompactStatusSkeleton
      fullScreen
      label="Loading challenge results"
      sublabel="Gathering your answers and score."
    />
  );
}

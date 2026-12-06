import { CompactStatusSkeleton } from "@/components/ui/AnimatedSkeleton";

export default function PracticeResultsLoading() {
  return (
    <CompactStatusSkeleton
      fullScreen
      label="Loading practice results"
      sublabel="Gathering your answers and progress."
    />
  );
}

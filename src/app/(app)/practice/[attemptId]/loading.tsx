import { CompactStatusSkeleton } from "@/components/ui/AnimatedSkeleton";

export default function PracticeAttemptLoading() {
  return (
    <CompactStatusSkeleton
      fullScreen
      label="Preparing practice session"
      sublabel="Assembling questions and mastery distractors."
    />
  );
}

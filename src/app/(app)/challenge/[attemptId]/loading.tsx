import { CompactStatusSkeleton } from "@/components/ui/AnimatedSkeleton";

export default function ChallengeAttemptLoading() {
  return (
    <CompactStatusSkeleton
      fullScreen
      label="Starting timed challenge"
      sublabel="Synchronizing the timer and topic questions."
    />
  );
}

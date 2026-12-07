import { CompactStatusSkeleton } from "@/components/ui/AnimatedSkeleton";

export default function ChallengeAttemptLoading() {
  return (
    <CompactStatusSkeleton
      fullScreen
      label="Starting Timed Challenge"
      sublabel="Synchronizing the timer and topic questions."
    />
  );
}

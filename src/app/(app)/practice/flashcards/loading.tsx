import { CompactStatusSkeleton } from "@/components/ui/AnimatedSkeleton";

export default function FlashcardsLoading() {
  return (
    <CompactStatusSkeleton
      fullScreen
      label="Shuffling flashcard deck"
      sublabel="Loading cards and spaced-repetition progress."
    />
  );
}

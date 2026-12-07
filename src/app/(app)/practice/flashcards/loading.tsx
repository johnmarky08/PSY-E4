import { CompactStatusSkeleton } from "@/components/ui/AnimatedSkeleton";

export default function FlashcardsLoading() {
  return (
    <CompactStatusSkeleton
      fullScreen
      label="Shuffling Flashcard Deck"
      sublabel="Loading cards and spaced-repetition progress."
    />
  );
}

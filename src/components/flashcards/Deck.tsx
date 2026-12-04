"use client";

// TEST UI — Leitner deck wired to reviewFlashcard.
import { useState, useTransition } from "react";
import { reviewFlashcard } from "@/actions/progress";
import type { DeckCard } from "@/lib/flashcards/leitner";

export function Deck({ cards }: { cards: DeckCard[] }) {
  const [queue, setQueue] = useState(cards);
  const [flipped, setFlipped] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const card = queue[0];

  if (!card) return <p>All done for now! 🎉</p>;

  function review(result: "know" | "learning") {
    start(async () => {
      const res = await reviewFlashcard({
        ...(card.key_term_id ? { keyTermId: card.key_term_id } : { manualFlashcardId: card.manual_flashcard_id ?? undefined }),
        result,
      });
      if (!res.ok) {
        setMessage(res.message);
        return;
      }
      setFlipped(false);
      setQueue((q) => {
        const [first, ...rest] = q;
        // "Still learning": the card comes back after 3 more cards
        if (result === "learning") rest.splice(Math.min(3, rest.length), 0, { ...first, box: 1 });
        return rest;
      });
    });
  }

  return (
    <section aria-label="Flashcards">
      <p>{queue.length} card(s) left · box {card.box ?? "new"}</p>
      <button type="button" onClick={() => setFlipped((f) => !f)} style={{ minHeight: 120, minWidth: 280 }}>
        {flipped ? card.back : card.front}
      </button>
      <div>
        <button type="button" disabled={pending} onClick={() => review("know")}>I know this</button>{" "}
        <button type="button" disabled={pending} onClick={() => review("learning")}>Still learning</button>
      </div>
      {message && <p role="alert">{message}</p>}
    </section>
  );
}

"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  LayoutGrid,
  Loader2,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { reviewFlashcard } from "@/actions/progress";
import { AnimatedSelect } from "@/components/ui/AnimatedSelect";
import { AnimatedContentSwap } from "@/components/ui/MotionPrimitives";
import type { DeckCard } from "@/lib/flashcards/leitner";
import { moduleImageUrl } from "@/lib/images/url";
import {
  getPreviewFlashcardState,
  getPreviewModuleMutations,
  isPreviewModuleHiddenFromStudents,
  MODULES_MUTATED_EVENT,
  recordPreviewFlashcardReview,
} from "@/lib/preview-store";

export type EnrichedDeckCard = DeckCard & {
  moduleTitle?: string;
};

export function Deck({
  cards,
  deckTitle = "Flashcards",
  modules = [],
  selectedModuleSlugOrAll = "all",
  stillLearningOnly = false,
  isPreviewMode = false,
}: {
  cards: EnrichedDeckCard[];
  deckTitle?: string;
  modules?: { id: string; slug: string; title: string }[];
  selectedModuleSlugOrAll?: string;
  stillLearningOnly?: boolean;
  isPreviewMode?: boolean;
}) {
  const router = useRouter();
  const [mutationTick, setMutationTick] = useState(0);

  useEffect(() => {
    const onMutated = () => setMutationTick((t) => t + 1);
    window.addEventListener(MODULES_MUTATED_EVENT, onMutated);
    window.addEventListener("storage", onMutated);
    return () => {
      window.removeEventListener(MODULES_MUTATED_EVENT, onMutated);
      window.removeEventListener("storage", onMutated);
    };
  }, []);

  const effectiveModules = useMemo(() => {
    void mutationTick;
    if (!isPreviewMode || typeof window === "undefined") return modules;
    const mut = getPreviewModuleMutations();
    return modules
      .filter((m) => !isPreviewModuleHiddenFromStudents(m.id))
      .map((m) => {
        const edit = mut.editsById[m.id];
        return edit?.title ? { ...m, title: edit.title } : m;
      });
  }, [isPreviewMode, modules, mutationTick]);

  const effectiveDeckTitle = useMemo(() => {
    if (selectedModuleSlugOrAll === "all") return deckTitle;
    const found = effectiveModules.find((m) => m.slug === selectedModuleSlugOrAll);
    return found?.title ?? deckTitle;
  }, [deckTitle, effectiveModules, selectedModuleSlugOrAll]);

  const [queue, setQueue] = useState<EnrichedDeckCard[]>(() => {
    if (!isPreviewMode || typeof window === "undefined") {
      return cards;
    }
    const visibleCards = cards.filter(
      (c) => !isPreviewModuleHiddenFromStudents(c.module_id),
    );
    if (!stillLearningOnly) return visibleCards;
    const local = getPreviewFlashcardState();
    const filtered = visibleCards.filter((c) => {
      const st = local[c.key];
      return !st || st.box <= 1;
    });
    return filtered.length > 0 ? filtered : visibleCards;
  });
  const [reviewedCount, setReviewedCount] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [flipAnimating, setFlipAnimating] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const card = queue[0] ?? null;

  const flipTimerRef = useRef<number | null>(null);
  const flipRafRef = useRef<number | null>(null);
  const triggerPhysicalFlip = useCallback(() => {
    // A new tap restarts the lift cleanly instead of letting the previous tap's
    // timer cut it off mid-flip (which made the card visibly snap).
    if (flipTimerRef.current) window.clearTimeout(flipTimerRef.current);
    if (flipRafRef.current) window.cancelAnimationFrame(flipRafRef.current);
    setFlipAnimating(false);
    setFlipped((f) => !f);
    flipRafRef.current = window.requestAnimationFrame(() => {
      setFlipAnimating(true);
      flipTimerRef.current = window.setTimeout(() => setFlipAnimating(false), 640);
    });
  }, []);

  useEffect(
    () => () => {
      if (flipTimerRef.current) window.clearTimeout(flipTimerRef.current);
      if (flipRafRef.current) window.cancelAnimationFrame(flipRafRef.current);
    },
    [],
  );

  const handleReview = useCallback(
    (result: "know" | "learning") => {
      if (!card || pending) return;
      setMessage(null);

      startTransition(async () => {
        if (isPreviewMode) {
          const nextBox = recordPreviewFlashcardReview(card.key, result);
          setFlipped(false);
          setReviewedCount((n) => n + 1);
          setQueue((prev) => {
            const [first, ...rest] = prev;
            if (!first) return prev;
            if (result === "learning") {
              rest.splice(Math.min(3, rest.length), 0, {
                ...first,
                box: nextBox,
              });
            }
            return rest;
          });
          return;
        }

        const res = await reviewFlashcard({
          ...(card.key_term_id
            ? { keyTermId: card.key_term_id }
            : { manualFlashcardId: card.manual_flashcard_id ?? undefined }),
          result,
        });
        if (!res.ok) {
          setMessage(res.message);
          return;
        }
        setFlipped(false);
        setReviewedCount((n) => n + 1);
        setQueue((prev) => {
          const [first, ...rest] = prev;
          if (!first) return prev;
          if (result === "learning") {
            rest.splice(Math.min(3, rest.length), 0, {
              ...first,
              box: res.data.box,
            });
          }
          return rest;
        });
      });
    },
    [card, isPreviewMode, pending],
  );

  // Keyboard shortcuts: Space flips physically, 1 = Still learning, 2 = I know this
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (!card) return;
      if (e.code === "Space") {
        e.preventDefault();
        triggerPhysicalFlip();
      } else if (e.key === "1") {
        handleReview("learning");
      } else if (e.key === "2") {
        handleReview("know");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [card, handleReview, triggerPhysicalFlip]);

  const frontImg = card ? moduleImageUrl(card.front_image_path) : null;
  const backImg = card ? moduleImageUrl(card.back_image_path) : null;

  return (
    <div className="min-h-[calc(100dvh-4rem)] w-full max-w-full overflow-x-clip bg-[#0B220E] px-4 pb-10 pt-5 sm:px-6 sm:py-9 lg:px-8">
      <div className="mx-auto max-w-xl space-y-4">
        {/* TOP LABEL */}
        <div className="flex flex-wrap items-center justify-end gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F0DF] px-3.5 py-1.5 text-xs font-semibold text-[#0F2E12]">
            <LayoutGrid
              className="h-3.5 w-3.5 text-[#245A1F]"
              strokeWidth={2}
              aria-hidden="true"
            />
            <span>Flashcards</span>
          </span>
        </div>

        {/* DECK HEADER CARD */}
        <div data-pq-page-header className="pq-page-header-snap rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-6">
          <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div className="min-w-0">
              <h1 className="text-base font-bold leading-snug text-[#0F2E12] sm:text-lg">
                {effectiveDeckTitle}
              </h1>
              {card?.moduleTitle && effectiveDeckTitle === "All Modules" && (
                <p className="mt-0.5 text-xs font-medium text-[#3F7A2E]">
                  {card.moduleTitle}
                </p>
              )}
            </div>

            <p className="shrink-0 whitespace-nowrap text-xs font-medium text-[#606F49] sm:text-sm">
              {reviewedCount} reviewed · {queue.length} in queue
            </p>
          </div>

          {effectiveModules.length > 1 && (
            <div className="mt-3.5 border-t border-[#EEF3E9] pt-3.5">
              <AnimatedSelect
                size="sm"
                variant="subtle"
                ariaLabel="Switch flashcard deck"
                value={selectedModuleSlugOrAll}
                onChange={(val) => {
                  const sp = new URLSearchParams();
                  sp.set("module", val);
                  if (stillLearningOnly) sp.set("learning", "1");
                  router.push(`/practice/flashcards?${sp.toString()}`);
                }}
                options={[
                  { value: "all", label: "All Modules" },
                  ...effectiveModules.map((m) => ({
                    value: m.slug,
                    label: m.title,
                  })),
                ]}
              />
            </div>
          )}
        </div>

        {message && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
          >
            <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>{message}</span>
          </div>
        )}

        {/* MAIN 3D PHYSICAL FLIP CARD OR COMPLETION STATE */}
        {!card ? (
          <div className="rounded-3xl border border-[#ddead1] bg-white p-8 text-center shadow-card">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF3E9] text-[#245A1F]">
              <CheckCircle2 className="h-7 w-7" strokeWidth={2} aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-xl font-bold text-[#0F2E12]">
              Deck Complete!
            </h2>
            <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-[#606F49] sm:text-sm">
              You completed {reviewedCount}{" "}
              {reviewedCount === 1 ? "review" : "reviews"} in this session.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {cards.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setQueue(cards);
                    setReviewedCount(0);
                    setFlipped(false);
                  }}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#245A1F] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#3F7A2E] sm:text-sm cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                  <span>Study Again</span>
                </button>
              )}
              <Link
                href="/practice"
                className="inline-flex min-h-11 items-center rounded-xl border border-[#c7ddb5] bg-white px-5 py-2.5 text-xs font-semibold text-[#0F2E12] transition-colors hover:bg-[#EEF3E9] sm:text-sm"
              >
                Back to Practice
              </Link>
            </div>
          </div>
        ) : (
          <div className="pq-section-snap space-y-4">
            <AnimatedContentSwap swapKey={card.key} direction="forward">
              <div className="pq-flip-stage">
                <button
                  type="button"
                  onClick={triggerPhysicalFlip}
                  aria-pressed={flipped}
                  aria-label={
                    flipped ? "Flip card back to front" : "Flip card to reveal answer"
                  }
                  data-flipped={flipped ? "true" : "false"}
                  data-flipping={flipAnimating ? "true" : "false"}
                  className="pq-flip-card-inner w-full cursor-pointer text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A9C78B] rounded-3xl"
                >
                  {/* FRONT PHYSICAL FACE */}
                  <div
                    aria-hidden={flipped}
                    className="pq-flip-card-face pq-flip-card-front flex min-h-[320px] w-full flex-col items-center justify-between rounded-3xl border border-[#95bb72]/75 p-6 shadow-card sm:min-h-[370px] sm:p-10"
                  >
                    <div className="flex w-full items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#1E4D1B] sm:text-xs">
                      <span>FRONT OF CARD</span>
                      {card.box ? (
                        <span className="rounded-full bg-[#0F2E12]/12 px-2.5 py-0.5 text-[10.5px] font-semibold tracking-normal text-[#0F2E12]">
                          Box {card.box}
                        </span>
                      ) : (
                        <Sparkles
                          className="h-3.5 w-3.5 text-[#245A1F]"
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                      )}
                    </div>

                    <div className="my-auto max-w-md py-4">
                      <p className="break-words text-2xl font-bold leading-snug text-[#0F2E12] sm:text-3xl">
                        {card.front}
                      </p>
                      {frontImg && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={frontImg}
                          alt=""
                          loading="lazy"
                          className="mx-auto mt-4 max-h-40 rounded-xl object-contain"
                        />
                      )}
                    </div>

                    <span className="text-xs font-medium text-[#2F4B28] sm:text-sm">
                      Tap to flip card
                    </span>
                  </div>

                  {/* BACK PHYSICAL FACE */}
                  <div
                    aria-hidden={!flipped}
                    className="pq-flip-card-face pq-flip-card-back flex min-h-[320px] w-full flex-col items-center justify-between rounded-3xl border border-[#b3cf99] p-6 shadow-card sm:min-h-[370px] sm:p-10"
                  >
                    <div className="flex w-full items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#245A1F] sm:text-xs">
                      <span>BACK OF CARD · DEFINITION</span>
                      {card.box ? (
                        <span className="rounded-full bg-[#245A1F]/12 px-2.5 py-0.5 text-[10.5px] font-semibold tracking-normal text-[#245A1F]">
                          Box {card.box}
                        </span>
                      ) : null}
                    </div>

                    <div className="my-auto max-w-md py-4">
                      <p className="break-words text-base font-semibold leading-relaxed text-[#0F2E12] sm:text-xl">
                        {card.back || "Review this term in its module context."}
                      </p>
                      {backImg && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={backImg}
                          alt=""
                          loading="lazy"
                          className="mx-auto mt-4 max-h-40 rounded-xl object-contain"
                        />
                      )}
                    </div>

                    <span className="text-xs font-medium text-[#3B5233] sm:text-sm">
                      Tap to flip back
                    </span>
                  </div>
                </button>
              </div>
            </AnimatedContentSwap>

            {/* DUAL ACTION ROW: "Still learning" | "I know this" */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={pending}
                onClick={() => handleReview("learning")}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-[#3F7A2E]/75 bg-[#0F2E12] px-4 py-3 text-xs font-semibold text-[#A9C78B] transition-all active:scale-[0.98] hover:border-[#87ab69] hover:bg-[#163B19] hover:text-white disabled:opacity-50 sm:text-sm cursor-pointer"
              >
                {pending ? (
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
                ) : (
                  <RotateCcw className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                )}
                <span>Still Learning</span>
              </button>

              <button
                type="button"
                disabled={pending}
                onClick={() => handleReview("know")}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[#1E4D1B] px-4 py-3 text-xs font-semibold text-white transition-all active:scale-[0.98] hover:bg-[#245A1F] disabled:opacity-50 sm:text-sm cursor-pointer"
              >
                {pending ? (
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Check className="h-4 w-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                )}
                <span>I Know This</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

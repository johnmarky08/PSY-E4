"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  LayoutGrid,
  Loader2,
  Plus,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  createUserFlashcard,
  deleteUserFlashcard,
  reviewFlashcard,
} from "@/actions/progress";
import { GuestPrompt, useIsGuest } from "@/components/guest/GuestMode";
import { getGuestFlashcards, recordGuestFlashcardReview } from "@/lib/guest/store";
import { AnimatedSelect } from "@/components/ui/AnimatedSelect";
import { AnimatedContentSwap } from "@/components/ui/MotionPrimitives";
import { orderDeck, type DeckCard, type UserFlashcardType } from "@/lib/flashcards/leitner";
import { moduleImageUrl } from "@/lib/images/url";
import {
  createPreviewUserFlashcard,
  deletePreviewUserFlashcard,
  getPreviewFlashcardState,
  getPreviewModuleMutations,
  getPreviewUserFlashcards,
  isPreviewModuleHiddenFromStudents,
  MODULES_MUTATED_EVENT,
  PREVIEW_USER_FLASHCARDS_MUTATED_EVENT,
  recordPreviewFlashcardReview,
} from "@/lib/preview-store";

export type EnrichedDeckCard = DeckCard & {
  moduleTitle?: string;
};

type CardAnswerState = {
  cardKey: string | null;
  selectedChoice: string | null;
  fillAnswer: string;
  feedback: "correct" | "incorrect" | null;
};

const EMPTY_CARD_ANSWER_STATE: CardAnswerState = {
  cardKey: null,
  selectedChoice: null,
  fillAnswer: "",
  feedback: null,
};

const noopSubscribe = () => () => {};

function useHydrated() {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

const PERSONAL_CARD_TYPES: {
  value: UserFlashcardType;
  label: string;
  hint: string;
}[] = [
  { value: "basic", label: "Basic", hint: "A prompt on the front, an answer on the back." },
  {
    value: "multiple_choice",
    label: "Multiple Choice",
    hint: "Add two to six options and mark the correct answer.",
  },
  {
    value: "fill_blank",
    label: "Fill in the Blank",
    hint: "Use [blank] or ___ in the prompt, then reveal the answer.",
  },
];

function formatCardType(type: DeckCard["card_type"]) {
  switch (type) {
    case "term":
      return "Key term";
    case "multiple_choice":
      return "Multiple choice";
    case "fill_blank":
      return "Fill in the blank";
    default:
      return "Basic";
  }
}

function renderFillBlankPrompt(prompt: string) {
  return prompt.split(/(\[blank\]|_{3,})/gi).map((part, index) =>
    /^(?:\[blank\]|_{3,})$/i.test(part) ? (
      <span
        key={`blank-${index}`}
        aria-label="missing word"
        className="pq-flashcard-blank mx-1 inline-block min-w-14 border-b-2 border-dashed border-[#3F7A2E] text-transparent"
      >
        _____
      </span>
    ) : (
      <React.Fragment key={`text-${index}`}>{part}</React.Fragment>
    ),
  );
}

function shuffleCards<T>(cards: readonly T[]): T[] {
  const shuffled = [...cards];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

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
  const hydrated = useHydrated();
  // Guests: boxes live on this device; personal flashcards need an account.
  const isGuest = useIsGuest();
  const [mutationTick, setMutationTick] = useState(0);

  useEffect(() => {
    const onMutated = () => setMutationTick((t) => t + 1);
    window.addEventListener(MODULES_MUTATED_EVENT, onMutated);
    window.addEventListener(PREVIEW_USER_FLASHCARDS_MUTATED_EVENT, onMutated);
    window.addEventListener("storage", onMutated);
    return () => {
      window.removeEventListener(MODULES_MUTATED_EVENT, onMutated);
      window.removeEventListener(PREVIEW_USER_FLASHCARDS_MUTATED_EVENT, onMutated);
      window.removeEventListener("storage", onMutated);
    };
  }, []);

  const effectiveModules = useMemo(() => {
    void mutationTick;
    if (!isPreviewMode || !hydrated || typeof window === "undefined") return modules;
    const mut = getPreviewModuleMutations();
    return modules
      .filter((m) => !isPreviewModuleHiddenFromStudents(m.id))
      .map((m) => {
        const edit = mut.editsById[m.id];
        return edit?.title ? { ...m, title: edit.title } : m;
      });
  }, [hydrated, isPreviewMode, modules, mutationTick]);

  const selectedModule = effectiveModules.find(
    (m) => m.slug === selectedModuleSlugOrAll,
  );
  const effectiveDeckTitle = useMemo(() => {
    if (selectedModuleSlugOrAll === "mine") return "My Flashcards";
    if (selectedModuleSlugOrAll === "all") return deckTitle;
    return selectedModule?.title ?? deckTitle;
  }, [deckTitle, selectedModule, selectedModuleSlugOrAll]);

  // Keep the first render identical on the server and client. Preview-only
  // localStorage data is merged into the queue after hydration below.
  const [queue, setQueue] = useState<EnrichedDeckCard[]>(cards);
  const [reviewedCount, setReviewedCount] = useState(0);
  const [knownCount, setKnownCount] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [flipAnimating, setFlipAnimating] = useState(false);
  const [flipSoundEnabled, setFlipSoundEnabled] = useState(true);
  const flipSoundRef = useRef<HTMLAudioElement | null>(null);
  const slideSoundRef = useRef<HTMLAudioElement | null>(null);
  const shuffleSoundRef = useRef<HTMLAudioElement | null>(null);
  const shuffleTimerRef = useRef<number | null>(null);
  const shuffleSoundTimerRef = useRef<number | null>(null);
  const [shuffleAnimating, setShuffleAnimating] = useState(false);
  const [shuffleCardsPreview, setShuffleCardsPreview] = useState<EnrichedDeckCard[]>([]);
  const [shuffledCardKey, setShuffledCardKey] = useState<string | null>(null);
  const [shuffleCardMinHeight, setShuffleCardMinHeight] = useState<number | null>(null);
  const shuffleCardRef = useRef<HTMLDivElement | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [deletingCardId, setDeletingCardId] = useState<string | null>(null);
  const [pendingModuleSlug, setPendingModuleSlug] = useState<string | null>(null);
  const isSwitchingModule =
    pendingModuleSlug !== null && pendingModuleSlug !== selectedModuleSlugOrAll;
  const pendingModuleTitle =
    pendingModuleSlug === "mine"
      ? "My Flashcards"
      : pendingModuleSlug === "all"
        ? "All Modules"
        : effectiveModules.find((module) => module.slug === pendingModuleSlug)?.title ??
          "selected module";
  const [makerOpen, setMakerOpen] = useState(false);
  const [awaitingCreatedCardKey, setAwaitingCreatedCardKey] = useState<string | null>(null);
  const [cardCreatedSuccess, setCardCreatedSuccess] = useState(false);
  const cardSuccessTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [makerType, setMakerType] = useState<UserFlashcardType>("basic");
  const [makerFront, setMakerFront] = useState("");
  const [makerBack, setMakerBack] = useState("");
  const [makerChoicesText, setMakerChoicesText] = useState("");
  const [makerExplanation, setMakerExplanation] = useState("");

  useEffect(() => {
    if (!awaitingCreatedCardKey || !queue.some((item) => item.key === awaitingCreatedCardKey)) return;
    const frame = window.requestAnimationFrame(() => {
      setAwaitingCreatedCardKey(null);
      setCardCreatedSuccess(true);
      cardSuccessTimerRef.current = setTimeout(() => {
        setCardCreatedSuccess(false);
        cardSuccessTimerRef.current = null;
      }, 1400);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [awaitingCreatedCardKey, queue]);

  useEffect(() => () => {
    if (cardSuccessTimerRef.current) clearTimeout(cardSuccessTimerRef.current);
  }, []);
  const [makerModuleId, setMakerModuleId] = useState(() =>
    selectedModuleSlugOrAll === "all" || selectedModuleSlugOrAll === "mine"
      ? "mine"
      : effectiveModules.find((m) => m.slug === selectedModuleSlugOrAll)?.id ?? "mine",
  );
  const [makerError, setMakerError] = useState<string | null>(null);
  const [previewCustomCards, setPreviewCustomCards] = useState<EnrichedDeckCard[]>([]);
  const [answerState, setAnswerState] = useState<CardAnswerState>(EMPTY_CARD_ANSWER_STATE);
  const syncedPreviewCardKeysRef = useRef<Set<string>>(new Set());

  const makerChoices = useMemo(
    () => makerChoicesText.split(/\r?\n/).map((choice) => choice.trim()).filter(Boolean),
    [makerChoicesText],
  );
  const selectedCorrectAnswer = makerChoices.includes(makerBack)
    ? makerBack
    : makerChoices[0] ?? "";

  useEffect(() => {
    if (!isGuest) return;
    // Order the deck by this device's boxes once they can be read (after hydration).
    const syncGuestCards = () => {
      const progress = getGuestFlashcards();
      const merged = cards.map((item) => {
        const state = progress[item.key];
        return state ? { ...item, box: state.box, next_review_at: state.next_review_at } : item;
      });
      setQueue(
        orderDeck(merged, {
          reviewAll: !stillLearningOnly,
          stillLearningOnly,
        }) as EnrichedDeckCard[],
      );
    };
    const frame = window.requestAnimationFrame(syncGuestCards);
    return () => window.cancelAnimationFrame(frame);
  }, [cards, isGuest, stillLearningOnly]);

  useEffect(() => {
    if (!isPreviewMode) return;

    const syncPreviewCards = () => {
      if (typeof window === "undefined") return;
      const saved = getPreviewUserFlashcards();
      const progress = getPreviewFlashcardState();
      const visibleBaseCards = cards.filter(
        (item) => !item.module_id || !isPreviewModuleHiddenFromStudents(item.module_id),
      );
      const learningBaseCards = visibleBaseCards.filter((item) => {
        const state = progress[item.key];
        return !state || state.box <= 1;
      });
      const baseCards =
        stillLearningOnly && learningBaseCards.length > 0
          ? learningBaseCards
          : visibleBaseCards;
      const inCurrentDeck = (moduleId: string | null) => {
        if (selectedModuleSlugOrAll === "mine" || selectedModuleSlugOrAll === "all") return true;
        return Boolean(selectedModule && moduleId === selectedModule.id);
      };
      const customCards: EnrichedDeckCard[] = saved
        .filter((savedCard) => {
          if (savedCard.module_id && isPreviewModuleHiddenFromStudents(savedCard.module_id)) return false;
          if (!inCurrentDeck(savedCard.module_id)) return false;
          const state = progress[`u:${savedCard.id}`];
          return !stillLearningOnly || Boolean(state && state.box <= 2);
        })
        .map((savedCard) => {
          const key = `u:${savedCard.id}`;
          const state = progress[key];
          return {
            key,
            key_term_id: null,
            manual_flashcard_id: null,
            personal_flashcard_id: savedCard.id,
            module_id: savedCard.module_id,
            card_type: savedCard.card_type,
            choices: savedCard.choices,
            explanation: savedCard.explanation,
            front: savedCard.front,
            back: savedCard.back,
            front_image_path: null,
            back_image_path: null,
            box: state?.box ?? null,
            next_review_at: null,
            moduleTitle:
              effectiveModules.find((m) => m.id === savedCard.module_id)?.title ?? "My Cards",
          };
        });
      const allPreviewCards = [...baseCards, ...customCards];
      const cardsByKey = new Map(allPreviewCards.map((item) => [item.key, item]));
      const newlyAvailable = allPreviewCards.filter(
        (item) => !syncedPreviewCardKeysRef.current.has(item.key),
      );
      syncedPreviewCardKeysRef.current = new Set(cardsByKey.keys());

      setPreviewCustomCards(customCards);
      setQueue((current) => {
        const retained = current
          .filter((item) => cardsByKey.has(item.key))
          .map((item) => cardsByKey.get(item.key) ?? item);
        const existing = new Set(retained.map((item) => item.key));
        const fresh = newlyAvailable.filter((item) => !existing.has(item.key));
        if (
          !fresh.length &&
          retained.length === current.length &&
          retained.every((item, index) => item === current[index])
        ) {
          return current;
        }
        const due = retained.filter(
          (item) => item.box !== null && item.next_review_at !== null && Date.parse(item.next_review_at) <= Date.now(),
        );
        const rest = retained.filter((item) => !due.includes(item));
        return [...due, ...fresh, ...rest];
      });
    };

    const timer = window.setTimeout(syncPreviewCards, 0);
    return () => window.clearTimeout(timer);
  }, [
    cards,
    effectiveModules,
    isPreviewMode,
    selectedModule,
    selectedModuleSlugOrAll,
    stillLearningOnly,
  ]);

  const card = queue[0] ?? null;
  const previousCardKeyRef = useRef<string | null>(card?.key ?? null);
  const suppressNextSlideRef = useRef(false);
  useEffect(() => {
    const previousKey = previousCardKeyRef.current;
    previousCardKeyRef.current = card?.key ?? null;
    const suppressSlide = suppressNextSlideRef.current;
    suppressNextSlideRef.current = false;
    if (suppressSlide || !previousKey || !card || previousKey === card.key || !flipSoundEnabled || shuffleAnimating) return;
    const player = slideSoundRef.current ?? new Audio("/sounds/challenge/card-slide.ogg");
    slideSoundRef.current = player;
    player.volume = 0.2;
    try {
      player.currentTime = 0;
    } catch {
      // Playback can start once the clip has loaded.
    }
    void player.play().catch(() => {
      // Sound is optional, including when the browser blocks autoplay.
    });
  }, [card, flipSoundEnabled, shuffleAnimating]);
  const sessionTotal = reviewedCount + queue.length;
  const sessionProgress = sessionTotal > 0 ? Math.round((reviewedCount / sessionTotal) * 100) : 0;
  const currentAnswerState =
    answerState.cardKey === card?.key
      ? answerState
      : { ...EMPTY_CARD_ANSWER_STATE, cardKey: card?.key ?? null };
  const { selectedChoice, fillAnswer, feedback: answerFeedback } = currentAnswerState;

  const updateAnswerState = (
    patch: Partial<Omit<CardAnswerState, "cardKey">>,
  ) => {
    setAnswerState((current) => ({
      ...(current.cardKey === card?.key
        ? current
        : { ...EMPTY_CARD_ANSWER_STATE, cardKey: card?.key ?? null }),
      ...patch,
      cardKey: card?.key ?? null,
    }));
  };

  const checkFillBlankAnswer = () => {
    if (!card || !fillAnswer.trim()) return;
    const normalize = (value: string) => value.trim().replace(/\s+/g, " ").toLocaleLowerCase();
    updateAnswerState({ feedback: normalize(fillAnswer) === normalize(card.back) ? "correct" : "incorrect" });
  };

  const flipTimerRef = useRef<number | null>(null);
  const flipRafRef = useRef<number | null>(null);
  const playCardFlipSound = useCallback(() => {
    if (!flipSoundEnabled || typeof window === "undefined") return;
    const player =
      flipSoundRef.current ?? new Audio("/sounds/challenge/question-turn.ogg");
    flipSoundRef.current = player;
    player.volume = 0.2;
    try {
      player.currentTime = 0;
    } catch {
      // Playback will begin once the browser has loaded the short clip.
    }
    void player.play().catch(() => {
      // Sound is optional; never interrupt the flashcard action.
    });
  }, [flipSoundEnabled]);

  const playShuffleSound = useCallback(() => {
    if (!flipSoundEnabled) return;
    const player = shuffleSoundRef.current ?? new Audio("/sounds/challenge/card-shuffle.ogg");
    shuffleSoundRef.current = player;
    if (shuffleSoundTimerRef.current !== null) window.clearTimeout(shuffleSoundTimerRef.current);
    player.onplaying = () => {
      if (shuffleSoundTimerRef.current !== null) window.clearTimeout(shuffleSoundTimerRef.current);
      shuffleSoundTimerRef.current = window.setTimeout(() => {
        player.pause();
        shuffleSoundTimerRef.current = null;
      }, 800);
    };
    player.volume = 0.2;
    try { player.currentTime = 0; } catch { /* The clip can start when loaded. */ }
    void player.play().catch(() => { /* Audio is optional. */ });
  }, [flipSoundEnabled]);

  const triggerPhysicalFlip = useCallback(() => {
    playCardFlipSound();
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
  }, [playCardFlipSound]);

  useEffect(
    () => () => {
      if (flipTimerRef.current) window.clearTimeout(flipTimerRef.current);
      if (flipRafRef.current) window.cancelAnimationFrame(flipRafRef.current);
      flipSoundRef.current?.pause();
      slideSoundRef.current?.pause();
      if (shuffleSoundRef.current) {
        shuffleSoundRef.current.onplaying = null;
        shuffleSoundRef.current.pause();
      }
      if (shuffleSoundTimerRef.current !== null) window.clearTimeout(shuffleSoundTimerRef.current);
      if (shuffleTimerRef.current) window.clearTimeout(shuffleTimerRef.current);
    },
    [],
  );

  const handleReview = useCallback(
    (result: "know" | "learning") => {
      if (!card || pending) return;
      setShuffledCardKey(null);
      setShuffleCardMinHeight(null);
      setMessage(null);

      startTransition(async () => {
        if (isGuest && (card.key_term_id || card.manual_flashcard_id)) {
          const { box: nextBox } = recordGuestFlashcardReview(card.key, result);
          setFlipped(false);
          setAnswerState(EMPTY_CARD_ANSWER_STATE);
          setReviewedCount((n) => n + 1);
          if (result === "know") setKnownCount((n) => n + 1);
          setQueue((prev) => {
            const [first, ...rest] = prev;
            if (!first) return prev;
            if (result === "learning") {
              rest.splice(Math.min(3, rest.length), 0, { ...first, box: nextBox });
            }
            return rest;
          });
          return;
        }
        if (isPreviewMode) {
          const nextBox = recordPreviewFlashcardReview(card.key, result);
          setFlipped(false);
          setAnswerState(EMPTY_CARD_ANSWER_STATE);
          setReviewedCount((n) => n + 1);
          if (result === "know") setKnownCount((n) => n + 1);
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
            : card.manual_flashcard_id
              ? { manualFlashcardId: card.manual_flashcard_id }
              : { personalFlashcardId: card.personal_flashcard_id ?? undefined }),
          result,
        });
        if (!res.ok) {
          setMessage(res.message);
          return;
        }
        setFlipped(false);
        setAnswerState(EMPTY_CARD_ANSWER_STATE);
        setReviewedCount((n) => n + 1);
        if (result === "know") setKnownCount((n) => n + 1);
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
    [card, isGuest, isPreviewMode, pending],
  );

  const handleCreateCustomCard = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMakerError(null);
    const front = makerFront.trim();
    const back = makerType === "multiple_choice" ? selectedCorrectAnswer : makerBack.trim();

    if (!front || !back) {
      setMakerError("Add a prompt and an answer before saving.");
      return;
    }
    if (makerType === "fill_blank" && !/(?:_{3,}|\[blank\])/i.test(front)) {
      setMakerError("Mark the blank with [blank] or at least three underscores.");
      return;
    }
    if (makerType === "multiple_choice") {
      if (makerChoices.length < 2 || makerChoices.length > 6) {
        setMakerError("Add between two and six answer choices.");
        return;
      }
      if (new Set(makerChoices.map((choice) => choice.toLowerCase())).size !== makerChoices.length) {
        setMakerError("Each answer choice must be unique.");
        return;
      }
    }

    const moduleId = makerModuleId === "mine" ? null : makerModuleId;
    const choices = makerType === "multiple_choice" ? makerChoices : [];
    const explanation = makerExplanation.trim() || null;

    startTransition(async () => {
      let created: EnrichedDeckCard;
      if (isPreviewMode) {
        const saved = createPreviewUserFlashcard({
          module_id: moduleId,
          card_type: makerType,
          front,
          back,
          choices,
          explanation,
        });
        created = {
          key: `u:${saved.id}`,
          key_term_id: null,
          manual_flashcard_id: null,
          personal_flashcard_id: saved.id,
          module_id: saved.module_id,
          card_type: saved.card_type,
          choices: saved.choices,
          explanation: saved.explanation,
          front: saved.front,
          back: saved.back,
          front_image_path: null,
          back_image_path: null,
          box: null,
          next_review_at: null,
          moduleTitle: effectiveModules.find((m) => m.id === saved.module_id)?.title ?? "My Cards",
        };
      } else {
        const result = await createUserFlashcard({
          moduleId,
          cardType: makerType,
          front,
          back,
          choices,
          explanation,
        });
        if (!result.ok) {
          setMakerError(result.message);
          return;
        }
        const saved = result.data;
        created = {
          key: `u:${saved.id}`,
          key_term_id: null,
          manual_flashcard_id: null,
          personal_flashcard_id: saved.id,
          module_id: saved.module_id,
          card_type: saved.card_type,
          choices: saved.choices,
          explanation: saved.explanation,
          front: saved.front,
          back: saved.back,
          front_image_path: null,
          back_image_path: null,
          box: null,
          next_review_at: null,
          moduleTitle: effectiveModules.find((m) => m.id === saved.module_id)?.title ?? "My Cards",
        };
      }

      setAnswerState(EMPTY_CARD_ANSWER_STATE);
      setQueue((current) => [created, ...current.filter((item) => item.key !== created.key)]);
      setAwaitingCreatedCardKey(created.key);
      setFlipped(false);
      setMessage(null);
      setMakerOpen(false);
      setMakerFront("");
      setMakerBack("");
      setMakerChoicesText("");
      setMakerExplanation("");
      router.refresh();
    });
  };

  const handleDeleteCurrentCard = () => {
    if (!card?.personal_flashcard_id || pending) return;
    if (!window.confirm("Delete this custom flashcard? This cannot be undone.")) return;
    const id = card.personal_flashcard_id;

    startTransition(async () => {
      setDeletingCardId(id);
      try {
        if (isPreviewMode) {
          if (!deletePreviewUserFlashcard(id)) {
            setMessage("That custom card could not be found.");
            return;
          }
        } else {
          const result = await deleteUserFlashcard({ id });
          if (!result.ok) {
            setMessage(result.message);
            return;
          }
        }
        setAnswerState(EMPTY_CARD_ANSWER_STATE);
        setQueue((current) => current.filter((item) => item.personal_flashcard_id !== id));
        setFlipped(false);
        setMessage(null);
        router.refresh();
      } finally {
        setDeletingCardId(null);
      }
    });
  };

  // Keyboard shortcuts: Space flips physically, 1 = Still learning, 2 = I know this.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        !card ||
        pending ||
        makerOpen ||
        shuffleAnimating ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.repeat
      ) {
        return;
      }
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (
        target?.isContentEditable ||
        target?.closest("input, textarea, select, [contenteditable='true']")
      ) {
        return;
      }

      if (event.code === "Space") {
        if (target?.closest("button, a")) return;
        event.preventDefault();
        triggerPhysicalFlip();
      } else if (event.key === "1") {
        event.preventDefault();
        handleReview("learning");
      } else if (event.key === "2") {
        event.preventDefault();
        handleReview("know");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [card, handleReview, makerOpen, pending, shuffleAnimating, triggerPhysicalFlip]);

  const frontImg = card ? moduleImageUrl(card.front_image_path) : null;
  const backImg = card ? moduleImageUrl(card.back_image_path) : null;

  return (
    <div className="min-h-[calc(100dvh-4rem)] w-full max-w-full overflow-x-clip bg-[#0B220E] px-4 pb-10 pt-5 sm:px-6 sm:py-9 lg:px-8">
      <div className="mx-auto max-w-xl space-y-4">
        {/* TOP LABEL */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F0DF] px-3.5 py-1.5 text-xs font-semibold text-[#0F2E12]">
            <LayoutGrid
              className="h-3.5 w-3.5 text-[#245A1F]"
              strokeWidth={2}
              aria-hidden="true"
            />
            <span>Flashcards</span>
          </span>
          <button
            type="button"
            aria-expanded={makerOpen}
            aria-controls="custom-flashcard-maker"
            onClick={() => {
              if (cardSuccessTimerRef.current) clearTimeout(cardSuccessTimerRef.current);
              setCardCreatedSuccess(false);
              setMakerError(null);
              setMakerOpen((open) => !open);
            }}
            aria-label={
              makerOpen
                ? "Close flashcard maker"
                : cardCreatedSuccess
                  ? "Flashcard created; create another"
                  : "Create flashcard"
            }
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-white/20 bg-[#163B19] px-3.5 py-2 text-xs font-semibold text-[#DCEBCA] transition-all active:scale-[0.98] hover:border-[#A9C78B]/60 hover:bg-[#245A1F] hover:text-white cursor-pointer"
          >
            {cardCreatedSuccess && !makerOpen ? (
              <Check className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
            ) : (
              <Plus
                className={`h-4 w-4 transition-transform duration-300 ease-out ${
                  makerOpen ? "rotate-45" : "rotate-0"
                }`}
                strokeWidth={2.1}
                aria-hidden="true"
              />
            )}
            <span>
              {makerOpen ? "Close maker" : cardCreatedSuccess ? "Flashcard created" : "Create flashcard"}
            </span>
          </button>
        </div>

        {/* DECK HEADER CARD */}
        <div className="rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-6">
          <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div className="min-w-0 flex-1">
              <h1
                title={effectiveDeckTitle}
                className="line-clamp-2 wrap-anywhere text-base font-bold leading-snug text-[#0F2E12] sm:text-lg"
              >
                {effectiveDeckTitle}
              </h1>
              {card?.moduleTitle && effectiveDeckTitle === "All Modules" && (
                <p
                  title={card.moduleTitle}
                  className="mt-0.5 line-clamp-2 wrap-anywhere text-xs font-medium text-[#3F7A2E]"
                >
                  {card.moduleTitle}
                </p>
              )}
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 whitespace-nowrap text-xs font-medium text-[#4b6043] sm:justify-end sm:text-sm">
              <span>{reviewedCount} reviewed</span>
              <span aria-hidden="true" className="text-[#97A97C]">·</span>
              <span>{knownCount} marked known</span>
            </div>
          </div>

          <div
            className="mt-3.5 border-t border-[#EEF3E9] pt-3.5"
            aria-busy={isSwitchingModule}
          >
            <div className="flex items-center gap-2.5">
              <div className="min-w-0 flex-1">
                <AnimatedSelect
                  size="sm"
                  variant="subtle"
                  ariaLabel="Switch flashcard deck"
                  truncateLabel
                  value={selectedModuleSlugOrAll}
                  onChange={(val) => {
                    if (val === selectedModuleSlugOrAll) return;
                    setPendingModuleSlug(val);
                    const sp = new URLSearchParams();
                    sp.set("module", val);
                    if (stillLearningOnly) sp.set("learning", "1");
                    router.push(`/practice/flashcards?${sp.toString()}`);
                  }}
                  options={[
                    { value: "all", label: "All Modules" },
                    { value: "mine", label: "My Flashcards" },
                    ...effectiveModules.map((m) => ({
                      value: m.slug,
                      label: m.title,
                    })),
                  ]}
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  if (flipSoundEnabled) {
                    flipSoundRef.current?.pause();
                    slideSoundRef.current?.pause();
                    shuffleSoundRef.current?.pause();
                    if (shuffleSoundTimerRef.current !== null) window.clearTimeout(shuffleSoundTimerRef.current);
                  }
                  setFlipSoundEnabled((enabled) => !enabled);
                }}
                aria-label={`${flipSoundEnabled ? "Mute" : "Enable"} card sounds`}
                aria-pressed={flipSoundEnabled}
                title={`${flipSoundEnabled ? "Mute" : "Enable"} card sounds`}
                className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[#c7ddb5] bg-[#F8FAF6] px-3 text-xs font-semibold text-[#245A1F] transition-colors hover:border-[#87ab69] hover:bg-[#E6F0DF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F7A2E]"
              >
                {flipSoundEnabled ? (
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">Card sounds {flipSoundEnabled ? "on" : "off"}</span>
              </button>
              <button
                type="button"
                disabled={queue.length < 2 || pending || shuffleAnimating}
                onClick={() => {
                  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                  const shuffled = shuffleCards(queue);
                  setShuffleCardMinHeight(shuffleCardRef.current?.getBoundingClientRect().height ?? null);
                  setShuffledCardKey(shuffled[0]?.key ?? null);
                  if (!reducedMotion) {
                    // The outgoing card starts on top; the new first card settles on top.
                    setShuffleCardsPreview([shuffled[1] ?? queue[1], shuffled[0], queue[0]]);
                    setShuffleAnimating(true);
                    shuffleTimerRef.current = window.setTimeout(() => setShuffleAnimating(false), 1100);
                  }
                  playShuffleSound();
                  suppressNextSlideRef.current = shuffled[0]?.key !== queue[0]?.key;
                  setQueue(shuffled);
                  setFlipped(false);
                  setFlipAnimating(false);
                  setAnswerState(EMPTY_CARD_ANSWER_STATE);
                }}
                aria-label="Shuffle remaining flashcards"
                title="Shuffle remaining flashcards"
                className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[#c7ddb5] bg-[#F8FAF6] px-3 text-xs font-semibold text-[#245A1F] transition-colors hover:border-[#87ab69] hover:bg-[#E6F0DF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F7A2E] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Shuffle</span>
              </button>
            </div>

            <div className="mt-3" aria-label="Flashcard session progress">
              <div className="mb-1.5 flex items-center justify-between gap-3 text-[11px] font-semibold text-[#4b6043]">
                <span>{sessionProgress}% complete</span>
                <span>{queue.length} {queue.length === 1 ? "card" : "cards"} left</span>
              </div>
              <div
                role="progressbar"
                aria-label="Flashcard session progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={sessionProgress}
                aria-valuetext={`${sessionProgress}% complete; ${queue.length} cards left`}
                className="h-2.5 w-full overflow-hidden rounded-full bg-[#E8F1E3]"
              >
                <div
                  className="pq-flashcard-progress h-full rounded-full bg-[#245A1F] transition-[width] duration-500 ease-[var(--pq-ease-out)]"
                  style={{ width: `${sessionProgress}%` }}
                />
              </div>
            </div>

            {isSwitchingModule && (
              <p
                role="status"
                aria-live="polite"
                className="mt-2.5 inline-flex max-w-full items-center gap-2 rounded-lg bg-[#EEF3E9] px-3 py-2 text-xs font-semibold text-[#245A1F]"
              >
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
                <span className="min-w-0 truncate">Loading {pendingModuleTitle} flashcards…</span>
              </p>
            )}
          </div>
        </div>

        <div
          id="custom-flashcard-maker"
          aria-hidden={!makerOpen}
          inert={!makerOpen}
          className={`grid overflow-hidden transition-[grid-template-rows,opacity] duration-300 ease-out ${
            makerOpen ? "grid-rows-[1fr] opacity-100" : "pointer-events-none grid-rows-[0fr] opacity-0"
          }`}
        >
          {isGuest ? (
            <div className="min-h-0 overflow-hidden">
              <GuestPrompt
                title="Personal Flashcards Need an Account"
                message="Create an account or log in to write your own flashcards and keep them on every device. You can still review every module's flashcards as a guest."
              />
            </div>
          ) : (
          <form
            onSubmit={handleCreateCustomCard}
            className={`min-h-0 overflow-hidden rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card transition-transform duration-300 ease-out sm:p-6 ${
              makerOpen ? "translate-y-0 scale-100" : "-translate-y-2 scale-[0.985]"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#0F2E12]">Make a Custom Flashcard</h2>
                <p className="mt-1 text-xs leading-relaxed text-[#606F49]">
                  Private to your account. Choose a format, then add a prompt and answer.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMakerOpen(false)}
                aria-label="Close flashcard maker"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#606F49] transition-[transform,color,background-color] duration-200 hover:rotate-90 hover:bg-[#EEF3E9] hover:text-[#0F2E12] active:scale-90 cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4">
              <span className="mb-2 block text-xs font-semibold text-[#4b6043]">Card Type</span>
              <div role="group" aria-label="Custom flashcard type" className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {PERSONAL_CARD_TYPES.map((type) => (
                  <button
                    key={type.value}
                    type="button"
                    aria-pressed={makerType === type.value}
                    onClick={() => setMakerType(type.value)}
                    className={`flex min-h-11 items-center justify-center rounded-xl border px-3 py-2 text-center text-xs font-semibold transition-all cursor-pointer ${
                      makerType === type.value
                        ? "border-[#3F7A2E] bg-[#EEF3E9] text-[#0F2E12] shadow-2xs"
                        : "border-[#ddead1] bg-white text-[#606F49] hover:border-[#87ab69] hover:bg-[#F8FAF6]"
                    }`}
                  >
                    {type.label}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-[#728359]">
                {PERSONAL_CARD_TYPES.find((type) => type.value === makerType)?.hint}
              </p>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-[#4b6043]">
                Front / Prompt
                <textarea
                  value={makerFront}
                  onChange={(event) => setMakerFront(event.target.value)}
                  maxLength={500}
                  rows={3}
                  placeholder={
                    makerType === "multiple_choice"
                      ? "Ask a question..."
                      : makerType === "fill_blank"
                        ? "The hippocampus is important for [blank]."
                        : "What do you want to remember?"
                  }
                  className="mt-1.5 block min-h-24 w-full resize-y rounded-xl border border-[#c7ddb5] bg-[#FAFDF8] px-3 py-2.5 text-sm font-normal leading-relaxed text-[#0F2E12] placeholder:text-[#606F49] focus:border-[#3F7A2E] focus:outline-none focus:ring-2 focus:ring-[#A9C78B]/35"
                />
              </label>

              {makerType === "multiple_choice" ? (
                <div className="min-w-0 space-y-3">
                  <label className="block text-xs font-semibold text-[#4b6043]">
                    Answer choices <span className="font-normal text-[#728359]">(one per line, 2–6)</span>
                    <textarea
                      value={makerChoicesText}
                      onChange={(event) => {
                        setMakerChoicesText(event.target.value);
                        const firstChoice = event.target.value
                          .split(/\r?\n/)
                          .map((choice) => choice.trim())
                          .find(Boolean);
                        if (firstChoice && !makerChoices.includes(makerBack)) setMakerBack(firstChoice);
                      }}
                      maxLength={1200}
                      rows={3}
                      placeholder={"Encoding\nStorage\nRetrieval"}
                      className="mt-1.5 block min-h-24 w-full resize-y rounded-xl border border-[#c7ddb5] bg-[#FAFDF8] px-3 py-2.5 text-sm font-normal leading-relaxed text-[#0F2E12] placeholder:text-[#606F49] focus:border-[#3F7A2E] focus:outline-none focus:ring-2 focus:ring-[#A9C78B]/35"
                    />
                  </label>
                  {makerChoices.length > 0 && (
                    <AnimatedSelect
                      size="sm"
                      ariaLabel="Correct multiple-choice answer"
                      value={selectedCorrectAnswer}
                      onChange={setMakerBack}
                      options={makerChoices.map((choice) => ({ value: choice, label: choice }))}
                    />
                  )}
                </div>
              ) : (
                <label className="block text-xs font-semibold text-[#4b6043]">
                  Answer / Back
                  <textarea
                    value={makerBack}
                    onChange={(event) => setMakerBack(event.target.value)}
                    maxLength={1000}
                    rows={3}
                    placeholder="Write the answer or explanation..."
                    className="mt-1.5 block min-h-24 w-full resize-y rounded-xl border border-[#c7ddb5] bg-[#FAFDF8] px-3 py-2.5 text-sm font-normal leading-relaxed text-[#0F2E12] placeholder:text-[#606F49] focus:border-[#3F7A2E] focus:outline-none focus:ring-2 focus:ring-[#A9C78B]/35"
                  />
                </label>
              )}
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block min-w-0 text-xs font-semibold text-[#4b6043]">
                Extra notes <span className="font-normal text-[#728359]">(optional)</span>
                <textarea
                  value={makerExplanation}
                  onChange={(event) => setMakerExplanation(event.target.value)}
                  maxLength={1000}
                  rows={2}
                  placeholder="Add a memory aid or short explanation..."
                  className="mt-1.5 block min-h-20 w-full resize-y rounded-xl border border-[#c7ddb5] bg-[#FAFDF8] px-3 py-2.5 text-sm font-normal leading-relaxed text-[#0F2E12] placeholder:text-[#606F49] focus:border-[#3F7A2E] focus:outline-none focus:ring-2 focus:ring-[#A9C78B]/35"
                />
              </label>
              <div className="min-w-0">
                <label className="mb-1.5 block text-xs font-semibold text-[#4b6043]">
                  Keep It In
                </label>
                <AnimatedSelect
                  size="sm"
                  ariaLabel="Choose a deck for this custom flashcard"
                  truncateLabel
                  value={makerModuleId}
                  onChange={setMakerModuleId}
                  options={[
                    { value: "mine", label: "My Flashcards" },
                    ...effectiveModules.map((module) => ({ value: module.id, label: module.title })),
                  ]}
                />
                <p className="mt-1.5 text-[11px] leading-relaxed text-[#728359]">
                  Add it to My Flashcards or organize it under one module.
                </p>
              </div>
            </div>

            {makerError && (
              <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                {makerError}
              </p>
            )}

            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setMakerOpen(false)}
                className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[#c7ddb5] px-4 py-2 text-xs font-semibold text-[#245A1F] transition-all duration-200 hover:-translate-y-px hover:bg-[#F8FAF6] active:scale-[0.98] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={pending}
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#245A1F] px-4 py-2 text-xs font-semibold text-white transition-all hover:bg-[#3F7A2E] disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer"
              >
                {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
                <span>{pending ? "Saving…" : "Save flashcard"}</span>
              </button>
            </div>
          </form>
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
        {pending && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-medium text-white"
          >
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" strokeWidth={2} aria-hidden="true" />
            <span>Updating flashcards…</span>
          </div>
        )}

        {/* MAIN 3D PHYSICAL FLIP CARD OR COMPLETION STATE */}
        {!card ? (
          <div className="rounded-3xl border border-[#ddead1] bg-white p-8 text-center shadow-card">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF3E9] text-[#245A1F]">
              <CheckCircle2 className="h-7 w-7" strokeWidth={2} aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-xl font-bold text-[#0F2E12]">
              {cards.length === 0 && previewCustomCards.length === 0
                ? "No flashcards here yet"
                : "Deck Complete!"}
            </h2>
            <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-[#606F49] sm:text-sm">
              {cards.length === 0 && previewCustomCards.length === 0
                ? "Make a basic, multiple-choice, or fill-in-the-blank card to start your own review deck."
                : `You completed ${reviewedCount} ${reviewedCount === 1 ? "review" : "reviews"} and marked ${knownCount} ${knownCount === 1 ? "card" : "cards"} known.`}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {cards.length > 0 || previewCustomCards.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setQueue([...cards, ...previewCustomCards]);
                    setAnswerState(EMPTY_CARD_ANSWER_STATE);
                    setReviewedCount(0);
                    setKnownCount(0);
                    setFlipped(false);
                  }}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#245A1F] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#3F7A2E] sm:text-sm cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                  <span>Study Again</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setMakerOpen(true)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#245A1F] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#3F7A2E] sm:text-sm cursor-pointer"
                >
                  <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                  <span>Create a Flashcard</span>
                </button>
              )}
              <Link
                href="/practice"
                className="inline-flex min-h-11 items-center rounded-xl border border-[#c7ddb5] bg-white px-5 py-2.5 text-xs font-semibold text-[#0F2E12] transition-colors hover:bg-[#EEF3E9] sm:text-sm cursor-pointer"
              >
                Back to Practice
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {card.personal_flashcard_id && (
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/12 bg-[#123317] px-3.5 py-2.5 text-xs text-[#DCEBCA]">
                <span className="font-medium">Your Private Custom Card</span>
                <button
                  type="button"
                  disabled={pending || shuffleAnimating}
                  aria-busy={deletingCardId === card.personal_flashcard_id}
                  onClick={handleDeleteCurrentCard}
                  className="inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2.5 py-1 font-semibold text-red-300 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-55 cursor-pointer"
                >
                  {deletingCardId === card.personal_flashcard_id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2} aria-hidden="true" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                  )}
                  <span>Delete</span>
                </button>
              </div>
            )}
            <div ref={shuffleCardRef} className="pq-flashcard-shuffle" data-shuffling={shuffleAnimating ? "true" : "false"}>
              {shuffleAnimating && (
                <div className="pq-shuffle-scene" aria-hidden="true">
                  <div className="pq-shuffle-deck">
                    {shuffleCardsPreview.map((previewCard, index) => {
                      const image = moduleImageUrl(previewCard.front_image_path);
                      return (
                        <div
                          key={`${index}-${previewCard.key}`}
                          className={`pq-shuffle-layer pq-flip-card-face pq-flip-card-front pq-shuffle-layer-${["back", "middle", "front"][index]} flex flex-col items-center justify-between rounded-3xl border border-[#95bb72]/75 p-6 text-center sm:p-10`}
                        >
                          <div className="pq-flashcard-front-heading flex w-full items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#1E4D1B] sm:text-xs">
                            <span>{formatCardType(previewCard.card_type).toUpperCase()} · FRONT</span>
                            {previewCard.box ? (
                              <span className="pq-flashcard-front-badge rounded-full bg-[#0F2E12]/12 px-2.5 py-0.5 text-[10.5px] font-semibold tracking-normal text-[#0F2E12]">Box {previewCard.box}</span>
                            ) : <Sparkles className="pq-flashcard-front-icon h-3.5 w-3.5 text-[#245A1F]" aria-hidden="true" />}
                          </div>
                          <div className="my-auto w-full max-w-md overflow-hidden py-4">
                            <p className="pq-flashcard-front-prompt break-words text-2xl font-bold leading-snug text-[#0F2E12] sm:text-3xl">
                              {previewCard.card_type === "fill_blank" ? renderFillBlankPrompt(previewCard.front) : previewCard.front}
                            </p>
                            {previewCard.card_type === "multiple_choice" && previewCard.choices.length > 0 && (
                              <ol className="mt-5 space-y-2 text-left">
                                {previewCard.choices.map((choice, choiceIndex) => (
                                  <li key={`${choiceIndex}-${choice}`} className="pq-flashcard-choice flex min-h-11 items-start gap-2.5 rounded-xl border border-[#c7ddb5]/80 bg-white/70 px-3 py-2 text-sm font-medium text-[#274326]">
                                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#245A1F] text-[10px] font-bold text-white">{String.fromCharCode(65 + choiceIndex)}</span>
                                    <span className="pq-flashcard-choice-label flex-1 break-words">{choice}</span>
                                  </li>
                                ))}
                              </ol>
                            )}
                            {previewCard.card_type === "fill_blank" && (
                              <div className="mt-5 space-y-2.5 text-left">
                                <div className="pq-flashcard-fill-answer flex min-h-11 w-full items-center rounded-xl border border-[#c7ddb5] bg-white/75 px-3.5 py-2 text-sm font-medium text-[#606F49]">Type the missing word…</div>
                                <div className="pq-flashcard-check-answer inline-flex min-h-9 items-center rounded-lg border border-[#87ab69] bg-white/70 px-3 py-1.5 text-xs font-semibold text-[#245A1F]">Check Answer</div>
                              </div>
                            )}
                            {image && (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img src={image} alt="" className="mx-auto mt-4 max-h-40 rounded-xl object-contain" />
                            )}
                          </div>
                          <span className="pq-flashcard-face-secondary-action inline-flex min-h-9 items-center rounded-lg px-3 py-1.5 text-xs font-semibold text-[#2F4B28] underline decoration-dotted underline-offset-4 sm:text-sm">Reveal Answer</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              <div inert={shuffleAnimating}>
            <AnimatedContentSwap swapKey={card.key} direction="forward" className={card.key === shuffledCardKey ? "pq-shuffle-no-swap" : ""}>
              <div className="pq-flip-stage">
                <div
                  role="group"
                  aria-label={`Flashcard prompt: ${card.front}`}
                  data-flipped={flipped ? "true" : "false"}
                  data-flipping={flipAnimating ? "true" : "false"}
                  className="pq-flip-card-inner w-full rounded-3xl text-center"
                >
                  {/* FRONT PHYSICAL FACE */}
                  <div
                    aria-hidden={flipped}
                    style={card.key === shuffledCardKey && shuffleCardMinHeight !== null ? { minHeight: shuffleCardMinHeight } : undefined}
                    className="pq-flip-card-face pq-flip-card-front flex min-h-[320px] w-full flex-col items-center justify-between rounded-3xl border border-[#95bb72]/75 p-6 shadow-card sm:min-h-[370px] sm:p-10"
                  >
                    <div className="pq-flashcard-front-heading flex w-full items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#1E4D1B] sm:text-xs">
                      <span>{formatCardType(card.card_type).toUpperCase()} · FRONT</span>
                      {card.box ? (
                        <span className="pq-flashcard-front-badge rounded-full bg-[#0F2E12]/12 px-2.5 py-0.5 text-[10.5px] font-semibold tracking-normal text-[#0F2E12]">
                          Box {card.box}
                        </span>
                      ) : (
                        <Sparkles
                          className="pq-flashcard-front-icon h-3.5 w-3.5 text-[#245A1F]"
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                      )}
                    </div>

                    <div className="my-auto w-full max-w-md py-4">
                      <p className="pq-flashcard-front-prompt break-words text-2xl font-bold leading-snug text-[#0F2E12] sm:text-3xl">
                        {card.card_type === "fill_blank"
                          ? renderFillBlankPrompt(card.front)
                          : card.front}
                      </p>

                      {card.card_type === "multiple_choice" && card.choices.length > 0 && (
                        <ol className="mt-5 space-y-2 text-left">
                          {card.choices.map((choice, index) => {
                            const isCorrect =
                              choice.trim().toLocaleLowerCase() === card.back.trim().toLocaleLowerCase();
                            const isSelected = selectedChoice === choice;
                            const showCorrect = Boolean(selectedChoice) && isCorrect;
                            return (
                              <li key={`${index}-${choice}`}>
                                <button
                                  type="button"
                                  disabled={pending || flipped}
                                  data-selected={isSelected ? "true" : "false"}
                                  data-correct={isCorrect ? "true" : "false"}
                                  data-show-correct={showCorrect ? "true" : "false"}
                                  onClick={() => {
                                    updateAnswerState({
                                      selectedChoice: choice,
                                      feedback: isCorrect ? "correct" : "incorrect",
                                    });
                                  }}
                                  className={`pq-flashcard-choice flex min-h-11 w-full items-start gap-2.5 rounded-xl border px-3 py-2 text-left text-sm font-medium transition-all disabled:cursor-not-allowed disabled:opacity-75 cursor-pointer ${
                                    isSelected && isCorrect
                                      ? "border-[#3F7A2E] bg-[#E6F0DF] text-[#0F2E12]"
                                      : isSelected
                                        ? "border-amber-400 bg-amber-50 text-amber-950"
                                        : showCorrect
                                          ? "border-[#87ab69] bg-[#EEF3E9] text-[#0F2E12]"
                                          : "border-[#c7ddb5]/80 bg-white/70 text-[#274326] hover:border-[#87ab69] hover:bg-white"
                                  }`}
                                >
                                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#245A1F] text-[10px] font-bold text-white">
                                    {String.fromCharCode(65 + index)}
                                  </span>
                                  <span className="pq-flashcard-choice-label flex-1 break-words">{choice}</span>
                                  {(isSelected || showCorrect) && isCorrect && (
                                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#245A1F]" aria-hidden="true" />
                                  )}
                                </button>
                              </li>
                            );
                          })}
                        </ol>
                      )}

                      {card.card_type === "multiple_choice" && answerFeedback && (
                        <p
                          role="status"
                          className={`pq-flashcard-feedback mt-3 inline-flex rounded-lg bg-white/90 px-2.5 py-1.5 text-left text-xs font-semibold ${
                            answerFeedback === "correct" ? "text-[#245A1F]" : "text-amber-800"
                          }`}
                        >
                          {answerFeedback === "correct" ? "Correct — nice recall!" : "Not quite. Try another option or reveal the answer."}
                        </p>
                      )}

                      {card.card_type === "fill_blank" && (
                        <div className="mt-5 space-y-2.5 text-left">
                          <label htmlFor={`fill-blank-${card.key}`} className="sr-only">
                            Type the missing word
                          </label>
                          <input
                            id={`fill-blank-${card.key}`}
                            type="text"
                            autoComplete="off"
                            value={fillAnswer}
                            disabled={pending || flipped}
                            onChange={(event) => {
                              updateAnswerState({ fillAnswer: event.target.value, feedback: null });
                            }}
                            onKeyDown={(event) => {
                              if (event.key === "Enter") {
                                event.preventDefault();
                                checkFillBlankAnswer();
                              }
                            }}
                            placeholder="Type the missing word…"
                            className="pq-flashcard-fill-answer min-h-11 w-full rounded-xl border border-[#c7ddb5] bg-white/75 px-3.5 py-2 text-sm font-medium text-[#0F2E12] placeholder:text-[#606F49] focus:border-[#3F7A2E] focus:outline-none focus:ring-2 focus:ring-[#A9C78B]/35"
                          />
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={pending || flipped || !fillAnswer.trim()}
                              onClick={checkFillBlankAnswer}
                              className="pq-flashcard-check-answer inline-flex min-h-9 items-center justify-center rounded-lg border border-[#87ab69] bg-white/70 px-3 py-1.5 text-xs font-semibold text-[#245A1F] transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                            >
                              Check Answer
                            </button>
                            {answerFeedback && (
                              <span
                                role="status"
                                className={`pq-flashcard-feedback inline-flex rounded-lg bg-white/90 px-2.5 py-1.5 text-xs font-semibold ${
                                  answerFeedback === "correct" ? "text-[#245A1F]" : "text-amber-800"
                                }`}
                              >
                                {answerFeedback === "correct" ? "Correct — nice recall!" : "Not quite. Try again or reveal the answer."}
                              </span>
                            )}
                          </div>
                        </div>
                      )}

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

                    <button
                      type="button"
                      disabled={flipped}
                      onClick={triggerPhysicalFlip}
                      aria-label="Reveal flashcard answer"
                      className="pq-flashcard-face-secondary-action inline-flex min-h-9 items-center rounded-lg px-3 py-1.5 text-xs font-semibold text-[#2F4B28] underline decoration-dotted underline-offset-4 transition-colors hover:text-[#0F2E12] disabled:cursor-not-allowed sm:text-sm cursor-pointer"
                    >
                      Reveal Answer
                    </button>
                  </div>

                  {/* BACK PHYSICAL FACE */}
                  <div
                    aria-hidden={!flipped}
                    style={card.key === shuffledCardKey && shuffleCardMinHeight !== null ? { minHeight: shuffleCardMinHeight } : undefined}
                    className="pq-flip-card-face pq-flip-card-back flex min-h-[320px] w-full flex-col items-center justify-between rounded-3xl border border-[#b3cf99] p-6 shadow-card sm:min-h-[370px] sm:p-10"
                  >
                    <div className="flex w-full items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#245A1F] sm:text-xs">
                      <span>ANSWER · {formatCardType(card.card_type).toUpperCase()}</span>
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
                      {card.explanation && (
                        <p className="pq-flashcard-explanation mt-3 rounded-xl bg-white/65 px-3 py-2 text-xs leading-relaxed text-[#4b6043] sm:text-sm">
                          {card.explanation}
                        </p>
                      )}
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

                    <button
                      type="button"
                      disabled={!flipped}
                      onClick={triggerPhysicalFlip}
                      aria-label="Hide answer and flip the card back"
                      className="pq-flashcard-face-secondary-action inline-flex min-h-9 items-center rounded-lg px-3 py-1.5 text-xs font-semibold text-[#3B5233] underline decoration-dotted underline-offset-4 transition-colors hover:text-[#0F2E12] disabled:cursor-not-allowed sm:text-sm cursor-pointer"
                    >
                      Hide Answer
                    </button>
                  </div>
                </div>
              </div>
            </AnimatedContentSwap>
              </div>
            </div>

            {/* DUAL ACTION ROW: "Still learning" | "I know this" */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={pending || shuffleAnimating}
                onClick={() => handleReview("learning")}
                className="pq-flashcard-action pq-flashcard-action-learning inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-[#3F7A2E]/75 bg-[#0F2E12] px-4 py-3 text-xs font-semibold text-white transition-all active:scale-[0.98] hover:border-[#87ab69] hover:bg-[#163B19] hover:text-white disabled:opacity-50 sm:text-sm cursor-pointer"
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
                disabled={pending || shuffleAnimating}
                onClick={() => handleReview("know")}
                className="pq-flashcard-action pq-flashcard-action-known inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[#1E4D1B] px-4 py-3 text-xs font-semibold text-white transition-all active:scale-[0.98] hover:bg-[#245A1F] disabled:opacity-50 sm:text-sm cursor-pointer"
              >
                {pending ? (
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Check className="h-4 w-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                )}
                <span>I Know This</span>
              </button>
            </div>
            <p className="hidden px-1 pt-1 text-center text-[11px] font-medium text-[#DCEBCA] sm:block">
              Shortcuts: <kbd className="rounded-md border border-white/20 bg-white/10 px-1.5 py-0.5 font-semibold text-white">Space</kbd> flip · <kbd className="rounded-md border border-white/20 bg-white/10 px-1.5 py-0.5 font-semibold text-white">1</kbd> still learning · <kbd className="rounded-md border border-white/20 bg-white/10 px-1.5 py-0.5 font-semibold text-white">2</kbd> know
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

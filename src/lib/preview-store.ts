// Client-safe local preview store used ONLY when `isPreviewMode === true`
// (sandbox without Supabase `.env.local`). Uses the real quiz & grading engine.

import type { UploadedOriginalFormat } from "@/lib/content/original-format";
import type { DocNode } from "@/lib/content/schema";
import { gradeAnswer } from "@/lib/quiz/grade";
import { buildPool } from "@/lib/quiz/pool";
import { challengeScore, practiceScore, type ChallengeBreakdown } from "@/lib/quiz/score";
import { selectAndGenerate } from "@/lib/quiz/select";
import type { PoolTerm } from "@/lib/quiz/types";
import type { Choice, DifficultyLevel, ExamPeriod, QuestionType } from "@/types/db";
import type { UserFlashcardType } from "@/lib/flashcards/leitner";

export type PreviewStoredItem = {
  id: string;
  position: number;
  type: QuestionType;
  moduleTitle: string;
  moduleSlug: string;
  section_id: string | null;
  key_term_id: string | null;
  prompt: string;
  prompt_image_path: string | null;
  choices: Choice[] | null;
  correct_answer: string;
  accepted_answers: string[];
  explanation: string | null;
  given_answer: string | null;
  is_correct: boolean | null;
};

export type PreviewStoredAttempt = {
  id: string;
  mode: "practice" | "weak_spots" | "challenge";
  status: "in_progress" | "finished";
  challenge_id: string | null;
  challenge_title: string | null;
  module_ids: string[];
  question_types: QuestionType[];
  question_count: number;
  correct_count: number;
  score: number;
  time_limit_seconds: number | null;
  started_at: string;
  finished_at: string | null;
  duration_ms: number | null;
  items: PreviewStoredItem[];
};

export type PreviewFlashcardState = Record<
  string,
  { box: number; review_count: number; last_reviewed_at: string }
>;

export type PreviewProfileOverrides = {
  display_name?: string;
  username?: string;
  course?: string | null;
  year_level?: number | null;
  section?: string | null;
  avatar_url?: string | null;
};

const ATTEMPTS_KEY = "pq:preview:attempts:v1";
const FLASHCARDS_KEY = "pq:preview:flashcards:v1";
const USER_FLASHCARDS_KEY = "pq:preview:user-flashcards:v1";
const PROFILE_KEY = "pq:preview:profile:v1";
const UPLOADED_MODULES_KEY = "pq:preview:uploaded-modules:v1";

export const PREVIEW_USER_FLASHCARDS_MUTATED_EVENT = "pq-preview-user-flashcards-mutated";

export type PreviewUploadedModule = {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  subjectName: string;
  categoryName: string;
  difficulty: DifficultyLevel | null;
  year_levels: number[];
  exam_periods: ExamPeriod[];
  authors: string[];
  tags: string[];
  status: "draft" | "published";
  doc: DocNode;
  sections: {
    id: string;
    position: number;
    title: string | null;
    content: DocNode;
  }[];
  terms: {
    id: string;
    section_id: string;
    term: string;
    normalized: string;
    definition: string | null;
    sentence: string | null;
  }[];
  /** Preserved original uploaded document representation for the Original Format iframe panel */
  originalFormat?: UploadedOriginalFormat;
  created_at: string;
};

function safeReadJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

export function getPreviewAttempts(): PreviewStoredAttempt[] {
  return safeReadJson<PreviewStoredAttempt[]>(ATTEMPTS_KEY, []);
}

export function getPreviewAttemptById(id: string): PreviewStoredAttempt | null {
  return getPreviewAttempts().find((a) => a.id === id) ?? null;
}

export function createPreviewAttempt(opts: {
  mode: "practice" | "weak_spots" | "challenge";
  moduleIds: string[];
  types: QuestionType[];
  count: number;
  terms: (PoolTerm & { moduleTitle: string; moduleSlug: string })[];
  timeLimitSeconds?: number | null;
  challengeId?: string | null;
  challengeTitle?: string | null;
  onlyTermIds?: Set<string>;
}): { ok: true; attemptId: string } | { ok: false; message: string } {
  const activeModules = Array.from(new Set(opts.moduleIds)).map((id) => ({
    id,
    question_mix: "auto_and_manual" as const,
  }));
  const scopedTerms = opts.terms.filter((t) => opts.moduleIds.includes(t.module_id));

  const { candidates, index } = buildPool({
    modules: activeModules,
    terms: scopedTerms,
    manualQuestions: [],
    types: opts.types,
    onlyTermIds: opts.onlyTermIds,
  });

  if (candidates.length === 0) {
    return {
      ok: false,
      message:
        opts.mode === "weak_spots"
          ? "No weak spots to revisit right now — great work!"
          : "Select at least one module and question type with available terms.",
    };
  }

  let generated;
  try {
    generated = selectAndGenerate(candidates, index, opts.types, opts.count);
  } catch {
    // If fewer than MIN_POOL (e.g. 1–4 weak spots), still allow a focused mini-drill in preview
    const fallbackTerms = opts.onlyTermIds
      ? scopedTerms.filter((t) => opts.onlyTermIds?.has(t.id))
      : scopedTerms;
    if (fallbackTerms.length === 0) {
      return { ok: false, message: "Not enough terms available for a quiz." };
    }
    const { candidates: allCand, index: allIdx } = buildPool({
      modules: activeModules,
      terms: scopedTerms,
      manualQuestions: [],
      types: opts.types,
    });
    generated = selectAndGenerate(allCand, allIdx, opts.types, Math.max(5, opts.count));
  }

  const termLookup = new Map(opts.terms.map((t) => [t.id, t]));
  const attemptId = `preview-${crypto.randomUUID()}`;
  const startedAt = new Date().toISOString();

  const items: PreviewStoredItem[] = generated.map((g, idx) => {
    const meta = g.key_term_id ? termLookup.get(g.key_term_id) : undefined;
    return {
      id: `${attemptId}-item-${idx + 1}`,
      position: idx + 1,
      type: g.type,
      moduleTitle: meta?.moduleTitle ?? "Psychology Module",
      moduleSlug: meta?.moduleSlug ?? "theories-of-personality",
      section_id: g.section_id,
      key_term_id: g.key_term_id,
      prompt: g.prompt,
      prompt_image_path: g.prompt_image_path,
      choices: g.choices,
      correct_answer: g.correct_answer,
      accepted_answers: g.accepted_answers,
      explanation: g.explanation,
      given_answer: null,
      is_correct: null,
    };
  });

  const attempt: PreviewStoredAttempt = {
    id: attemptId,
    mode: opts.mode,
    status: "in_progress",
    challenge_id: opts.challengeId ?? null,
    challenge_title: opts.challengeTitle ?? null,
    module_ids: opts.moduleIds,
    question_types: opts.types,
    question_count: items.length,
    correct_count: 0,
    score: 0,
    time_limit_seconds: opts.timeLimitSeconds ?? null,
    started_at: startedAt,
    finished_at: null,
    duration_ms: null,
    items,
  };

  const list = getPreviewAttempts();
  safeWriteJson(ATTEMPTS_KEY, [attempt, ...list].slice(0, 50));
  return { ok: true, attemptId };
}

export function submitPreviewAnswer(opts: {
  attemptId: string;
  itemId: string;
  answer: string;
}):
  | {
      ok: true;
      mode: "practice" | "challenge";
      feedback?: {
        isCorrect: boolean;
        correctAnswer: string;
        correctChoiceId: string | null;
        explanation: string | null;
      };
    }
  | { ok: false; message: string } {
  const list = getPreviewAttempts();
  const idx = list.findIndex((a) => a.id === opts.attemptId);
  if (idx === -1) return { ok: false, message: "Quiz attempt not found." };
  const attempt = list[idx];
  if (attempt.status !== "in_progress") {
    return { ok: false, message: "This quiz has already finished." };
  }

  const itemIdx = attempt.items.findIndex((i) => i.id === opts.itemId);
  if (itemIdx === -1) return { ok: false, message: "Question not found." };
  const item = attempt.items[itemIdx];

  const trimmed = opts.answer.trim();
  const isCorrect = gradeAnswer(
    item.type,
    trimmed,
    item.correct_answer,
    item.accepted_answers,
  );

  const updatedItem: PreviewStoredItem = {
    ...item,
    given_answer: trimmed || null,
    is_correct: isCorrect,
  };
  const updatedItems = [...attempt.items];
  updatedItems[itemIdx] = updatedItem;

  const updatedAttempt: PreviewStoredAttempt = {
    ...attempt,
    items: updatedItems,
  };
  const nextList = [...list];
  nextList[idx] = updatedAttempt;
  safeWriteJson(ATTEMPTS_KEY, nextList);

  if (attempt.mode === "challenge") {
    return { ok: true, mode: "challenge" };
  }

  const correctText =
    item.type === "multiple_choice"
      ? (item.choices?.find((c) => c.id === item.correct_answer)?.text ??
        item.correct_answer)
      : item.type === "true_false"
        ? item.correct_answer === "true"
          ? "True"
          : "False"
        : item.correct_answer;

  return {
    ok: true,
    mode: "practice",
    feedback: {
      isCorrect,
      correctAnswer: correctText,
      correctChoiceId: item.type === "multiple_choice" ? item.correct_answer : null,
      explanation: item.explanation,
    },
  };
}

export function finishPreviewAttempt(attemptId: string): PreviewStoredAttempt | null {
  const list = getPreviewAttempts();
  const idx = list.findIndex((a) => a.id === attemptId);
  if (idx === -1) return null;
  const attempt = list[idx];
  if (attempt.status === "finished") return attempt;

  const nowIso = new Date().toISOString();
  const rawDuration = Math.max(1_000, Date.parse(nowIso) - Date.parse(attempt.started_at));
  const durationMs = attempt.time_limit_seconds
    ? Math.min(rawDuration, attempt.time_limit_seconds * 1000)
    : rawDuration;

  const finalizedItems = attempt.items.map((i) =>
    i.is_correct === null ? { ...i, is_correct: false } : i,
  );
  const correctCount = finalizedItems.filter((i) => i.is_correct === true).length;

  let score = practiceScore(correctCount);
  if (attempt.mode === "challenge" && attempt.time_limit_seconds) {
    score = challengeScore(
      correctCount,
      durationMs,
      attempt.time_limit_seconds,
      attempt.question_count,
    ).score;
  }

  const finished: PreviewStoredAttempt = {
    ...attempt,
    status: "finished",
    correct_count: correctCount,
    score,
    finished_at: nowIso,
    duration_ms: durationMs,
    items: finalizedItems,
  };
  const nextList = [...list];
  nextList[idx] = finished;
  safeWriteJson(ATTEMPTS_KEY, nextList);
  return finished;
}

export function getPreviewBreakdown(
  attempt: PreviewStoredAttempt,
): ChallengeBreakdown | null {
  if (attempt.mode !== "challenge" || !attempt.time_limit_seconds) return null;
  return challengeScore(
    attempt.correct_count,
    attempt.duration_ms ?? 0,
    attempt.time_limit_seconds,
    attempt.question_count,
  );
}

/** Compute weak terms (most recent answer was wrong) from finished preview attempts. */
export function getPreviewWeakTerms(
  allTerms: { id: string; term: string; module_id: string; moduleTitle: string }[],
): { key_term_id: string; label: string; module_id: string; moduleTitle: string; misses: number }[] {
  const attempts = getPreviewAttempts().filter((a) => a.status === "finished");
  // Process oldest to newest so a later correct answer removes the term from weak spots!
  const chronological = [...attempts].reverse();
  const state = new Map<string, { missed: boolean; misses: number }>();

  for (const att of chronological) {
    for (const item of att.items) {
      if (!item.key_term_id) continue;
      const prev = state.get(item.key_term_id) ?? { missed: false, misses: 0 };
      if (item.is_correct) {
        state.set(item.key_term_id, { missed: false, misses: prev.misses });
      } else {
        state.set(item.key_term_id, { missed: true, misses: prev.misses + 1 });
      }
    }
  }

  const termMap = new Map(allTerms.map((t) => [t.id, t]));
  const out: {
    key_term_id: string;
    label: string;
    module_id: string;
    moduleTitle: string;
    misses: number;
  }[] = [];

  for (const [termId, info] of state.entries()) {
    if (!info.missed) continue;
    const meta = termMap.get(termId);
    if (!meta) continue;
    out.push({
      key_term_id: termId,
      label: meta.term,
      module_id: meta.module_id,
      moduleTitle: meta.moduleTitle,
      misses: info.misses,
    });
  }

  return out.sort((a, b) => b.misses - a.misses);
}

export function getPreviewFlashcardState(): PreviewFlashcardState {
  return safeReadJson<PreviewFlashcardState>(FLASHCARDS_KEY, {});
}

export type PreviewUserFlashcard = {
  id: string;
  module_id: string | null;
  card_type: UserFlashcardType;
  front: string;
  back: string;
  choices: string[];
  explanation: string | null;
  created_at: string;
};

export function getPreviewUserFlashcards(): PreviewUserFlashcard[] {
  return safeReadJson<PreviewUserFlashcard[]>(USER_FLASHCARDS_KEY, []);
}

export function createPreviewUserFlashcard(
  input: Omit<PreviewUserFlashcard, "id" | "created_at">,
): PreviewUserFlashcard {
  const card: PreviewUserFlashcard = {
    ...input,
    id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
  };
  safeWriteJson(USER_FLASHCARDS_KEY, [card, ...getPreviewUserFlashcards()]);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(PREVIEW_USER_FLASHCARDS_MUTATED_EVENT));
  }
  return card;
}

export function deletePreviewUserFlashcard(id: string): boolean {
  const current = getPreviewUserFlashcards();
  const next = current.filter((card) => card.id !== id);
  if (next.length === current.length) return false;
  safeWriteJson(USER_FLASHCARDS_KEY, next);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(PREVIEW_USER_FLASHCARDS_MUTATED_EVENT));
  }
  return true;
}

export function recordPreviewFlashcardReview(
  key: string,
  result: "know" | "learning",
) {
  const current = getPreviewFlashcardState();
  const prev = current[key];
  const nextBox = result === "know" ? Math.min(5, (prev?.box ?? 1) + 1) : 1;
  current[key] = {
    box: nextBox,
    review_count: (prev?.review_count ?? 0) + 1,
    last_reviewed_at: new Date().toISOString(),
  };
  safeWriteJson(FLASHCARDS_KEY, current);
  return nextBox;
}

export const PROFILE_UPDATED_EVENT = "pq-profile-updated";

export function emitProfileUpdated(patch: PreviewProfileOverrides) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<PreviewProfileOverrides>(PROFILE_UPDATED_EVENT, {
      detail: patch,
    }),
  );
}

export function getPreviewProfileOverrides(): PreviewProfileOverrides {
  return safeReadJson<PreviewProfileOverrides>(PROFILE_KEY, {});
}

export function savePreviewProfileOverrides(patch: PreviewProfileOverrides) {
  const next = { ...getPreviewProfileOverrides(), ...patch };
  safeWriteJson(PROFILE_KEY, next);
  emitProfileUpdated(next);
  return next;
}

export function exportPreviewDataJson(baseProfile: Record<string, unknown>) {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      profile: { ...baseProfile, ...getPreviewProfileOverrides() },
      attempts: getPreviewAttempts(),
      flashcardProgress: getPreviewFlashcardState(),
    },
    null,
    2,
  );
}

export function clearPreviewProgress() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(ATTEMPTS_KEY);
  window.localStorage.removeItem(FLASHCARDS_KEY);
}

export function getPreviewUploadedModules(): PreviewUploadedModule[] {
  return safeReadJson<PreviewUploadedModule[]>(UPLOADED_MODULES_KEY, []);
}

export function savePreviewUploadedModule(mod: PreviewUploadedModule) {
  const existing = getPreviewUploadedModules().filter(
    (m) => m.id !== mod.id && m.slug !== mod.slug,
  );
  // Strip >2MB inline pdfDataUrl/srcDoc from localStorage copy (stored via IndexedDB in original-format.ts)
  const approxOrigSize =
    (mod.originalFormat?.pdfDataUrl?.length ?? 0) +
    (mod.originalFormat?.srcDoc?.length ?? 0);
  const storableMod: PreviewUploadedModule =
    approxOrigSize > 2_000_000 && mod.originalFormat
      ? {
          ...mod,
          originalFormat: {
            fileName: mod.originalFormat.fileName,
            kind: mod.originalFormat.kind,
          },
        }
      : mod;

  const next = [storableMod, ...existing];
  safeWriteJson(UPLOADED_MODULES_KEY, next);
  return mod;
}

export function updatePreviewUploadedModuleContent(
  idOrSlug: string,
  patch: {
    doc: DocNode;
    sections: PreviewUploadedModule["sections"];
    terms: PreviewUploadedModule["terms"];
    subtitle?: string | null;
  },
): PreviewUploadedModule | null {
  let updatedItem: PreviewUploadedModule | null = null;
  const next = getPreviewUploadedModules().map((m) => {
    if (m.id === idOrSlug || m.slug === idOrSlug) {
      updatedItem = {
        ...m,
        doc: patch.doc,
        sections: patch.sections,
        terms: patch.terms,
        ...(patch.subtitle !== undefined ? { subtitle: patch.subtitle } : {}),
      };
      return updatedItem;
    }
    return m;
  });
  if (updatedItem) {
    safeWriteJson(UPLOADED_MODULES_KEY, next);
  }
  return updatedItem;
}

export const MODULES_MUTATED_EVENT = "pq-modules-mutated";

export function emitModulesMutated() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(MODULES_MUTATED_EVENT));
}

const MODULE_MUTATIONS_KEY = "pq:preview:module-mutations:v1";

export type PreviewModuleEditPatch = {
  title?: string;
  subtitle?: string | null;
  status?: "draft" | "published";
  sectionCount?: number;
  sections?: PreviewUploadedModule["sections"];
  terms?: PreviewUploadedModule["terms"];
  updated_at?: string;
};

export type PreviewModuleMutationsState = {
  trashedIds: string[];
  purgedIds: string[];
  statusById: Record<string, "draft" | "published">;
  editsById: Record<string, PreviewModuleEditPatch>;
};

const EMPTY_MUTATIONS: PreviewModuleMutationsState = {
  trashedIds: [],
  purgedIds: [],
  statusById: {},
  editsById: {},
};

export function getPreviewModuleMutations(): PreviewModuleMutationsState {
  const raw = safeReadJson<Partial<PreviewModuleMutationsState>>(
    MODULE_MUTATIONS_KEY,
    EMPTY_MUTATIONS,
  );
  return {
    trashedIds: Array.isArray(raw.trashedIds) ? raw.trashedIds : [],
    purgedIds: Array.isArray(raw.purgedIds) ? raw.purgedIds : [],
    statusById: raw.statusById ?? {},
    editsById: raw.editsById ?? {},
  };
}

export function isPreviewModuleHiddenFromStudents(id: string): boolean {
  const mut = getPreviewModuleMutations();
  if (mut.trashedIds.includes(id) || mut.purgedIds.includes(id)) return true;
  if (mut.statusById[id] === "draft") return true;
  return false;
}

export function trashPreviewCatalogModule(id: string) {
  const cur = getPreviewModuleMutations();
  const next: PreviewModuleMutationsState = {
    ...cur,
    trashedIds: Array.from(new Set([...cur.trashedIds, id])),
  };
  safeWriteJson(MODULE_MUTATIONS_KEY, next);
  emitModulesMutated();
}

export function restorePreviewCatalogModule(id: string) {
  const cur = getPreviewModuleMutations();
  const next: PreviewModuleMutationsState = {
    ...cur,
    trashedIds: cur.trashedIds.filter((x) => x !== id),
  };
  safeWriteJson(MODULE_MUTATIONS_KEY, next);
  emitModulesMutated();
}

export function purgePreviewCatalogModule(id: string) {
  const cur = getPreviewModuleMutations();
  const next: PreviewModuleMutationsState = {
    ...cur,
    trashedIds: cur.trashedIds.filter((x) => x !== id),
    purgedIds: Array.from(new Set([...cur.purgedIds, id])),
  };
  safeWriteJson(MODULE_MUTATIONS_KEY, next);
  deletePreviewUploadedModule(id);
  emitModulesMutated();
}

export function setPreviewCatalogModuleStatus(
  id: string,
  status: "draft" | "published",
) {
  const cur = getPreviewModuleMutations();
  const next: PreviewModuleMutationsState = {
    ...cur,
    statusById: { ...cur.statusById, [id]: status },
  };
  safeWriteJson(MODULE_MUTATIONS_KEY, next);
  updatePreviewUploadedModuleStatus(id, status);
  emitModulesMutated();
}

export function savePreviewCatalogModuleEdit(
  id: string,
  patch: PreviewModuleEditPatch,
) {
  const cur = getPreviewModuleMutations();
  const prevEdit = cur.editsById[id] ?? {};
  const nextStatusById = patch.status
    ? { ...cur.statusById, [id]: patch.status }
    : cur.statusById;
  const next: PreviewModuleMutationsState = {
    ...cur,
    statusById: nextStatusById,
    editsById: {
      ...cur.editsById,
      [id]: {
        ...prevEdit,
        ...patch,
        updated_at: new Date().toISOString(),
      },
    },
  };
  safeWriteJson(MODULE_MUTATIONS_KEY, next);
  emitModulesMutated();
}

export function updatePreviewUploadedModuleStatus(
  id: string,
  status: "draft" | "published",
) {
  const next = getPreviewUploadedModules().map((m) =>
    m.id === id ? { ...m, status } : m,
  );
  safeWriteJson(UPLOADED_MODULES_KEY, next);
  emitModulesMutated();
}

export function deletePreviewUploadedModule(id: string) {
  const next = getPreviewUploadedModules().filter((m) => m.id !== id);
  safeWriteJson(UPLOADED_MODULES_KEY, next);
  emitModulesMutated();
}


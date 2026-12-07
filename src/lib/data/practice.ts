import "server-only";

import { notFound } from "next/navigation";
import { getPageViewer, requireUserPage } from "@/lib/auth/guards";
import { isGuestAttemptId } from "@/lib/guest/ids";
import { requireViewer } from "@/lib/data/dashboard";
import { getDeck } from "@/lib/data/flashcards";
import { listLibraryModules } from "@/lib/data/modules";
import {
  getAttemptForPlay,
  getAttemptResults,
  getLeaderboard,
  getModuleLeaderboard,
  getWeakSummary,
  listActiveChallenges,
  listMyAttempts,
  type ChallengeListItem,
  type LeaderboardRow,
  type PlayData,
  type ResultsData,
} from "@/lib/data/quiz";
import { getPreviewCatalogSnapshot } from "@/lib/data/study";
import { IS_PRODUCTION, IS_SUPABASE_CONFIGURED } from "@/lib/env";
import type { DeckCard } from "@/lib/flashcards/leitner";
import type { PoolTerm } from "@/lib/quiz/types";
import type { Profile, QuestionType } from "@/types/db";

export type PracticeModuleOption = {
  id: string;
  slug: string;
  title: string;
  subjectName: string | null;
  sectionCount: number;
  termCount: number;
  flashcardCount: number;
  stillLearningCount: number;
};

export type WeakSpotItem = {
  key_term_id: string | null;
  manual_question_id: string | null;
  label: string;
  misses: number;
  moduleId: string | null;
  moduleTitle: string | null;
  moduleSlug: string | null;
};

export type PreviewTermWithModule = PoolTerm & {
  moduleTitle: string;
  moduleSlug: string;
};

export type PracticeCenterPayload = {
  isPreviewMode: boolean;
  /** No account: progress lives on the device; weak spots need an account. */
  isGuest: boolean;
  modules: PracticeModuleOption[];
  weakSpots: WeakSpotItem[];
  previewTerms: PreviewTermWithModule[];
};

export type FlashcardsPagePayload = {
  isPreviewMode: boolean;
  isGuest: boolean;
  modules: { id: string; slug: string; title: string }[];
  selectedModuleId: string | null;
  selectedTitle: string;
  stillLearningOnly: boolean;
  cards: (DeckCard & { moduleTitle: string })[];
};

export type EnrichedPlayItem = PlayData["items"][number] & {
  moduleTitle: string | null;
};

export type QuizPlayPayload = {
  isPreviewMode: boolean;
  /** A guest attempt: played from the device, graded by the server. */
  isGuestAttempt: boolean;
  attemptId: string;
  expectedMode: "practice" | "challenge";
  serverPlay:
    | (Omit<PlayData, "items"> & {
        items: EnrichedPlayItem[];
      })
    | null;
  previewTerms: PreviewTermWithModule[];
};

export type EnrichedResultItem = NonNullable<ResultsData["items"]>[number] & {
  moduleTitle: string | null;
};

export type QuizResultsPayload = {
  isPreviewMode: boolean;
  isGuestAttempt: boolean;
  /** The viewer has no account (shows the "join the leaderboard" prompt). */
  isGuest: boolean;
  attemptId: string;
  expectedMode: "practice" | "challenge";
  serverResults:
    | (Omit<ResultsData, "items"> & {
        items: EnrichedResultItem[] | null;
      })
    | null;
  previewTerms: PreviewTermWithModule[];
};

export type ChallengeCenterPayload = {
  isPreviewMode: boolean;
  /** Guests play unranked and see a prompt to join the leaderboard. */
  isGuest: boolean;
  /** Active challenges; moduleIds is the pool a student can scope a run to. */
  challenges: (ChallengeListItem & { moduleIds: string[] })[];
  /** Published modules in course order (for scope pickers and module boards). */
  modules: { id: string; title: string }[];
  overallBoard: LeaderboardRow[];
  weeklyBoard: LeaderboardRow[];
  /** Per-module boards: only points from that module's questions count. */
  moduleBoards: Record<string, LeaderboardRow[]>;
  previewTerms: PreviewTermWithModule[];
};

export type AccountAttemptSummary = {
  id: string;
  mode: "practice" | "weak_spots" | "challenge";
  status: string;
  started_at: string;
  finished_at: string | null;
  correct_count: number;
  question_count: number;
  score: number;
  challenge_id: string | null;
};

export type AccountPagePayload = {
  isPreviewMode: boolean;
  profile: Profile;
  email: string | null;
  finishedModulesCount: number;
  quizzesCount: number;
  bestChallengePoints: number;
  recentAttempts: AccountAttemptSummary[];
};

function buildPreviewTerms(): PreviewTermWithModule[] {
  const snap = getPreviewCatalogSnapshot();
  return snap.modules.flatMap((m) =>
    m.terms.map((t) => ({
      ...t,
      moduleTitle: m.subject?.name ?? m.title,
      moduleSlug: m.slug,
    })),
  );
}

/**
 * Loads `/practice` and `/practice/weak-spots` data using real RLS helpers
 * (`listLibraryModules`, `getWeakSummary`) with full preview-mode parity.
 */
export async function loadPracticeCenterData(): Promise<PracticeCenterPayload> {
  if (!IS_PRODUCTION && !IS_SUPABASE_CONFIGURED) {
    const snap = getPreviewCatalogSnapshot();
    const modules: PracticeModuleOption[] = snap.modules.map((m) => ({
      id: m.id,
      slug: m.slug,
      title: m.title,
      subjectName: m.subject?.name ?? null,
      sectionCount: m.sectionCount,
      termCount: m.terms.length,
      flashcardCount: m.terms.length,
      stillLearningCount: 0,
    }));

    return {
      isPreviewMode: true,
      isGuest: false,
      modules,
      weakSpots: [],
      previewTerms: buildPreviewTerms(),
    };
  }

  const ctx = await getPageViewer("/practice");
  const user = ctx.user;
  const library = await listLibraryModules(ctx, { sort: "az" });
  const moduleIds = library.map((m) => m.id);
  const moduleRowsPromise =
    moduleIds.length > 0
      ? Promise.all([
          ctx.supabase
            .from("sections")
            .select("module_id")
            .in("module_id", moduleIds)
            .is("deleted_at", null),
          ctx.supabase
            .from("key_terms")
            .select("id, module_id")
            .in("module_id", moduleIds)
            .eq("is_enabled", true),
          // Manual questions are admin-only reads (guests and students get no rows).
          user
            ? ctx.supabase
                .from("manual_questions")
                .select("module_id")
                .in("module_id", moduleIds)
                .eq("is_hidden", false)
            : Promise.resolve({ data: [] as { module_id: string }[] }),
          ctx.supabase
            .from("manual_flashcards")
            .select("id, module_id")
            .in("module_id", moduleIds),
          user
            ? ctx.supabase
                .from("flashcard_progress")
                .select("key_term_id, manual_flashcard_id, box")
                .eq("user_id", user.id)
            : Promise.resolve({ data: [] as { key_term_id: string | null; manual_flashcard_id: string | null; box: number }[] }),
        ])
      : Promise.resolve([
          { data: [] },
          { data: [] },
          { data: [] },
          { data: [] },
          { data: [] },
        ]);
  const [weakRaw, moduleRows] = await Promise.all([
    getWeakSummary(ctx, moduleIds),
    moduleRowsPromise,
  ]);
  const [sectionsRes, termsRes, manualQRes, manualFCRes, fcProgRes] = moduleRows;

  const secCounts = new Map<string, number>();
  for (const r of (sectionsRes.data ?? []) as { module_id: string }[]) {
    secCounts.set(r.module_id, (secCounts.get(r.module_id) ?? 0) + 1);
  }

  const termCounts = new Map<string, number>();
  const termModuleById = new Map<string, string>();
  for (const r of (termsRes.data ?? []) as { id: string; module_id: string }[]) {
    termCounts.set(r.module_id, (termCounts.get(r.module_id) ?? 0) + 1);
    termModuleById.set(r.id, r.module_id);
  }

  const manualQCounts = new Map<string, number>();
  for (const r of (manualQRes.data ?? []) as { module_id: string }[]) {
    manualQCounts.set(r.module_id, (manualQCounts.get(r.module_id) ?? 0) + 1);
  }

  const manualFCCounts = new Map<string, number>();
  const fcModuleById = new Map<string, string>();
  for (const r of (manualFCRes.data ?? []) as { id: string; module_id: string }[]) {
    manualFCCounts.set(r.module_id, (manualFCCounts.get(r.module_id) ?? 0) + 1);
    fcModuleById.set(r.id, r.module_id);
  }

  const learningByModule = new Map<string, number>();
  for (const p of (fcProgRes.data ?? []) as {
    key_term_id: string | null;
    manual_flashcard_id: string | null;
    box: number;
  }[]) {
    if (p.box > 1) continue;
    const modId = p.key_term_id
      ? termModuleById.get(p.key_term_id)
      : p.manual_flashcard_id
        ? fcModuleById.get(p.manual_flashcard_id)
        : undefined;
    if (modId) {
      learningByModule.set(modId, (learningByModule.get(modId) ?? 0) + 1);
    }
  }

  const moduleById = new Map(library.map((m) => [m.id, m]));

  const modules: PracticeModuleOption[] = library.map((m) => {
    const tCount = termCounts.get(m.id) ?? 0;
    const mqCount = manualQCounts.get(m.id) ?? 0;
    const mfcCount = manualFCCounts.get(m.id) ?? 0;
    return {
      id: m.id,
      slug: m.slug,
      title: m.title,
      subjectName: m.subject?.name ?? null,
      sectionCount: secCounts.get(m.id) ?? 0,
      termCount: tCount + mqCount,
      flashcardCount: tCount + mfcCount,
      stillLearningCount: learningByModule.get(m.id) ?? 0,
    };
  });

  const weakSpots: WeakSpotItem[] = weakRaw.map((w) => {
    const modId = w.key_term_id ? (termModuleById.get(w.key_term_id) ?? null) : null;
    const mod = modId ? moduleById.get(modId) : undefined;
    return {
      key_term_id: w.key_term_id,
      manual_question_id: w.manual_question_id,
      label: w.label,
      misses: w.misses,
      moduleId: modId,
      moduleTitle: mod?.title ?? null,
      moduleSlug: mod?.slug ?? null,
    };
  });

  return {
    isPreviewMode: false,
    isGuest: !user,
    modules,
    weakSpots,
    previewTerms: [],
  };
}

/**
 * Loads `/practice/flashcards` Leitner deck for one or all modules.
 */
export async function loadFlashcardsPageData(opts: {
  moduleSlugOrId?: string;
  stillLearningOnly?: boolean;
}): Promise<FlashcardsPagePayload> {
  const personalOnly = opts.moduleSlugOrId === "mine";

  if (!IS_PRODUCTION && !IS_SUPABASE_CONFIGURED) {
    const snap = getPreviewCatalogSnapshot();
    const modules = snap.modules.map((m) => ({
      id: m.id,
      slug: m.slug,
      title: m.title,
    }));
    const target =
      opts.moduleSlugOrId && opts.moduleSlugOrId !== "all" && !personalOnly
        ? snap.modules.find(
            (m) => m.slug === opts.moduleSlugOrId || m.id === opts.moduleSlugOrId,
          )
        : undefined;

    const selectedList = personalOnly
      ? []
      : target
        ? [target]
        : snap.modules;

    const cards: (DeckCard & { moduleTitle: string })[] = selectedList.flatMap(
      (mod) =>
        mod.terms.map((t) => ({
          key: `t:${t.id}`,
          key_term_id: t.id,
          manual_flashcard_id: null,
          personal_flashcard_id: null,
          module_id: mod.id,
          card_type: "term" as const,
          choices: [],
          explanation: null,
          front: t.term,
          back: t.definition || t.sentence || "",
          front_image_path: null,
          back_image_path: null,
          box: null,
          next_review_at: null,
          moduleTitle: mod.title,
        })),
    );

    return {
      isPreviewMode: true,
      isGuest: false,
      modules,
      selectedModuleId: target?.id ?? null,
      selectedTitle: personalOnly
        ? "My Flashcards"
        : target?.title ?? "All Modules",
      stillLearningOnly: Boolean(opts.stillLearningOnly),
      cards,
    };
  }

  const ctx = await getPageViewer("/practice/flashcards");
  const library = await listLibraryModules(ctx, { sort: "az" });
  const modules = library.map((m) => ({
    id: m.id,
    slug: m.slug,
    title: m.title,
  }));

  const target =
    opts.moduleSlugOrId && opts.moduleSlugOrId !== "all" && !personalOnly
      ? library.find(
          (m) => m.slug === opts.moduleSlugOrId || m.id === opts.moduleSlugOrId,
        )
      : undefined;

  const selectedIds = personalOnly
    ? []
    : target
      ? [target.id]
      : library.map((m) => m.id);
  // Guests have no boxes on the server: send every card and let the device order it.
  const isGuest = ctx.user === null;
  const deck = await getDeck(ctx, selectedIds, {
    reviewAll: isGuest || !opts.stillLearningOnly,
    stillLearningOnly: !isGuest && Boolean(opts.stillLearningOnly),
    personalOnly,
    includeAllPersonal: personalOnly || !target,
  });
  const titleById = new Map(library.map((m) => [m.id, m.title]));

  return {
    isPreviewMode: false,
    isGuest: ctx.user === null,
    modules,
    selectedModuleId: target?.id ?? null,
    selectedTitle: personalOnly ? "My Flashcards" : target?.title ?? "All Modules",
    stillLearningOnly: Boolean(opts.stillLearningOnly),
    cards: deck.map((c) => ({
      ...c,
      moduleTitle: c.module_id
        ? titleById.get(c.module_id) ?? "Psychology Module"
        : "My Cards",
    })),
  };
}

/**
 * Loads `/practice/[attemptId]` or `/challenge/[attemptId]` play state.
 */
export async function loadQuizPlayData(
  attemptId: string,
  expectedMode: "practice" | "challenge",
): Promise<QuizPlayPayload> {
  if (!IS_PRODUCTION && !IS_SUPABASE_CONFIGURED) {
    return {
      isPreviewMode: true,
      isGuestAttempt: false,
      attemptId,
      expectedMode,
      serverPlay: null,
      previewTerms: buildPreviewTerms(),
    };
  }

  // Guest attempts live on the device (any viewer may still open their own leftovers).
  if (isGuestAttemptId(attemptId)) {
    await getPageViewer(`/${expectedMode}/${encodeURIComponent(attemptId)}`);
    return { isPreviewMode: false, isGuestAttempt: true, attemptId, expectedMode, serverPlay: null, previewTerms: [] };
  }

  const ctx = await requireUserPage(
    `/${expectedMode}/${encodeURIComponent(attemptId)}`,
  );
  const play = await getAttemptForPlay(ctx, attemptId);
  if (!play) notFound();

  const moduleIds = (play.attempt.module_ids as string[]) ?? [];
  const { data: mods } = moduleIds.length
    ? await ctx.supabase
        .from("modules")
        .select("id, title, subject:subjects(name)")
        .in("id", moduleIds)
    : { data: [] };

  const defaultLabel =
    mods && mods.length === 1
      ? ((Array.isArray(mods[0].subject)
          ? mods[0].subject[0]?.name
          : (mods[0].subject as { name?: string } | null)?.name) ??
        (mods[0].title as string))
      : play.challenge?.title ?? null;

  return {
    isPreviewMode: false,
    isGuestAttempt: false,
    attemptId,
    expectedMode,
    serverPlay: {
      ...play,
      items: play.items.map((item) => ({
        ...item,
        moduleTitle: defaultLabel,
      })),
    },
    previewTerms: [],
  };
}

/**
 * Loads `/practice/[attemptId]/results` or `/challenge/[attemptId]/results`.
 */
export async function loadQuizResultsData(
  attemptId: string,
  expectedMode: "practice" | "challenge",
): Promise<QuizResultsPayload> {
  if (!IS_PRODUCTION && !IS_SUPABASE_CONFIGURED) {
    return {
      isPreviewMode: true,
      isGuestAttempt: false,
      isGuest: false,
      attemptId,
      expectedMode,
      serverResults: null,
      previewTerms: buildPreviewTerms(),
    };
  }

  if (isGuestAttemptId(attemptId)) {
    const viewer = await getPageViewer(`/${expectedMode}/${encodeURIComponent(attemptId)}/results`);
    return {
      isPreviewMode: false,
      isGuestAttempt: true,
      isGuest: viewer.user === null,
      attemptId,
      expectedMode,
      serverResults: null,
      previewTerms: [],
    };
  }

  const ctx = await requireUserPage(
    `/${expectedMode}/${encodeURIComponent(attemptId)}/results`,
  );
  const results = await getAttemptResults(ctx, attemptId);
  if (!results) notFound();

  let enrichedItems: EnrichedResultItem[] | null = null;
  if (results.items) {
    const secIds = Array.from(
      new Set(
        results.items
          .map((i) => i.section_id)
          .filter((x): x is string => Boolean(x)),
      ),
    );
    const { data: secs } = secIds.length
      ? await ctx.supabase
          .from("sections")
          .select("id, module:modules(title)")
          .in("id", secIds)
      : { data: [] };

    const titleBySection = new Map(
      (secs ?? []).map((s) => {
        const m = (s as { module: { title: string } | { title: string }[] | null })
          .module;
        const title = Array.isArray(m) ? m[0]?.title : m?.title;
        return [s.id as string, title ?? null];
      }),
    );

    enrichedItems = results.items.map((i) => ({
      ...i,
      moduleTitle: i.section_id
        ? (titleBySection.get(i.section_id) ?? null)
        : null,
    }));
  }

  return {
    isPreviewMode: false,
    isGuestAttempt: false,
    isGuest: false,
    attemptId,
    expectedMode,
    serverResults: {
      ...results,
      items: enrichedItems,
    },
    previewTerms: [],
  };
}

/**
 * Loads `/challenge` and `/challenge/leaderboard` (active challenges + Overall,
 * Selected challenge, and Weekly leaderboards).
 */
export async function loadChallengeCenterData(): Promise<ChallengeCenterPayload> {
  if (!IS_PRODUCTION && !IS_SUPABASE_CONFIGURED) {
    const snap = getPreviewCatalogSnapshot();
    const allModuleIds = snap.modules.map((m) => m.id);
    const allTypes: QuestionType[] = [
      "multiple_choice",
      "identification",
      "true_false",
    ];

    const previewChallenges: (ChallengeListItem & { moduleIds: string[] })[] = [
      {
        id: "00000000-0000-4000-8000-000000002000",
        title: "Timed Challenge",
        description:
          "Race the clock on all modules, a single module, or your own mix.",
        question_types: allTypes,
        question_count: 8,
        time_limit_seconds: 120,
        is_active: true,
        starts_at: "2026-12-01T00:00:00.000Z",
        ends_at: null,
        best: null,
        playedThisWeek: false,
        moduleIds: allModuleIds,
      },
    ];
    const previewModules = snap.modules.map((m) => ({ id: m.id, title: m.title }));

    const sampleStandings: LeaderboardRow[] = [
      { rank: 1, user_id: "u-1", name: "kai.r", avatar_url: null, score: 902, duration_ms: 54_000, is_me: false },
      { rank: 2, user_id: "u-2", name: "ellie.p", avatar_url: null, score: 857, duration_ms: 61_000, is_me: false },
      { rank: 3, user_id: "u-3", name: "sam.study", avatar_url: null, score: 812, duration_ms: 66_000, is_me: false },
      { rank: 4, user_id: "u-4", name: "luna.m", avatar_url: null, score: 767, duration_ms: 71_000, is_me: false },
      { rank: 5, user_id: "u-5", name: "gab.y", avatar_url: null, score: 722, duration_ms: 75_000, is_me: false },
      { rank: 6, user_id: "u-6", name: "rio.s", avatar_url: null, score: 677, duration_ms: 82_000, is_me: false },
      { rank: 7, user_id: "u-7", name: "noah.t", avatar_url: null, score: 632, duration_ms: 88_000, is_me: false },
      { rank: 8, user_id: "u-8", name: "mica.a", avatar_url: null, score: 587, duration_ms: 93_000, is_me: false },
      { rank: 9, user_id: "u-9", name: "jo.b", avatar_url: null, score: 541, duration_ms: 99_000, is_me: false },
      { rank: 10, user_id: "u-10", name: "ren.d", avatar_url: null, score: 496, duration_ms: 105_000, is_me: false },
    ];

    return {
      isPreviewMode: true,
      isGuest: false,
      challenges: previewChallenges,
      modules: previewModules,
      overallBoard: sampleStandings,
      weeklyBoard: sampleStandings.slice(0, 8),
      moduleBoards: Object.fromEntries(
        previewModules.map((m, idx) => [
          m.id,
          sampleStandings.slice(idx % 3, (idx % 3) + 6).map((r, rIdx) => ({
            ...r,
            rank: rIdx + 1,
            // A module's questions are a slice of a run: smaller sample scores.
            score: Math.round(r.score / 4),
            duration_ms: Math.round(r.duration_ms / 4),
          })),
        ]),
      ),
      previewTerms: buildPreviewTerms(),
    };
  }

  const ctx = await getPageViewer("/challenge");
  // getLeaderboard finalizes stale attempts first; module boards run after it.
  const [activeChallenges, overallBoard, weeklyBoard, modulesRes] = await Promise.all([
    listActiveChallenges(ctx),
    getLeaderboard(ctx, { period: "all" }),
    getLeaderboard(ctx, { period: "weekly" }),
    ctx.supabase
      .from("modules")
      .select("id, title")
      .eq("status", "published")
      .is("deleted_at", null)
      .order("published_at", { ascending: true, nullsFirst: false })
      .order("title"),
  ]);
  const modules = (modulesRes.data ?? []) as { id: string; title: string }[];

  const challengeIds = activeChallenges.map((c) => c.id);
  const { data: links } = challengeIds.length
    ? await ctx.supabase
        .from("challenge_modules")
        .select("challenge_id, module_id")
        .in("challenge_id", challengeIds)
    : { data: [] };

  const moduleIdsByChallenge = new Map<string, string[]>();
  for (const row of (links ?? []) as { challenge_id: string; module_id: string }[]) {
    const arr = moduleIdsByChallenge.get(row.challenge_id) ?? [];
    arr.push(row.module_id);
    moduleIdsByChallenge.set(row.challenge_id, arr);
  }

  const moduleBoardEntries = await Promise.all(
    modules.map(async (m) => [m.id, await getModuleLeaderboard(ctx, m.id)] as const),
  );

  return {
    isPreviewMode: false,
    isGuest: ctx.user === null,
    challenges: activeChallenges.map((c) => ({
      ...c,
      moduleIds: moduleIdsByChallenge.get(c.id) ?? [],
    })),
    modules,
    overallBoard,
    weeklyBoard,
    moduleBoards: Object.fromEntries(moduleBoardEntries),
    previewTerms: [],
  };
}

/**
 * Loads `/account`, `/account/progress`, and `/account/security` data.
 */
export async function loadAccountPageData(
  nextPath = "/account",
): Promise<AccountPagePayload> {
  if (!IS_PRODUCTION && !IS_SUPABASE_CONFIGURED) {
    const viewer = await requireViewer(nextPath);
    return {
      isPreviewMode: true,
      profile: viewer.profile,
      email: "asantos@psy-e4.example",
      finishedModulesCount: 1,
      quizzesCount: 1,
      bestChallengePoints: 485,
      recentAttempts: [
        {
          id: "preview-seed-1",
          mode: "practice",
          status: "finished",
          started_at: "2026-12-04T09:15:00.000Z",
          finished_at: "2026-12-04T09:19:00.000Z",
          correct_count: 8,
          question_count: 10,
          score: 800,
          challenge_id: null,
        },
      ],
    };
  }

  const ctx = await requireUserPage(nextPath);
  const [attemptsRaw, completedModulesRes] = await Promise.all([
    listMyAttempts(ctx, 50),
    ctx.supabase
      .from("reading_progress")
      .select("module:modules!inner(id, status, deleted_at)", { count: "exact", head: true })
      .eq("user_id", ctx.user.id)
      .eq("module.status", "published")
      .is("module.deleted_at", null)
      .eq("percent", 100),
  ]);

  const recentAttempts = (attemptsRaw ?? []) as AccountAttemptSummary[];
  const finishedAttempts = recentAttempts.filter((a) => a.status === "finished");
  const bestChallengePoints = finishedAttempts
    .filter((a) => a.mode === "challenge")
    .reduce((max, a) => Math.max(max, a.score), 0);

  return {
    isPreviewMode: false,
    profile: ctx.profile,
    email: ctx.user.email ?? null,
    finishedModulesCount: completedModulesRes.count ?? 0,
    quizzesCount: finishedAttempts.length,
    bestChallengePoints,
    recentAttempts,
  };
}

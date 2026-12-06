import "server-only";

import type { AuthContext } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { finalizeStaleAttempts } from "@/lib/server/quiz";
import { weekStart } from "@/lib/dates/week";
import { challengeScore, type ChallengeBreakdown } from "@/lib/quiz/score";
import type { ChallengeRow, PublicAttemptItem, QuizAttemptItemRow, QuizAttemptRow } from "@/types/db";

/** Safe columns for in-progress play: never correct_answer / accepted_answers / explanation. */
const PLAY_COLUMNS = "id, position, type, prompt, prompt_image_path, choices, given_answer";

export type PlayData = {
  attempt: QuizAttemptRow;
  items: PublicAttemptItem[];
  /** ISO deadline for challenges (display only; the server enforces it). */
  deadline: string | null;
  challenge: Pick<ChallengeRow, "id" | "title"> | null;
};

/** Attempt for the play page. Returns null if it isn't the caller's. */
export async function getAttemptForPlay(ctx: AuthContext, attemptId: string): Promise<PlayData | null> {
  await finalizeStaleAttempts(ctx.user.id);
  const { data: attempt } = await ctx.supabase
    .from("quiz_attempts")
    .select("*")
    .eq("id", attemptId)
    .eq("user_id", ctx.user.id) // owners only, even for admins
    .maybeSingle<QuizAttemptRow>();
  if (!attempt) return null;

  // RLS hides items while in progress, so read the safe columns with the service role after the ownership check.
  const { data: items } = await createAdminClient()
    .from("quiz_attempt_items")
    .select(PLAY_COLUMNS)
    .eq("attempt_id", attempt.id)
    .order("position");

  let challenge: PlayData["challenge"] = null;
  if (attempt.challenge_id) {
    const { data } = await createAdminClient().from("challenges").select("id, title").eq("id", attempt.challenge_id).maybeSingle();
    challenge = data;
  }
  const deadline =
    attempt.mode === "challenge" && attempt.time_limit_seconds
      ? new Date(Date.parse(attempt.started_at) + attempt.time_limit_seconds * 1000).toISOString()
      : null;
  return { attempt, items: (items ?? []) as PublicAttemptItem[], deadline, challenge };
}

export type ResultItem = QuizAttemptItemRow & { link: string | null };

export type ResultsData = {
  attempt: QuizAttemptRow;
  /** null when answers are hidden (challenge still running or without an end date). */
  items: ResultItem[] | null;
  breakdown: ChallengeBreakdown | null;
  challenge: Pick<ChallengeRow, "id" | "title" | "ends_at"> | null;
  answersRevealAt: string | null;
};

/** Results for the owner (or an admin). Item visibility is enforced by RLS (attempt_items_visible). */
export async function getAttemptResults(ctx: AuthContext, attemptId: string): Promise<ResultsData | null> {
  await finalizeStaleAttempts(ctx.user.id);
  const { data: attempt } = await ctx.supabase.from("quiz_attempts").select("*").eq("id", attemptId).maybeSingle<QuizAttemptRow>();
  if (!attempt) return null;

  const { data: rawItems } = await ctx.supabase
    .from("quiz_attempt_items")
    .select("*")
    .eq("attempt_id", attempt.id)
    .order("position");

  let challenge: ResultsData["challenge"] = null;
  let breakdown: ChallengeBreakdown | null = null;
  if (attempt.challenge_id) {
    const { data } = await ctx.supabase.from("challenges").select("id, title, ends_at").eq("id", attempt.challenge_id).maybeSingle();
    challenge = data ?? null;
    if (attempt.status === "finished" && attempt.time_limit_seconds) {
      breakdown = challengeScore(attempt.correct_count, attempt.duration_ms ?? 0, attempt.time_limit_seconds, attempt.question_count);
    }
  }

  const visible = (rawItems ?? []) as QuizAttemptItemRow[];
  let items: ResultItem[] | null = null;
  if (visible.length > 0) {
    const sectionIds = Array.from(new Set(visible.map((i) => i.section_id).filter((x): x is string => Boolean(x))));
    const { data: secs } = sectionIds.length
      ? await ctx.supabase.from("sections").select("id, module:modules(slug)").in("id", sectionIds)
      : { data: [] };
    const slugBySection = new Map(
      (secs ?? []).map((s) => {
        const mod = (s as { module: { slug: string } | { slug: string }[] | null }).module;
        const slug = Array.isArray(mod) ? mod[0]?.slug : mod?.slug;
        return [s.id as string, slug];
      }),
    );
    items = visible.map((i) => {
      const slug = i.section_id ? slugBySection.get(i.section_id) : undefined;
      return { ...i, link: slug && i.key_term_id ? `/study/${slug}?s=${i.section_id}` : null };
    });
  }

  return {
    attempt,
    items,
    breakdown,
    challenge,
    answersRevealAt: attempt.mode === "challenge" ? (challenge?.ends_at ?? null) : null,
  };
}

export type LeaderboardRow = {
  rank: number;
  user_id: string;
  name: string;
  avatar_url: string | null;
  score: number;
  duration_ms: number;
  is_me: boolean;
};

export async function getLeaderboard(
  ctx: AuthContext,
  opts: { challengeId?: string | null; period?: "all" | "weekly" },
): Promise<LeaderboardRow[]> {
  await finalizeStaleAttempts(null);
  const { data, error } = await ctx.supabase.rpc("get_leaderboard", {
    p_challenge_id: opts.challengeId ?? null,
    p_period: opts.period ?? "all",
    p_limit: 50,
  });
  if (error) {
    console.error("[getLeaderboard]", error.message);
    return [];
  }
  return (data ?? []) as LeaderboardRow[];
}

/**
 * Per-module board: only points earned on that module's questions count, from
 * any challenge run that included it (all modules, single module, or a mix).
 * Callers finalize stale attempts first (see getLeaderboard).
 */
export async function getModuleLeaderboard(
  ctx: AuthContext,
  moduleId: string,
): Promise<LeaderboardRow[]> {
  const { data, error } = await ctx.supabase.rpc("get_module_leaderboard", {
    p_module_id: moduleId,
    p_limit: 50,
  });
  if (error) {
    console.error("[getModuleLeaderboard]", error.message);
    return [];
  }
  return (data ?? []) as LeaderboardRow[];
}

export type ChallengeListItem = ChallengeRow & {
  best: { score: number; duration_ms: number | null } | null;
  playedThisWeek: boolean;
};

/** Active challenges (RLS) with the caller's best score and weekly status. */
export async function listActiveChallenges(ctx: AuthContext): Promise<ChallengeListItem[]> {
  const { data: challenges } = await ctx.supabase
    .from("challenges")
    .select("id, title, description, question_types, question_count, time_limit_seconds, is_active, starts_at, ends_at")
    .eq("is_active", true)
    .lte("starts_at", new Date().toISOString())
    .order("starts_at", { ascending: false });
  const list = (challenges ?? []) as ChallengeRow[];
  if (list.length === 0) return [];

  const { data: attempts } = await ctx.supabase
    .from("quiz_attempts")
    .select("challenge_id, score, duration_ms, counts_for_weekly, week_start")
    .eq("user_id", ctx.user.id)
    .eq("status", "finished")
    .in("challenge_id", list.map((c) => c.id));

  const thisWeek = weekStart();
  return list
    .filter((c) => !c.ends_at || Date.parse(c.ends_at) > Date.now())
    .map((c) => {
      const mine = (attempts ?? []).filter((a) => a.challenge_id === c.id);
      const best = mine.sort((a, b) => b.score - a.score || (a.duration_ms ?? 0) - (b.duration_ms ?? 0))[0];
      return {
        ...c,
        best: best ? { score: best.score, duration_ms: best.duration_ms } : null,
        playedThisWeek: mine.some((a) => a.counts_for_weekly && a.week_start === thisWeek),
      };
    });
}

/** Recent attempts for the account history page. */
export async function listMyAttempts(ctx: AuthContext, limit = 50) {
  const { data } = await ctx.supabase
    .from("quiz_attempts")
    .select("id, mode, status, started_at, finished_at, correct_count, question_count, score, challenge_id")
    .eq("user_id", ctx.user.id)
    .order("started_at", { ascending: false })
    .limit(limit);
  return data ?? [];
}

/** Weak-spot summary (term names / question prompts) for the weak-spots page. */
export async function getWeakSummary(ctx: AuthContext, moduleIds?: string[]) {
  const { data } = await ctx.supabase.rpc("get_weak_items", { p_module_ids: moduleIds ?? null });
  const rows = (data ?? []) as { key_term_id: string | null; manual_question_id: string | null; misses: number }[];
  const termIds = rows.map((r) => r.key_term_id).filter((x): x is string => Boolean(x));
  const { data: terms } = termIds.length
    ? await ctx.supabase.from("key_terms").select("id, term, module_id").in("id", termIds)
    : { data: [] };
  const termById = new Map((terms ?? []).map((t) => [t.id as string, t]));
  return rows.map((r) => ({
    ...r,
    label: r.key_term_id ? ((termById.get(r.key_term_id)?.term as string | undefined) ?? "(term)") : "(question)",
  }));
}

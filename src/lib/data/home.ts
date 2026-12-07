import "server-only";

import type { ViewerContext } from "@/lib/auth/guards";
import { countDueFlashcards } from "./flashcards";
import { getLeaderboard, listActiveChallenges } from "./quiz";

export async function getHomeData(ctx: ViewerContext) {
  const user = ctx.user;
  const [continueReading, dueFlashcards, weekly, challenges] = await Promise.all([
    // A guest's reading progress lives in the browser.
    !user ? Promise.resolve([]) : ctx.supabase
      .from("reading_progress")
      // Progress rows outlive soft-deleted modules; filter joined modules before LIMIT.
      .select("percent, last_section_id, updated_at, module:modules!inner(id, slug, title, status, deleted_at)")
      .eq("user_id", user.id)
      .eq("module.status", "published")
      .is("module.deleted_at", null)
      .lt("percent", 100)
      .order("updated_at", { ascending: false })
      .limit(5)
      .then((r) => r.data ?? []),
    countDueFlashcards(ctx),
    getLeaderboard(ctx, { period: "weekly" }),
    listActiveChallenges(ctx),
  ]);
  const me = weekly.find((r) => r.is_me) ?? null;
  return {
    continueReading: continueReading
      .map((r) => {
        const mod = Array.isArray(r.module) ? r.module[0] : r.module;
        return mod
          ? {
              id: mod.id,
              slug: mod.slug,
              title: mod.title,
              percent: r.percent,
              last_section_id: r.last_section_id,
            }
          : null;
      })
      .filter(Boolean) as { id: string; slug: string; title: string; percent: number; last_section_id: string | null }[],
    dueFlashcards,
    weeklyRank: me ? { rank: me.rank, score: me.score } : null,
    weekly,
    challenges,
  };
}

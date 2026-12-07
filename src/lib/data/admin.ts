import "server-only";

import type { AuthContext } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { weekStart } from "@/lib/dates/week";
import { joinSections } from "@/lib/content/split-sections";
import { MODULE_CHALLENGE_PASS_PERCENT } from "@/lib/quiz/score";
import type { AdminUserLearningProgress, AdminModuleProgress } from "@/types/admin-progress";
import {
  averageModuleReadingPercent,
  calculateModuleChallengeProgress,
  type ModuleChallengeAttempt,
  type ModuleChallengeItem,
} from "@/lib/admin/module-progress";

export { MODULE_CHALLENGE_PASS_PERCENT };

// Every function here assumes requireAdminPage()/requireAdmin() already ran.

export async function getAdminOverview(ctx: AuthContext) {
  const monday = new Date(`${weekStart()}T00:00:00+08:00`).toISOString();
  const [drafts, published, trashed, users, attempts] = await Promise.all([
    ctx.supabase.from("modules").select("id", { count: "exact", head: true }).eq("status", "draft").is("deleted_at", null),
    ctx.supabase.from("modules").select("id", { count: "exact", head: true }).eq("status", "published").is("deleted_at", null),
    ctx.supabase.from("modules").select("id", { count: "exact", head: true }).not("deleted_at", "is", null),
    ctx.supabase.from("profiles").select("id", { count: "exact", head: true }),
    ctx.supabase.from("quiz_attempts").select("id", { count: "exact", head: true }).gte("started_at", monday),
  ]);
  return {
    drafts: drafts.count ?? 0,
    published: published.count ?? 0,
    trashed: trashed.count ?? 0,
    users: users.count ?? 0,
    attemptsThisWeek: attempts.count ?? 0,
  };
}

export async function listAdminModules(ctx: AuthContext) {
  const { data } = await ctx.supabase
    .from("modules")
    .select(
      "id, slug, title, status, updated_at, editing_heartbeat_at, subject:subjects(name), editor:profiles!modules_editing_by_fkey(display_name)",
    )
    .is("deleted_at", null)
    .order("updated_at", { ascending: false })
    .limit(500);
  const staleBefore = Date.now() - 2 * 60 * 1000;
  return (data ?? []).map((m) => {
    const editor = Array.isArray(m.editor) ? m.editor[0] : m.editor;
    const subject = Array.isArray(m.subject) ? m.subject[0] : m.subject;
    const fresh = m.editing_heartbeat_at && Date.parse(m.editing_heartbeat_at) > staleBefore;
    return {
      id: m.id as string,
      slug: m.slug as string,
      title: m.title as string,
      status: m.status as string,
      updated_at: m.updated_at as string,
      subject: (subject?.name as string | undefined) ?? null,
      editingBy: fresh ? ((editor?.display_name as string | undefined) ?? null) : null,
    };
  });
}

/** Everything the editor page needs, including the joined document. */
export async function getModuleForEditor(ctx: AuthContext, id: string) {
  const { data: mod } = await ctx.supabase
    .from("modules")
    .select("*, authors:module_authors(name, position), tags:module_tags(tag:tags(name))")
    .eq("id", id)
    .maybeSingle();
  if (!mod) return null;
  const [{ data: sections }, { data: terms }] = await Promise.all([
    ctx.supabase.from("sections").select("id, position, title, content, content_text").eq("module_id", id).is("deleted_at", null).order("position"),
    ctx.supabase
      .from("key_terms")
      .select("id, section_id, term, normalized, sentence, definition, source, is_enabled, hidden_types, accepted_answers")
      .eq("module_id", id)
      .order("created_at"),
  ]);
  const authors = [...((mod.authors as { name: string; position: number }[]) ?? [])].sort((a, b) => a.position - b.position);
  const tags = ((mod.tags as { tag: { name: string } | { name: string }[] | null }[]) ?? []).flatMap((t) =>
    Array.isArray(t.tag) ? t.tag.map((x) => x.name) : t.tag ? [t.tag.name] : [],
  );
  return {
    module: mod,
    meta: {
      title: mod.title as string,
      subtitle: (mod.subtitle as string | null) ?? null,
      subject_id: (mod.subject_id as string | null) ?? null,
      difficulty: mod.difficulty ?? null,
      year_levels: (mod.year_levels as number[]) ?? [],
      exam_periods: (mod.exam_periods as string[]) ?? [],
      cover_path: (mod.cover_path as string | null) ?? null,
      footer: mod.footer ?? null,
      question_mix: mod.question_mix as string,
      authors: authors.map((a) => a.name),
      tags,
    },
    doc: joinSections(sections ?? []),
    sections: (sections ?? []) as { id: string; position: number; title: string | null; content_text: string }[],
    terms: terms ?? [],
  };
}

export async function listManualQuestions(ctx: AuthContext, moduleId: string) {
  const { data } = await ctx.supabase.from("manual_questions").select("*").eq("module_id", moduleId).order("position");
  return data ?? [];
}

export async function listManualFlashcards(ctx: AuthContext, moduleId: string) {
  const { data } = await ctx.supabase.from("manual_flashcards").select("*").eq("module_id", moduleId).order("position");
  return data ?? [];
}

export async function getMostMissedTerms(ctx: AuthContext, moduleId: string, days = 90) {
  const { data, error } = await ctx.supabase.rpc("get_most_missed_terms", { p_module_id: moduleId, p_days: days });
  if (error) return [];
  return (data ?? []) as { key_term_id: string; term: string; answers: number; misses: number; miss_rate: number }[];
}

export async function listTrash(ctx: AuthContext) {
  const [{ data: modules }, { data: sections }] = await Promise.all([
    ctx.supabase.from("modules").select("id, title, deleted_at").not("deleted_at", "is", null).order("deleted_at", { ascending: false }),
    ctx.supabase
      .from("sections")
      .select("id, title, deleted_at, module:modules(id, title, deleted_at)")
      .not("deleted_at", "is", null)
      .order("deleted_at", { ascending: false })
      .limit(200),
  ]);
  return {
    modules: modules ?? [],
    // sections of modules that are themselves trashed are listed with the module instead
    sections: (sections ?? []).filter((s) => {
      const mod = Array.isArray(s.module) ? s.module[0] : s.module;
      return mod && !mod.deleted_at;
    }),
  };
}

export async function getSettings(ctx: AuthContext) {
  const { data } = await ctx.supabase.from("app_settings").select("key, value, updated_at");
  return Object.fromEntries((data ?? []).map((r) => [r.key as string, r.value])) as {
    allowed_email_domains?: string[];
    leaderboard_show_real_names?: boolean;
    trash_retention_days?: number;
  };
}

export async function listChallengesAdmin(ctx: AuthContext) {
  const { data } = await ctx.supabase
    .from("challenges")
    .select("*, modules:challenge_modules(module_id)")
    .order("created_at", { ascending: false });
  return data ?? [];
}

/**
 * Users with emails (emails come from Auth via the service role and are only
 * ever shown to admins). Search matches username, display name or email.
 */
export type AdminUserRecord = {
  id: string;
  username: string;
  display_name: string;
  role: string;
  is_active: boolean;
  course: string | null;
  year_level: number | null;
  section: string | null;
  created_at: string;
  email: string | null;
  last_sign_in_at: string | null;
};

type AdminUserProfileRecord = Omit<AdminUserRecord, "email" | "last_sign_in_at">;

export async function listUsers(search?: string): Promise<AdminUserRecord[]> {
  const admin = createAdminClient();
  const perPage = 100;
  const authUsers: { id: string; email: string | null; last_sign_in_at: string | null }[] = [];
  for (let page = 1; ; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) {
      console.error("[listUsers]", error.message);
      break;
    }
    const users = data.users ?? [];
    authUsers.push(
      ...users.map((u) => ({
        id: u.id,
        email: u.email ?? null,
        last_sign_in_at: u.last_sign_in_at ?? null,
      })),
    );
    if (users.length < perPage) break;
  }

  const emailById = new Map(authUsers.map((u) => [u.id, u]));
  const profiles: AdminUserProfileRecord[] = [];
  const ids = authUsers.map((u) => u.id);
  for (let start = 0; start < ids.length; start += 100) {
    const { data, error } = await admin
      .from("profiles")
      .select("id, username, display_name, role, is_active, onboarded, course, year_level, section, created_at")
      .in("id", ids.slice(start, start + 100))
      .order("created_at", { ascending: false });
    if (error) {
      console.error("[listUsers profiles]", error.message);
      continue;
    }
    profiles.push(...((data ?? []) as unknown as AdminUserProfileRecord[]));
  }

  const q = search?.trim().toLowerCase();
  return profiles
    .map((p) => {
      const authUser = emailById.get(String(p.id));
      return {
        ...p,
        email: authUser?.email ?? null,
        last_sign_in_at: authUser?.last_sign_in_at ?? null,
      };
    })
    .filter((u) =>
      !q ||
      String(u.username ?? "").toLowerCase().includes(q) ||
      String(u.display_name ?? "").toLowerCase().includes(q) ||
      String(u.email ?? "").toLowerCase().includes(q),
    )
    .sort((a, b) => Date.parse(String(b.created_at)) - Date.parse(String(a.created_at)));
}

/**
 * Progress shown in Admin is based on the current published module catalog.
 * Completion requires 100% reading and at least MODULE_CHALLENGE_PASS_PERCENT
 * of the module's questions correct in one finished challenge attempt. Mixed-module
 * attempts are scored against only their items sourced from each module.
 */
export async function getAdminUsersLearningProgress(
  userIds: string[],
): Promise<Map<string, AdminUserLearningProgress>> {
  const output = new Map<string, AdminUserLearningProgress>();
  if (userIds.length === 0) return output;
  const admin = createAdminClient();
  const { data: rawModules, error: modulesError } = await admin
    .from("modules")
    .select("id, slug, title")
    .eq("status", "published")
    .is("deleted_at", null)
    .order("published_at", { ascending: false, nullsFirst: false });
  if (modulesError) {
    console.error("[getAdminUsersLearningProgress modules]", modulesError.message);
  }
  const modules = (rawModules ?? []) as { id: string; slug: string; title: string }[];
  const moduleIds = new Set(modules.map((module) => module.id));
  const reading = new Map<string, Map<string, number>>();
  const attemptsByUser = new Map<string, number>();
  const moduleAttemptState = new Map<
    string,
    Map<string, { attempts: number; passed: boolean; bestPercent: number | null }>
  >();
  const bestScoreByUser = new Map<string, Map<string, { score: number; duration: number }>>();
  let activeChallengeIds = new Set<string>();
  const { data: activeChallenges, error: challengeError } = await admin
    .from("challenges")
    .select("id")
    .eq("is_active", true);
  if (challengeError) {
    console.error("[getAdminUsersLearningProgress challenges]", challengeError.message);
  }
  activeChallengeIds = new Set((activeChallenges ?? []).map((challenge) => challenge.id as string));

  const emptyModules = (): AdminModuleProgress[] =>
    modules.map((module) => ({
      moduleId: module.id,
      slug: module.slug,
      title: module.title,
      readingPercent: 0,
      hasReadingProgress: false,
      challengeStarted: false,
      challengePassed: false,
      challengeBestPercent: null,
      completed: false,
      challengeAttempts: 0,
    }));
  for (const userId of userIds) {
    output.set(userId, {
      summary: {
        totalModules: modules.length,
        startedModules: 0,
        completedModules: 0,
        progressPercent: 0,
        challengePoints: 0,
        completedChallengeAttempts: 0,
      },
      modules: emptyModules(),
    });
  }

  const PAGE_SIZE = 1000;
  for (let start = 0; start < userIds.length; start += 100) {
    const userChunk = userIds.slice(start, start + 100);
    for (let offset = 0; ; offset += PAGE_SIZE) {
      const { data, error } = await admin
        .from("reading_progress")
        .select("user_id, module_id, percent")
        .in("user_id", userChunk)
        .order("user_id", { ascending: true })
        .order("module_id", { ascending: true })
        .range(offset, offset + PAGE_SIZE - 1);
      if (error) {
        console.error("[getAdminUsersLearningProgress reading]", error.message);
        break;
      }
      for (const row of (data ?? []) as { user_id: string; module_id: string; percent: number }[]) {
        const userRows = reading.get(row.user_id) ?? new Map<string, number>();
        userRows.set(row.module_id, row.percent);
        reading.set(row.user_id, userRows);
      }
      if ((data ?? []).length < PAGE_SIZE) break;
    }

    const attemptContexts: ModuleChallengeAttempt[] = [];
    for (let offset = 0; ; offset += PAGE_SIZE) {
      const { data, error } = await admin
        .from("quiz_attempts")
        .select("id, user_id, challenge_id, module_ids, status, score, duration_ms")
        .in("user_id", userChunk)
        .eq("mode", "challenge")
        .order("id", { ascending: true })
        .range(offset, offset + PAGE_SIZE - 1);
      if (error) {
        console.error("[getAdminUsersLearningProgress attempts]", error.message);
        break;
      }
      const rows = (data ?? []) as {
        id: string;
        user_id: string;
        challenge_id: string | null;
        module_ids: string[] | null;
        status: string;
        score: number;
        duration_ms: number | null;
      }[];
      for (const attempt of rows) {
        const includedIds = Array.from(new Set(attempt.module_ids ?? [])).filter((id) => moduleIds.has(id));
        const isFinished = attempt.status === "finished";
        attemptContexts.push({
          id: attempt.id,
          userId: attempt.user_id,
          moduleIds: includedIds,
          finished: isFinished,
        });
        if (isFinished) attemptsByUser.set(attempt.user_id, (attemptsByUser.get(attempt.user_id) ?? 0) + 1);

        if (isFinished && attempt.challenge_id && activeChallengeIds.has(attempt.challenge_id)) {
          const userScores = bestScoreByUser.get(attempt.user_id) ?? new Map();
          const previous = userScores.get(attempt.challenge_id);
          const duration = attempt.duration_ms ?? Number.MAX_SAFE_INTEGER;
          if (
            !previous ||
            attempt.score > previous.score ||
            (attempt.score === previous.score && duration < previous.duration)
          ) {
            userScores.set(attempt.challenge_id, { score: attempt.score, duration });
          }
          bestScoreByUser.set(attempt.user_id, userScores);
        }
      }
      if (rows.length < PAGE_SIZE) break;
    }

    const itemRows: {
      attempt_id: string;
      key_term_id: string | null;
      manual_question_id: string | null;
      section_id: string | null;
      is_correct: boolean | null;
    }[] = [];
    const attemptIds = attemptContexts.map((attempt) => attempt.id);
    for (let startAt = 0; startAt < attemptIds.length; startAt += 100) {
      const attemptIdChunk = attemptIds.slice(startAt, startAt + 100);
      for (let offset = 0; ; offset += PAGE_SIZE) {
        const { data, error } = await admin
          .from("quiz_attempt_items")
          .select("attempt_id, key_term_id, manual_question_id, section_id, is_correct")
          .in("attempt_id", attemptIdChunk)
          .order("attempt_id", { ascending: true })
          .order("position", { ascending: true })
          .range(offset, offset + PAGE_SIZE - 1);
        if (error) {
          console.error("[getAdminUsersLearningProgress attempt items]", error.message);
          break;
        }
        itemRows.push(...((data ?? []) as typeof itemRows));
        if ((data ?? []).length < PAGE_SIZE) break;
      }
    }

    const loadSourceModules = async (
      table: "key_terms" | "manual_questions" | "sections",
      sourceIds: string[],
    ) => {
      const moduleBySource = new Map<string, string>();
      const uniqueIds = Array.from(new Set(sourceIds));
      for (let sourceStart = 0; sourceStart < uniqueIds.length; sourceStart += 100) {
        const { data, error } = await admin
          .from(table)
          .select("id, module_id")
          .in("id", uniqueIds.slice(sourceStart, sourceStart + 100));
        if (error) {
          console.error(`[getAdminUsersLearningProgress ${table}]`, error.message);
          continue;
        }
        for (const row of (data ?? []) as { id: string; module_id: string }[]) {
          moduleBySource.set(row.id, row.module_id);
        }
      }
      return moduleBySource;
    };
    const [moduleByTerm, moduleByQuestion, moduleBySection] = await Promise.all([
      loadSourceModules("key_terms", itemRows.map((item) => item.key_term_id).filter((id): id is string => Boolean(id))),
      loadSourceModules("manual_questions", itemRows.map((item) => item.manual_question_id).filter((id): id is string => Boolean(id))),
      loadSourceModules("sections", itemRows.map((item) => item.section_id).filter((id): id is string => Boolean(id))),
    ]);
    const moduleItems: ModuleChallengeItem[] = itemRows.map((item) => ({
      attemptId: item.attempt_id,
      moduleId:
        (item.key_term_id ? moduleByTerm.get(item.key_term_id) : null) ??
        (item.manual_question_id ? moduleByQuestion.get(item.manual_question_id) : null) ??
        (item.section_id ? moduleBySection.get(item.section_id) : null) ??
        null,
      isCorrect: item.is_correct,
    }));
    const challengeProgressByUser = calculateModuleChallengeProgress(
      attemptContexts,
      moduleItems,
      moduleIds,
      MODULE_CHALLENGE_PASS_PERCENT,
    );
    for (const [userId, modulesForUser] of challengeProgressByUser) {
      moduleAttemptState.set(userId, modulesForUser);
    }
  }

  for (const userId of userIds) {
    const userOutput = output.get(userId);
    if (!userOutput) continue;
    const readingRows = reading.get(userId) ?? new Map();
    const attempts = moduleAttemptState.get(userId) ?? new Map();
    let startedModules = 0;
    let completedModules = 0;
    userOutput.modules = userOutput.modules.map((module) => {
      const hasReadingProgress = readingRows.has(module.moduleId);
      const readingPercent = Math.max(0, Math.min(100, readingRows.get(module.moduleId) ?? 0));
      const challengeState = attempts.get(module.moduleId);
      const challengeStarted = (challengeState?.attempts ?? 0) > 0;
      const challengePassed = challengeState?.passed ?? false;
      const challengeBestPercent = challengeState?.bestPercent ?? null;
      const started = hasReadingProgress || challengeStarted;
      const completed = readingPercent >= 100 && challengePassed;
      if (started) startedModules += 1;
      if (completed) completedModules += 1;
      return {
        ...module,
        readingPercent,
        hasReadingProgress,
        challengeStarted,
        challengePassed,
        challengeBestPercent,
        completed,
        challengeAttempts: challengeState?.attempts ?? 0,
      };
    });
    const bestScores = Array.from(bestScoreByUser.get(userId)?.values() ?? []);
    const challengePoints = bestScores.reduce((sum, row) => sum + row.score, 0);
    userOutput.summary = {
      totalModules: modules.length,
      startedModules,
      completedModules,
      progressPercent: averageModuleReadingPercent(
        userOutput.modules.map((module) => module.readingPercent),
      ),
      challengePoints,
      completedChallengeAttempts: attemptsByUser.get(userId) ?? 0,
    };
  }
  return output;
}

export async function getAdminUserLearningProgress(userId: string) {
  return (await getAdminUsersLearningProgress([userId])).get(userId) ?? null;
}

export async function getAdminUserById(userId: string) {
  const admin = createAdminClient();
  const [{ data: authResult, error: authError }, { data: profile, error: profileError }] = await Promise.all([
    admin.auth.admin.getUserById(userId),
    admin
      .from("profiles")
      .select("id, username, display_name, role, is_active, course, year_level, section, created_at")
      .eq("id", userId)
      .maybeSingle(),
  ]);
  if (authError || profileError || !profile) return null;
  return { ...profile, email: authResult.user?.email ?? null };
}

export async function getUserActivity(ctx: AuthContext, userId: string) {
  const { data } = await ctx.supabase
    .from("quiz_attempts")
    .select("id, mode, status, started_at, score, correct_count, question_count")
    .eq("user_id", userId)
    .order("started_at", { ascending: false })
    .limit(20);
  return data ?? [];
}

export type AuditLogEntry = {
  id: string;
  actor_id: string | null;
  /** Display name and username of the actor, when the account still exists. */
  actor_name: string | null;
  actor_username: string | null;
  action: string;
  target: string | null;
  details: Record<string, unknown>;
  created_at: string;
};

/** Latest audit events with the actor's name (admins can read every profile). */
export async function listAuditLog(ctx: AuthContext, limit = 100): Promise<AuditLogEntry[]> {
  const { data } = await ctx.supabase
    .from("audit_log")
    .select("id, actor_id, action, target, details, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  const rows = (data ?? []) as Omit<AuditLogEntry, "actor_name" | "actor_username">[];
  const actorIds = Array.from(new Set(rows.map((r) => r.actor_id).filter((id): id is string => Boolean(id))));
  const { data: actors } = actorIds.length
    ? await ctx.supabase.from("profiles").select("id, display_name, username").in("id", actorIds)
    : { data: [] as { id: string; display_name: string; username: string }[] };
  const byId = new Map((actors ?? []).map((a) => [a.id as string, a as { display_name: string; username: string }]));
  return rows.map((r) => {
    const actor = r.actor_id ? byId.get(r.actor_id) : undefined;
    return {
      ...r,
      details: (r.details ?? {}) as Record<string, unknown>,
      actor_name: actor?.display_name ?? null,
      actor_username: actor?.username ?? null,
    };
  });
}

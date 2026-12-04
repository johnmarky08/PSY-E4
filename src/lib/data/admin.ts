import "server-only";

import type { AuthContext } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { weekStart } from "@/lib/dates/week";
import { joinSections } from "@/lib/content/split-sections";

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
export async function listUsers(search?: string, page = 1) {
  const admin = createAdminClient();
  const perPage = 100;
  const { data: authUsers } = await admin.auth.admin.listUsers({ page, perPage });
  const emailById = new Map(
    (authUsers?.users ?? []).map((u) => [u.id, { email: u.email ?? null, last_sign_in_at: u.last_sign_in_at ?? null }]),
  );
  const { data: profiles } = await admin
    .from("profiles")
    .select("id, username, display_name, role, is_active, onboarded, course, year_level, section, created_at")
    .in("id", Array.from(emailById.keys()))
    .order("created_at", { ascending: false });
  const q = search?.trim().toLowerCase();
  return (profiles ?? [])
    .map((p) => ({ ...p, ...(emailById.get(p.id as string) ?? { email: null, last_sign_in_at: null }) }))
    .filter((u) =>
      !q ||
      (u.username as string).includes(q) ||
      (u.display_name as string).toLowerCase().includes(q) ||
      (u.email ?? "").toLowerCase().includes(q),
    );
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

export async function listAuditLog(ctx: AuthContext, limit = 100) {
  const { data } = await ctx.supabase
    .from("audit_log")
    .select("id, actor_id, action, target, details, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  return data ?? [];
}

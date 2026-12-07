import "server-only";

import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth/guards";
import { splitSections } from "@/lib/content/split-sections";
import {
  getAdminOverview,
  getAdminUserById,
  getAdminUserLearningProgress,
  getAdminUsersLearningProgress,
  MODULE_CHALLENGE_PASS_PERCENT,
  getModuleForEditor,
  getMostMissedTerms,
  getSettings,
  listAdminModules,
  listAuditLog,
  listChallengesAdmin,
  listManualFlashcards,
  listManualQuestions,
  listTrash,
  listUsers,
  type AuditLogEntry,
} from "@/lib/data/admin";
import { requireAdminViewer } from "@/lib/data/dashboard";
import { getLabels, getReaderModule } from "@/lib/data/modules";
import {
  getPreviewCatalogSnapshot,
  type EnrichedReaderModule,
  type ReaderKeyTerm,
} from "@/lib/data/study";
import { IS_PRODUCTION, IS_SUPABASE_CONFIGURED } from "@/lib/env";
import {
  normalizeCourseName,
  PSYCHOLOGY_COURSE_NAME,
} from "@/lib/course";
import { DEFAULT_SITE_THEME, SITE_THEME_PRESETS, siteThemeFromDatabaseRow } from "@/lib/site-theme";
import { isMissingSiteThemeConnectionColumn } from "@/lib/site-theme-db-error";
import { averageModuleReadingPercent } from "@/lib/admin/module-progress";
import { uuid } from "@/lib/validation/common";
import type { AdminUserLearningProgress } from "@/types/admin-progress";
import type { Choice, DifficultyLevel, ExamPeriod, QuestionType } from "@/types/db";

export type AdminModuleCardItem = {
  id: string;
  slug: string;
  title: string;
  status: "draft" | "published";
  updated_at: string;
  subject: string | null;
  editingBy: string | null;
  sectionCount: number;
  autoQuizItemCount: number;
};

export type AdminWorkspacePayload = {
  isPreviewMode: boolean;
  overview: {
    drafts: number;
    published: number;
    trashed: number;
    users: number;
    attemptsThisWeek: number;
  };
  modules: AdminModuleCardItem[];
};

export type AdminEditorPayload = {
  isPreviewMode: boolean;
  moduleId: string;
  slug: string;
  status: "draft" | "published";
  updatedAt: string;
  meta: {
    title: string;
    subtitle: string | null;
    subject_id: string | null;
    difficulty: DifficultyLevel | null;
    year_levels: number[];
    exam_periods: ExamPeriod[];
    cover_path: string | null;
    footer: unknown;
    question_mix: "auto_only" | "manual_only" | "auto_and_manual";
    authors: string[];
    tags: string[];
  };
  doc: unknown;
  sections: { id: string; position: number; title: string | null; content_text: string }[];
  terms: {
    id: string;
    section_id: string;
    term: string;
    normalized: string;
    sentence?: string | null;
    definition: string | null;
    source: string;
    is_enabled: boolean;
    hidden_types: string[];
    accepted_answers: string[];
  }[];
  categories: { id: string; name: string; slug: string; position: number }[];
  subjects: { id: string; category_id: string; name: string; slug: string; position: number }[];
};

export type AdminQuestionsPayload = {
  isPreviewMode: boolean;
  moduleId: string;
  moduleTitle: string;
  slug: string;
  status: "draft" | "published";
  sections: { id: string; title: string | null }[];
  manualQuestions: {
    id: string;
    section_id: string | null;
    type: QuestionType;
    prompt: string;
    explanation: string | null;
    choices: Choice[] | null;
    correct_choice_id: string | null;
    answer: string | null;
    accepted_answers: string[];
    is_true: boolean | null;
    is_hidden: boolean;
  }[];
  manualFlashcards: {
    id: string;
    front: string;
    back: string;
  }[];
  autoTermCount: number;
};

export async function loadAdminWorkspaceData(): Promise<AdminWorkspacePayload> {
  const viewer = await requireAdminViewer();

  if (!IS_PRODUCTION && !IS_SUPABASE_CONFIGURED && viewer.isPreviewMode) {
    const snap = getPreviewCatalogSnapshot();
    const modules: AdminModuleCardItem[] = snap.modules.map((m) => ({
      id: m.id,
      slug: m.slug,
      title: m.title,
      status: "published",
      updated_at: m.published_at ?? "2026-12-01T08:00:00.000Z",
      subject: m.subject?.name ?? null,
      editingBy: null,
      sectionCount: m.sectionCount,
      autoQuizItemCount: m.terms.length * 3,
    }));

    return {
      isPreviewMode: true,
      overview: {
        drafts: 0,
        published: modules.length,
        trashed: 0,
        users: 28,
        attemptsThisWeek: 64,
      },
      modules,
    };
  }

  const ctx = await requireAdminPage();
  const [overview, rawModules, sectionsRes, termsRes] = await Promise.all([
    getAdminOverview(ctx),
    listAdminModules(ctx),
    ctx.supabase.from("sections").select("module_id").is("deleted_at", null),
    ctx.supabase
      .from("key_terms")
      .select("module_id")
      .eq("is_enabled", true),
  ]);

  const secCounts = new Map<string, number>();
  for (const r of (sectionsRes.data ?? []) as { module_id: string }[]) {
    secCounts.set(r.module_id, (secCounts.get(r.module_id) ?? 0) + 1);
  }

  const termCounts = new Map<string, number>();
  for (const r of (termsRes.data ?? []) as { module_id: string }[]) {
    termCounts.set(r.module_id, (termCounts.get(r.module_id) ?? 0) + 1);
  }

  return {
    isPreviewMode: false,
    overview,
    modules: rawModules.map((m) => ({
      ...m,
      status: (m.status === "published" ? "published" : "draft") as
        | "draft"
        | "published",
      sectionCount: secCounts.get(m.id) ?? 0,
      autoQuizItemCount: (termCounts.get(m.id) ?? 0) * 3,
    })),
  };
}

export async function loadAdminEditorData(
  moduleId: string,
): Promise<AdminEditorPayload> {
  const viewer = await requireAdminViewer();

  if (!IS_PRODUCTION && !IS_SUPABASE_CONFIGURED && viewer.isPreviewMode) {
    const snap = getPreviewCatalogSnapshot();
    const mod =
      snap.modules.find((m) => m.id === moduleId || m.slug === moduleId) ??
      snap.modules[0];
    if (!mod) notFound();

    const doc = {
      type: "doc" as const,
      content: mod.sections.flatMap((s) => s.content.content),
    };

    return {
      isPreviewMode: true,
      moduleId: mod.id,
      slug: mod.slug,
      status: "published",
      updatedAt: mod.published_at ?? "2026-12-01T08:00:00.000Z",
      meta: {
        title: mod.title,
        subtitle: mod.subtitle,
        subject_id: mod.subject?.id ?? null,
        difficulty: mod.difficulty,
        year_levels: mod.year_levels,
        exam_periods: mod.exam_periods,
        cover_path: mod.cover_path,
        footer: null,
        question_mix: "auto_and_manual",
        authors: mod.authors,
        tags: mod.tags.map((t) => t.name),
      },
      doc,
      sections: splitSections(doc).map((s) => ({
        id: s.id,
        position: s.position,
        title: s.title,
        content_text: s.content_text,
      })),
      terms: mod.terms,
      categories: snap.categories,
      subjects: snap.subjects,
    };
  }

  const ctx = await requireAdminPage();
  const [editorData, labels] = await Promise.all([
    getModuleForEditor(ctx, moduleId),
    getLabels(ctx),
  ]);
  if (!editorData) notFound();

  return {
    isPreviewMode: false,
    moduleId: editorData.module.id as string,
    slug: editorData.module.slug as string,
    status: (editorData.module.status === "published"
      ? "published"
      : "draft") as "draft" | "published",
    updatedAt: editorData.module.updated_at as string,
    meta: {
      title: editorData.meta.title,
      subtitle: editorData.meta.subtitle,
      subject_id: editorData.meta.subject_id,
      difficulty: editorData.meta.difficulty as DifficultyLevel | null,
      year_levels: editorData.meta.year_levels,
      exam_periods: editorData.meta.exam_periods as ExamPeriod[],
      cover_path: editorData.meta.cover_path,
      footer: editorData.meta.footer,
      question_mix: (editorData.meta.question_mix ?? "auto_and_manual") as
        | "auto_only"
        | "manual_only"
        | "auto_and_manual",
      authors: editorData.meta.authors,
      tags: editorData.meta.tags,
    },
    doc: editorData.doc,
    sections: editorData.sections,
    terms: editorData.terms as AdminEditorPayload["terms"],
    categories: labels.categories,
    subjects: labels.subjects,
  };
}

export async function loadAdminModulePreviewData(
  moduleId: string,
): Promise<{ isPreviewMode: boolean; module: EnrichedReaderModule }> {
  const viewer = await requireAdminViewer();

  if (!IS_PRODUCTION && !IS_SUPABASE_CONFIGURED && viewer.isPreviewMode) {
    const snap = getPreviewCatalogSnapshot();
    const mod =
      snap.modules.find((m) => m.id === moduleId || m.slug === moduleId) ??
      snap.modules[0];
    if (!mod) notFound();

    const keyTerms: ReaderKeyTerm[] = mod.terms.map((t) => ({
      id: t.id,
      section_id: t.section_id,
      term: t.term,
      normalized: t.normalized,
      definition: t.definition,
      sentence: t.sentence,
    }));

    return {
      isPreviewMode: true,
      module: {
        id: mod.id,
        slug: mod.slug,
        title: mod.title,
        subtitle: mod.subtitle,
        subject_id: mod.subject?.id ?? null,
        difficulty: mod.difficulty,
        year_levels: mod.year_levels,
        exam_periods: mod.exam_periods,
        cover_path: mod.cover_path,
        footer: null,
        status: "published",
        question_mix: "auto_and_manual",
        published_at: mod.published_at,
        deleted_at: null,
        editing_by: null,
        editing_heartbeat_at: null,
        created_at: mod.published_at ?? "2026-12-01T08:00:00.000Z",
        updated_at: mod.published_at ?? "2026-12-01T08:00:00.000Z",
        subject: mod.subject
          ? {
              id: mod.subject.id,
              name: mod.subject.name,
              category: mod.subject.category
                ? {
                    id: mod.subject.category.id,
                    name: mod.subject.category.name,
                  }
                : null,
            }
          : null,
        authors: mod.authors.map((name, position) => ({ name, position })),
        tags: mod.tags,
        sections: mod.sections.map((s) => ({
          id: s.id,
          position: s.position,
          title: s.title,
          content: s.content,
        })),
        termNormalized: keyTerms.map((k) => k.normalized),
        progress: null,
        keyTerms,
      },
    };
  }

  const ctx = await requireAdminPage();
  const mod = await getReaderModule(ctx, { id: moduleId });
  if (!mod) notFound();

  const sourcePath =
    mod.original_format_kind &&
    mod.original_file_path === `${mod.id}/source.${mod.original_format_kind}`
      ? mod.original_file_path
      : null;
  const projectionPath =
    mod.original_format_kind !== "pdf" &&
    mod.original_projection_path === `${mod.id}/projection.html`
      ? mod.original_projection_path
      : null;
  const [sourceSigned, projectionSigned] = await Promise.all([
    sourcePath
      ? ctx.supabase.storage.from("module-originals").createSignedUrl(sourcePath, 3600)
      : Promise.resolve(null),
    projectionPath
      ? ctx.supabase.storage.from("module-originals").createSignedUrl(projectionPath, 3600)
      : Promise.resolve(null),
  ]);

  const { data: termsData } = await ctx.supabase
    .from("key_terms")
    .select("id, section_id, term, normalized, definition, sentence")
    .eq("module_id", mod.id)
    .eq("is_enabled", true);

  return {
    isPreviewMode: false,
    module: {
      ...mod,
      originalFileUrl: sourceSigned?.data?.signedUrl ?? null,
      originalProjectionUrl: projectionSigned?.data?.signedUrl ?? null,
      keyTerms: ((termsData ?? []) as ReaderKeyTerm[]).sort((a, b) =>
        a.term.localeCompare(b.term),
      ),
    },
  };
}

export async function loadAdminQuestionsData(
  moduleId: string,
): Promise<AdminQuestionsPayload> {
  const viewer = await requireAdminViewer();

  if (!IS_PRODUCTION && !IS_SUPABASE_CONFIGURED && viewer.isPreviewMode) {
    const snap = getPreviewCatalogSnapshot();
    const mod =
      snap.modules.find((m) => m.id === moduleId || m.slug === moduleId) ??
      snap.modules[0];
    if (!mod) notFound();

    return {
      isPreviewMode: true,
      moduleId: mod.id,
      moduleTitle: mod.title,
      slug: mod.slug,
      status: "published",
      sections: mod.sections.map((s) => ({ id: s.id, title: s.title })),
      manualQuestions: [],
      manualFlashcards: [],
      autoTermCount: mod.terms.length,
    };
  }

  const ctx = await requireAdminPage();
  const editor = await getModuleForEditor(ctx, moduleId);
  if (!editor) notFound();

  const [manualQuestions, manualFlashcards] = await Promise.all([
    listManualQuestions(ctx, moduleId),
    listManualFlashcards(ctx, moduleId),
  ]);

  return {
    isPreviewMode: false,
    moduleId,
    moduleTitle: editor.meta.title,
    slug: editor.module.slug as string,
    status: (editor.module.status === "published" ? "published" : "draft") as
      | "draft"
      | "published",
    sections: editor.sections.map((s) => ({ id: s.id, title: s.title })),
    manualQuestions: manualQuestions as AdminQuestionsPayload["manualQuestions"],
    manualFlashcards: manualFlashcards as AdminQuestionsPayload["manualFlashcards"],
    autoTermCount: editor.terms.filter((t) => t.is_enabled).length,
  };
}

export async function loadAdminReportData(moduleId: string) {
  const viewer = await requireAdminViewer();

  if (!IS_PRODUCTION && !IS_SUPABASE_CONFIGURED && viewer.isPreviewMode) {
    const snap = getPreviewCatalogSnapshot();
    const mod =
      snap.modules.find((m) => m.id === moduleId || m.slug === moduleId) ??
      snap.modules[0];
    if (!mod) notFound();
    return {
      isPreviewMode: true,
      moduleId: mod.id,
      moduleTitle: mod.title,
      missedTerms: mod.terms.slice(0, 4).map((t, idx) => ({
        key_term_id: t.id,
        term: t.term,
        answers: 24 - idx * 3,
        misses: 9 - idx * 2,
        miss_rate: Math.round(((9 - idx * 2) / (24 - idx * 3)) * 100),
      })),
    };
  }

  const ctx = await requireAdminPage();
  const { data: mod } = await ctx.supabase
    .from("modules")
    .select("id, title")
    .eq("id", moduleId)
    .maybeSingle();
  if (!mod) notFound();

  const missedTerms = await getMostMissedTerms(ctx, moduleId, 90);
  return {
    isPreviewMode: false,
    moduleId: mod.id as string,
    moduleTitle: mod.title as string,
    missedTerms,
  };
}

export async function loadAdminLabelsData() {
  const viewer = await requireAdminViewer();

  if (!IS_PRODUCTION && !IS_SUPABASE_CONFIGURED && viewer.isPreviewMode) {
    const snap = getPreviewCatalogSnapshot();
    return {
      isPreviewMode: true,
      categories: snap.categories,
      subjects: snap.subjects,
      tags: snap.tags,
    };
  }

  const ctx = await requireAdminPage();
  const labels = await getLabels(ctx);
  return {
    isPreviewMode: false,
    ...labels,
  };
}

export async function loadAdminChallengesData() {
  const viewer = await requireAdminViewer();

  if (!IS_PRODUCTION && !IS_SUPABASE_CONFIGURED && viewer.isPreviewMode) {
    const snap = getPreviewCatalogSnapshot();
    return {
      isPreviewMode: true,
      modules: snap.modules.map((m) => ({ id: m.id, title: m.title, status: "published" })),
      challenges: [
        {
          id: "00000000-0000-4000-8000-000000002000",
          title: "Conditioning Sprint",
          description: "Timed sprint covering classical and operant conditioning.",
          question_types: ["multiple_choice", "identification", "true_false"] as QuestionType[],
          question_count: 10,
          time_limit_seconds: 180,
          is_active: true,
          starts_at: "2026-12-01T00:00:00.000Z",
          ends_at: null,
          moduleIds: [snap.modules[1]?.id ?? snap.modules[0].id],
        },
      ],
    };
  }

  const ctx = await requireAdminPage();
  const [rawChallenges, rawModules] = await Promise.all([
    listChallengesAdmin(ctx),
    listAdminModules(ctx),
  ]);

  return {
    isPreviewMode: false,
    modules: rawModules.map((m) => ({
      id: m.id,
      title: m.title,
      status: m.status,
    })),
    challenges: rawChallenges.map((c) => {
      const mods = (c.modules as { module_id: string }[] | null) ?? [];
      return {
        id: c.id as string,
        title: c.title as string,
        description: (c.description as string | null) ?? null,
        question_types: (c.question_types as QuestionType[]) ?? [
          "multiple_choice",
        ],
        question_count: c.question_count as number,
        time_limit_seconds: c.time_limit_seconds as number,
        is_active: Boolean(c.is_active),
        starts_at: c.starts_at as string,
        ends_at: (c.ends_at as string | null) ?? null,
        moduleIds: mods.map((m) => m.module_id),
      };
    }),
  };
}

function getPreviewAdminLearningProgress(userId: string): AdminUserLearningProgress {
  const catalog = getPreviewCatalogSnapshot().modules;
  const isKai = userId === "00000000-0000-4000-8000-000000009010";
  const percentByIndex = isKai ? [100, 60, 0, 0] : [65, 40, 25, 100];
  const passedIndexes = isKai ? new Set([0]) : new Set([0, 3]);
  let startedModules = 0;
  let completedModules = 0;
  const modules = catalog.map((module, index) => {
    const readingPercent = percentByIndex[index] ?? (index < 2 ? 10 : 0);
    const hasReadingProgress = readingPercent > 0;
    const challengeAttempts = isKai ? (index === 0 ? 1 : 0) : (index < 2 ? 1 : 0);
    const challengeStarted = challengeAttempts > 0;
    const challengePassed = passedIndexes.has(index);
    const started = hasReadingProgress || challengeStarted;
    const completed = readingPercent >= 100 && challengePassed;
    if (started) startedModules += 1;
    if (completed) completedModules += 1;
    return {
      moduleId: module.id,
      slug: module.slug,
      title: module.title,
      readingPercent,
      hasReadingProgress,
      challengeStarted,
      challengePassed,
      challengeBestPercent: challengePassed ? 100 : (challengeAttempts > 0 ? 50 : null),
      completed,
      challengeAttempts,
    };
  });
  return {
    summary: {
      totalModules: modules.length,
      startedModules,
      completedModules,
      progressPercent: averageModuleReadingPercent(modules.map((module) => module.readingPercent)),
      challengePoints: isKai ? 785 : 2135,
      completedChallengeAttempts: isKai ? 3 : 8,
    },
    modules,
  };
}

export async function loadAdminUsersData(search?: string) {
  const viewer = await requireAdminViewer();

  if (!IS_PRODUCTION && !IS_SUPABASE_CONFIGURED && viewer.isPreviewMode) {
    const previewUsers = [
      {
        id: viewer.profile.id,
        username: viewer.profile.username,
        display_name: viewer.profile.display_name,
        email: "admin@psy-e4.example",
        role: "admin" as const,
        is_active: true,
        course: PSYCHOLOGY_COURSE_NAME,
        year_level: 4,
        section: "A",
        created_at: "2026-08-15T08:00:00.000Z",
      },
      {
        id: "00000000-0000-4000-8000-000000009010",
        username: "kai.r",
        display_name: "Kai Reyes",
        email: "kai.r@psy-e4.example",
        role: "student" as const,
        is_active: true,
        course: PSYCHOLOGY_COURSE_NAME,
        year_level: 2,
        section: "A",
        created_at: "2026-09-01T08:00:00.000Z",
      },
    ].filter((user) => {
      const query = search?.trim().toLowerCase();
      return !query || [user.username, user.display_name, user.email].some((value) => value.toLowerCase().includes(query));
    });
    return {
      isPreviewMode: true,
      currentUserId: viewer.profile.id,
      passPercent: MODULE_CHALLENGE_PASS_PERCENT,
      users: previewUsers.map((user) => ({
        ...user,
        progress: getPreviewAdminLearningProgress(user.id),
      })),
    };
  }

  const ctx = await requireAdminPage();
  const users = await listUsers(search);
  const progressByUser = await getAdminUsersLearningProgress(users.map((user) => user.id as string));
  return {
    isPreviewMode: false,
    currentUserId: ctx.user.id,
    passPercent: MODULE_CHALLENGE_PASS_PERCENT,
    users: users.map((u) => ({
      id: u.id as string,
      username: u.username as string,
      display_name: u.display_name as string,
      email: u.email,
      role: (u.role === "admin" ? "admin" : "student") as "admin" | "student",
      is_active: Boolean(u.is_active),
      course: normalizeCourseName(u.course as string | null) || null,
      year_level: (u.year_level as number | null) ?? null,
      section: (u.section as string | null) ?? null,
      created_at: u.created_at as string,
      progress: progressByUser.get(u.id as string)!,
    })),
  };
}

export async function loadAdminUserDetailsData(userId: string) {
  const viewer = await requireAdminViewer();
  const parsedUserId = uuid.safeParse(userId);
  if (!parsedUserId.success) notFound();

  if (!IS_PRODUCTION && !IS_SUPABASE_CONFIGURED && viewer.isPreviewMode) {
    const usersData = await loadAdminUsersData();
    const user = usersData.users.find((candidate) => candidate.id === parsedUserId.data);
    if (!user) notFound();
    return {
      isPreviewMode: true,
      currentUserId: viewer.profile.id,
      passPercent: MODULE_CHALLENGE_PASS_PERCENT,
      user,
      progress: user.progress,
    };
  }

  const [user, progress] = await Promise.all([
    getAdminUserById(parsedUserId.data),
    getAdminUserLearningProgress(parsedUserId.data),
  ]);
  if (!user || !progress) notFound();
  return {
    isPreviewMode: false,
    currentUserId: viewer.profile.id,
    passPercent: MODULE_CHALLENGE_PASS_PERCENT,
    user: {
      id: user.id as string,
      username: user.username as string,
      display_name: user.display_name as string,
      email: user.email,
      role: (user.role === "admin" ? "admin" : "student") as "admin" | "student",
      is_active: Boolean(user.is_active),
      course: normalizeCourseName(user.course as string | null) || null,
      year_level: (user.year_level as number | null) ?? null,
      section: (user.section as string | null) ?? null,
      created_at: user.created_at as string,
    },
    progress,
  };
}

export async function loadAdminTrashData() {
  const viewer = await requireAdminViewer();

  if (!IS_PRODUCTION && !IS_SUPABASE_CONFIGURED && viewer.isPreviewMode) {
    return {
      isPreviewMode: true,
      modules: [] as { id: string; title: string; deleted_at: string }[],
      previewModuleCatalog: getPreviewCatalogSnapshot().modules.map(({ id, title }) => ({ id, title })),
      sections: [] as {
        id: string;
        title: string | null;
        deleted_at: string;
        moduleTitle: string;
      }[],
    };
  }

  const ctx = await requireAdminPage();
  const trash = await listTrash(ctx);
  return {
    isPreviewMode: false,
    modules: trash.modules as { id: string; title: string; deleted_at: string }[],
    previewModuleCatalog: [] as { id: string; title: string }[],
    sections: trash.sections.map((s) => {
      const mod = Array.isArray(s.module) ? s.module[0] : s.module;
      return {
        id: s.id as string,
        title: (s.title as string | null) ?? null,
        deleted_at: s.deleted_at as string,
        moduleTitle: (mod?.title as string | undefined) ?? "Module",
      };
    }),
  };
}

export async function loadAdminSettingsAndAuditData() {
  const viewer = await requireAdminViewer();

  if (!IS_PRODUCTION && !IS_SUPABASE_CONFIGURED && viewer.isPreviewMode) {
    return {
      isPreviewMode: true,
      settings: {
        allowed_email_domains: [] as string[],
        leaderboard_show_real_names: false,
        trash_retention_days: 30,
      },
      auditLogs: [
        {
          id: "audit-1",
          actor_id: viewer.profile.id,
          actor_name: viewer.profile.display_name,
          actor_username: viewer.profile.username,
          action: "module_published",
          target: null,
          details: { title: "Theories of Personality" },
          created_at: "2026-12-04T08:00:00.000Z",
        },
      ] satisfies AuditLogEntry[],
    };
  }

  const ctx = await requireAdminPage();
  const [settings, auditLogs] = await Promise.all([
    getSettings(ctx),
    listAuditLog(ctx, 150),
  ]);

  return {
    isPreviewMode: false,
    settings: {
      allowed_email_domains: settings.allowed_email_domains ?? [],
      leaderboard_show_real_names: Boolean(settings.leaderboard_show_real_names),
      trash_retention_days: settings.trash_retention_days ?? 30,
    },
    auditLogs,
  };
}


export async function loadAdminSiteThemesData() {
  const viewer = await requireAdminViewer();
  if (!IS_PRODUCTION && !IS_SUPABASE_CONFIGURED && viewer.isPreviewMode) {
    return {
      isPreviewMode: true,
      siteThemeConnectionsReady: true,
      activeTheme: DEFAULT_SITE_THEME,
      savedThemes: [],
      presets: SITE_THEME_PRESETS,
    };
  }

  const ctx = await requireAdminPage();
  const result = await ctx.supabase
    .from("site_themes")
    .select("id, name, description, preset_key, source_preset_key, light_source_theme_id, dark_source_theme_id, light_source_mode, dark_source_mode, is_preset, is_active, light_palette, dark_palette, created_at")
    .order("is_preset", { ascending: false })
    .order("name", { ascending: true });

  let siteThemeConnectionsReady = true;
  let data: Record<string, unknown>[];
  if (isMissingSiteThemeConnectionColumn(result.error)) {
    const legacyResult = await ctx.supabase
      .from("site_themes")
      .select("id, name, description, preset_key, source_preset_key, light_source_theme_id, dark_source_theme_id, is_preset, is_active, light_palette, dark_palette, created_at")
      .order("is_preset", { ascending: false })
      .order("name", { ascending: true });
    if (legacyResult.error) throw legacyResult.error;
    data = (legacyResult.data ?? []) as Record<string, unknown>[];
    siteThemeConnectionsReady = false;
  } else {
    if (result.error) throw result.error;
    data = (result.data ?? []) as Record<string, unknown>[];
  }

  const themes = data.map((row) => siteThemeFromDatabaseRow(row));
  return {
    isPreviewMode: false,
    siteThemeConnectionsReady,
    activeTheme: themes.find((theme) => theme.isActive) ?? DEFAULT_SITE_THEME,
    savedThemes: themes.filter((theme) => !theme.isPreset),
    presets: themes.filter((theme) => theme.isPreset),
  };
}

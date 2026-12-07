import "server-only";

import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getPageViewer, requireAdminPage, requireUserPage } from "@/lib/auth/guards";
import { countDueFlashcards } from "@/lib/data/flashcards";
import { getHomeData } from "@/lib/data/home";
import { getLabels, listLibraryModules, type LibraryModule } from "@/lib/data/modules";
import { listMyAttempts, type ChallengeListItem, type LeaderboardRow } from "@/lib/data/quiz";
import { IS_PRODUCTION, IS_SUPABASE_CONFIGURED } from "@/lib/env";
import { PSYCHOLOGY_COURSE_NAME } from "@/lib/course";
import { getAllowedDomains } from "@/lib/server/auth-helpers";
import type { Profile } from "@/types/db";

export type ViewerSummary = {
  profile: Profile;
  isPreviewMode: boolean;
  dueFlashcardsCount: number;
};

/** The app chrome's viewer: an account, or a guest (profile null, progress on the device). */
export type AppViewerSummary = {
  profile: Profile | null;
  isGuest: boolean;
  isPreviewMode: boolean;
  dueFlashcardsCount: number;
};

export type DashboardPayload = {
  /** null for guests. */
  profile: Profile | null;
  isGuest: boolean;
  isPreviewMode: boolean;
  continueReading: {
    id: string;
    slug: string;
    title: string;
    percent: number;
    last_section_id: string | null;
  }[];
  dueFlashcards: number;
  weeklyRank: { rank: number; score: number } | null;
  challenges: ChallengeListItem[];
  libraryModules: LibraryModule[];
  categories: { id: string; name: string; slug: string; position: number }[];
  subjects: { id: string; category_id: string; name: string; slug: string; position: number }[];
  weeklyLeaderboard: LeaderboardRow[];
  recentAttemptsCount: number;
};

/**
 * Default preview profile is strictly a `"student"` (matching 4.webp "A. Santos · Student")
 * so student views never leak admin navigation or capabilities.
 * Set `PREVIEW_ROLE=admin` or opt into `pq_preview_role=admin` locally when previewing `/admin/*` without Supabase.
 */
async function getPreviewProfile(): Promise<Profile> {
  let isAdminPreview =
    !IS_PRODUCTION && process.env.PREVIEW_ROLE === "admin";
  if (!IS_PRODUCTION && !IS_SUPABASE_CONFIGURED && !isAdminPreview) {
    try {
      const jar = await cookies();
      if (jar.get("pq_preview_role")?.value === "admin") {
        isAdminPreview = true;
      }
    } catch {
      // Static build collection without request context falls back to student.
    }
  }
  const role = isAdminPreview ? "admin" : "student";

  return {
    id: "00000000-0000-4000-8000-000000009001",
    username: "asantos",
    display_name: "A. Santos",
    avatar_url: null,
    course: PSYCHOLOGY_COURSE_NAME,
    year_level: 3,
    section: "3A",
    role,
    is_active: true,
    onboarded: true,
    tutorial_prompt_completed: true,
    username_changed_at: null,
    created_at: "2026-08-15T08:00:00.000Z",
  };
}

const PREVIEW_DASHBOARD: Omit<DashboardPayload, "profile" | "isPreviewMode" | "isGuest"> = {
  continueReading: [
    {
      id: "00000000-0000-4000-8000-000000001000",
      slug: "intro-to-conditioning",
      title: "Introduction to Conditioning",
      percent: 65,
      last_section_id: "00000000-0000-4000-8000-000000001002",
    },
    {
      id: "00000000-0000-4000-8000-000000001010",
      slug: "recruitment-and-selection",
      title: "Recruitment & Selection: Psychology Elective 4",
      percent: 40,
      last_section_id: "00000000-0000-4000-8000-000000001011",
    },
    {
      id: "00000000-0000-4000-8000-000000001020",
      slug: "cognitive-memory-systems",
      title: "Cognitive Memory Systems & Encoding",
      percent: 25,
      last_section_id: null,
    },
  ],
  dueFlashcards: 14,
  weeklyRank: { rank: 3, score: 485 },
  challenges: [
    {
      id: "00000000-0000-4000-8000-000000002000",
      title: "Conditioning Sprint",
      description: "Timed sprint covering Pavlovian classical conditioning, reinforcement schedules, and extinction.",
      question_types: ["multiple_choice", "identification", "true_false"],
      question_count: 10,
      time_limit_seconds: 180,
      is_active: true,
      starts_at: "2026-12-01T00:00:00.000Z",
      ends_at: null,
      best: { score: 485, duration_ms: 82_000 },
      playedThisWeek: true,
    },
    {
      id: "00000000-0000-4000-8000-000000002001",
      title: "Industrial-Organizational Terminology Blitz",
      description: "Fast-paced key-term identification across recruitment, job analysis, and psychometric selection.",
      question_types: ["multiple_choice", "identification"],
      question_count: 15,
      time_limit_seconds: 240,
      is_active: true,
      starts_at: "2026-12-02T00:00:00.000Z",
      ends_at: "2026-12-10T15:59:59.000Z",
      best: null,
      playedThisWeek: false,
    },
  ],
  libraryModules: [
    {
      id: "00000000-0000-4000-8000-000000001000",
      slug: "intro-to-conditioning",
      title: "Introduction to Conditioning",
      subtitle: "Classical and operant learning",
      difficulty: "beginner",
      year_levels: [1, 2],
      exam_periods: ["prelims"],
      cover_path: null,
      status: "published",
      published_at: "2026-11-20T08:00:00.000Z",
      subject: {
        id: "00000000-0000-4000-8000-000000000101",
        name: "Learning",
        category: { id: "00000000-0000-4000-8000-000000000001", name: "General Psychology", slug: "general-psychology" },
      },
      tags: [
        { id: "00000000-0000-4000-8000-000000000201", name: "behaviorism", slug: "behaviorism" },
        { id: "00000000-0000-4000-8000-000000000202", name: "conditioning", slug: "conditioning" },
      ],
      progress: { percent: 65, last_section_id: "00000000-0000-4000-8000-000000001002", completed_at: null },
    },
    {
      id: "00000000-0000-4000-8000-000000001010",
      slug: "recruitment-and-selection",
      title: "Recruitment & Selection",
      subtitle: "Psychology Elective 4 · Talent assessment & placement",
      difficulty: "intermediate",
      year_levels: [3, 4],
      exam_periods: ["midterms"],
      cover_path: null,
      status: "published",
      published_at: "2026-11-28T08:00:00.000Z",
      subject: {
        id: "00000000-0000-4000-8000-000000000105",
        name: "Industrial-Organizational",
        category: { id: "00000000-0000-4000-8000-000000000001", name: "General Psychology", slug: "general-psychology" },
      },
      tags: [
        { id: "00000000-0000-4000-8000-000000000203", name: "hr-selection", slug: "hr-selection" },
        { id: "00000000-0000-4000-8000-000000000204", name: "placement", slug: "placement" },
      ],
      progress: { percent: 40, last_section_id: "00000000-0000-4000-8000-000000001011", completed_at: null },
    },
    {
      id: "00000000-0000-4000-8000-000000001020",
      slug: "cognitive-memory-systems",
      title: "Cognitive Memory Systems & Encoding",
      subtitle: "Sensory, working, and long-term retrieval pathways",
      difficulty: "intermediate",
      year_levels: [2, 3],
      exam_periods: ["midterms"],
      cover_path: null,
      status: "published",
      published_at: "2026-11-25T08:00:00.000Z",
      subject: {
        id: "00000000-0000-4000-8000-000000000102",
        name: "Memory",
        category: { id: "00000000-0000-4000-8000-000000000001", name: "General Psychology", slug: "general-psychology" },
      },
      tags: [{ id: "00000000-0000-4000-8000-000000000205", name: "cognition", slug: "cognition" }],
      progress: { percent: 25, last_section_id: null, completed_at: null },
    },
    {
      id: "00000000-0000-4000-8000-000000001030",
      slug: "lifespan-attachment-theories",
      title: "Lifespan Development & Attachment",
      subtitle: "Bowlby, Ainsworth, and socio-emotional milestones",
      difficulty: "advanced",
      year_levels: [2, 3, 4],
      exam_periods: ["finals"],
      cover_path: null,
      status: "published",
      published_at: "2026-12-01T08:00:00.000Z",
      subject: {
        id: "00000000-0000-4000-8000-000000000103",
        name: "Lifespan Development",
        category: { id: "00000000-0000-4000-8000-000000000002", name: "Developmental Psychology", slug: "developmental-psychology" },
      },
      tags: [{ id: "00000000-0000-4000-8000-000000000206", name: "attachment", slug: "attachment" }],
      progress: { percent: 100, last_section_id: null, completed_at: "2026-12-02T14:20:00.000Z" },
    },
  ],
  categories: [
    { id: "00000000-0000-4000-8000-000000000001", name: "General Psychology", slug: "general-psychology", position: 1 },
    { id: "00000000-0000-4000-8000-000000000002", name: "Developmental Psychology", slug: "developmental-psychology", position: 2 },
    { id: "00000000-0000-4000-8000-000000000003", name: "Abnormal Psychology", slug: "abnormal-psychology", position: 3 },
  ],
  subjects: [
    { id: "00000000-0000-4000-8000-000000000101", category_id: "00000000-0000-4000-8000-000000000001", name: "Learning", slug: "learning", position: 1 },
    { id: "00000000-0000-4000-8000-000000000102", category_id: "00000000-0000-4000-8000-000000000001", name: "Memory", slug: "memory", position: 2 },
    { id: "00000000-0000-4000-8000-000000000103", category_id: "00000000-0000-4000-8000-000000000002", name: "Lifespan Development", slug: "lifespan-development", position: 1 },
    { id: "00000000-0000-4000-8000-000000000104", category_id: "00000000-0000-4000-8000-000000000003", name: "Psychopathology", slug: "psychopathology", position: 1 },
  ],
  weeklyLeaderboard: [
    { rank: 1, user_id: "u-1", name: "mreyes", avatar_url: null, score: 540, duration_ms: 68_000, is_me: false },
    { rank: 2, user_id: "u-2", name: "jdelacruz", avatar_url: null, score: 512, duration_ms: 74_500, is_me: false },
    { rank: 3, user_id: "00000000-0000-4000-8000-000000009001", name: "asantos", avatar_url: null, score: 485, duration_ms: 82_000, is_me: true },
    { rank: 4, user_id: "u-4", name: "kvelasco", avatar_url: null, score: 450, duration_ms: 91_200, is_me: false },
    { rank: 5, user_id: "u-5", name: "lramirez", avatar_url: null, score: 430, duration_ms: 96_000, is_me: false },
  ],
  recentAttemptsCount: 6,
};

/**
 * Guard + viewer profile for Student `(app)` pages/layouts.
 * Uses real `requireUserPage()` whenever Supabase is configured (and always in production).
 */
export async function requireViewer(nextPath?: string): Promise<ViewerSummary> {
  if (!IS_PRODUCTION && !IS_SUPABASE_CONFIGURED) {
    return {
      profile: await getPreviewProfile(),
      isPreviewMode: true,
      dueFlashcardsCount: PREVIEW_DASHBOARD.dueFlashcards,
    };
  }
  const ctx = await requireUserPage(nextPath);
  // The app chrome only needs the due-card badge: never load the whole home dashboard here
  // (this runs on every page of the app).
  const dueFlashcardsCount = await countDueFlashcards(ctx);
  return {
    profile: ctx.profile,
    isPreviewMode: false,
    dueFlashcardsCount,
  };
}

/**
 * Viewer for the student app chrome. Signing in is optional: guests get profile null
 * (see getPageViewer). Pages that need an account still call requireUserPage.
 */
export async function loadAppViewer(nextPath?: string): Promise<AppViewerSummary> {
  if (!IS_PRODUCTION && !IS_SUPABASE_CONFIGURED) {
    return {
      profile: await getPreviewProfile(),
      isGuest: false,
      isPreviewMode: true,
      dueFlashcardsCount: PREVIEW_DASHBOARD.dueFlashcards,
    };
  }
  const viewer = await getPageViewer(nextPath);
  return {
    profile: viewer.profile,
    isGuest: viewer.user === null,
    isPreviewMode: false,
    // The app chrome only needs the due-card badge (0 for guests: computed on the device).
    dueFlashcardsCount: await countDueFlashcards(viewer),
  };
}

/**
 * Guard for Admin `/admin/*` pages/layouts.
 * Matches `requireAdminPage()` in `src/lib/auth/guards.ts`: returns 404 (`notFound()`)
 * for non-admins so the admin area's existence is never revealed to students.
 */
export async function requireAdminViewer(): Promise<ViewerSummary> {
  if (!IS_PRODUCTION && !IS_SUPABASE_CONFIGURED) {
    await connection();
    const preview = await getPreviewProfile();
    if (preview.role !== "admin") {
      notFound();
    }
    return {
      profile: preview,
      isPreviewMode: true,
      dueFlashcardsCount: PREVIEW_DASHBOARD.dueFlashcards,
    };
  }
  const ctx = await requireAdminPage();
  return {
    profile: ctx.profile,
    isPreviewMode: false,
    dueFlashcardsCount: 0,
  };
}

/**
 * Reads `allowed_email_domains` from `app_settings` for the Register page
 * when Supabase + service role are configured.
 */
export async function loadAllowedSignupDomains(): Promise<string[]> {
  if (!IS_SUPABASE_CONFIGURED || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return [];
  }
  try {
    return await getAllowedDomains();
  } catch {
    return [];
  }
}

/**
 * Loads Student Dashboard data via the real Server Component helpers in `src/lib/data/*`
 * (`getHomeData`, `listLibraryModules`, `getLabels`, `listMyAttempts`).
 */
export async function loadDashboardData(): Promise<DashboardPayload> {
  if (!IS_PRODUCTION && !IS_SUPABASE_CONFIGURED) {
    return {
      profile: await getPreviewProfile(),
      isGuest: false,
      isPreviewMode: true,
      ...PREVIEW_DASHBOARD,
    };
  }

  const ctx = await getPageViewer();
  // getHomeData already loads the weekly leaderboard; reuse it instead of a second RPC.
  const [home, libraryModules, labels, recentAttempts] = await Promise.all([
    getHomeData(ctx),
    listLibraryModules(ctx, { sort: "newest" }),
    getLabels(ctx),
    listMyAttempts(ctx, 10),
  ]);
  const weeklyLeaderboard = home.weekly;

  return {
    profile: ctx.profile,
    isGuest: ctx.user === null,
    isPreviewMode: false,
    continueReading: home.continueReading,
    dueFlashcards: home.dueFlashcards,
    weeklyRank: home.weeklyRank,
    challenges: home.challenges,
    libraryModules,
    categories: labels.categories,
    subjects: labels.subjects,
    weeklyLeaderboard: weeklyLeaderboard.slice(0, 5),
    recentAttemptsCount: recentAttempts.length,
  };
}

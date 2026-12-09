import "server-only";

import type { ViewerContext } from "@/lib/auth/guards";
import type { DifficultyLevel, ModuleRow, SectionRow } from "@/types/db";

export type LibraryFilters = {
  category?: string; // category slug
  subject?: string; // subject id
  tags?: string[]; // tag slugs
  difficulty?: DifficultyLevel;
  year?: number;
  q?: string;
  sort?: "newest" | "az";
};

export type LibraryModule = Pick<
  ModuleRow,
  "id" | "slug" | "title" | "subtitle" | "difficulty" | "year_levels" | "exam_periods" | "cover_path" | "status" | "published_at"
> & {
  subject: { id: string; name: string; category: { id: string; name: string; slug: string } | null } | null;
  tags: { id: string; name: string; slug: string }[];
  progress: { percent: number; last_section_id: string | null; completed_at: string | null } | null;
};

/** Library listing. Reads go through the cookie client, so RLS decides visibility. */
export async function listLibraryModules(ctx: ViewerContext, f: LibraryFilters = {}): Promise<LibraryModule[]> {
  let subjectIds: string[] | null = null;
  if (f.category) {
    const { data: cat } = await ctx.supabase.from("categories").select("id").eq("slug", f.category).maybeSingle();
    if (!cat) return [];
    const { data: subs } = await ctx.supabase.from("subjects").select("id").eq("category_id", cat.id);
    subjectIds = (subs ?? []).map((s) => s.id as string);
    if (subjectIds.length === 0) return [];
  }

  let q = ctx.supabase
    .from("modules")
    .select(
      `id, slug, title, subtitle, difficulty, year_levels, exam_periods, cover_path, status, published_at,
       subject:subjects(id, name, category:categories(id, name, slug)),
       tags:module_tags(tag:tags(id, name, slug))`,
    )
    .is("deleted_at", null)
    .eq("status", "published") // admins browsing the library see what students see
    .limit(200);
  if (f.subject) q = q.eq("subject_id", f.subject);
  if (subjectIds) q = q.in("subject_id", subjectIds);
  if (f.difficulty) q = q.eq("difficulty", f.difficulty);
  if (f.year) q = q.contains("year_levels", [f.year]);
  if (f.q?.trim()) q = q.textSearch("search", f.q.trim().slice(0, 200), { type: "websearch", config: "english" });
  q = f.sort === "az" ? q.order("title") : q.order("published_at", { ascending: false, nullsFirst: false });

  // The caller's reading progress does not depend on the module list: fetch both at once.
  // Guests have none on the server (theirs stays in the browser).
  const [{ data, error }, { data: progress }] = await Promise.all([
    q,
    ctx.user
      ? ctx.supabase
          .from("reading_progress")
          .select("module_id, percent, last_section_id, completed_at")
          .eq("user_id", ctx.user.id)
      : Promise.resolve({ data: [] as { module_id: string; percent: number; last_section_id: string | null; completed_at: string | null }[] }),
  ]);
  if (error) {
    console.error("[listLibraryModules]", error.message);
    return [];
  }

  const byModule = new Map((progress ?? []).map((p) => [p.module_id as string, p]));

  type Raw = Omit<LibraryModule, "tags" | "progress" | "subject"> & {
    subject: LibraryModule["subject"] | LibraryModule["subject"][];
    tags: { tag: LibraryModule["tags"][number] | LibraryModule["tags"][number][] | null }[];
  };
  let modules = (data as unknown as Raw[]).map((m) => {
    const subject = Array.isArray(m.subject) ? (m.subject[0] ?? null) : m.subject;
    const tags = m.tags.flatMap((t) => (Array.isArray(t.tag) ? t.tag : t.tag ? [t.tag] : []));
    const p = byModule.get(m.id);
    return {
      ...m,
      subject,
      tags,
      progress: p ? { percent: p.percent, last_section_id: p.last_section_id, completed_at: p.completed_at } : null,
    } as LibraryModule;
  });
  if (f.tags?.length) modules = modules.filter((m) => f.tags!.every((slug) => m.tags.some((t) => t.slug === slug)));
  return modules;
}

export type ReaderModule = ModuleRow & {
  subject: { id: string; name: string; category: { id: string; name: string } | null } | null;
  authors: { name: string; position: number }[];
  tags: { id: string; name: string; slug: string }[];
  sections: Pick<SectionRow, "id" | "position" | "title" | "content">[];
  termNormalized: string[];
  progress: { percent: number; last_section_id: string | null } | null;
};

/** Module for the reader. Admins can open drafts (RLS allows it); trashed modules are hidden. */
export async function getReaderModule(ctx: ViewerContext, slugOrId: { slug?: string; id?: string }): Promise<ReaderModule | null> {
  let q = ctx.supabase
    .from("modules")
    .select(
      `*, subject:subjects(id, name, category:categories(id, name)),
       authors:module_authors(name, position),
       tags:module_tags(tag:tags(id, name, slug))`,
    )
    .is("deleted_at", null);
  q = slugOrId.id ? q.eq("id", slugOrId.id) : q.eq("slug", slugOrId.slug ?? "");
  const { data: mod } = await q.maybeSingle();
  if (!mod) return null;

  const [{ data: sections }, { data: terms }, { data: progress }] = await Promise.all([
    ctx.supabase.from("sections").select("id, position, title, content").eq("module_id", mod.id).is("deleted_at", null).order("position"),
    ctx.supabase.from("key_terms").select("normalized").eq("module_id", mod.id).eq("is_enabled", true),
    ctx.user
      ? ctx.supabase
          .from("reading_progress")
          .select("percent, last_section_id")
          .eq("user_id", ctx.user.id)
          .eq("module_id", mod.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const raw = mod as unknown as Omit<ReaderModule, "tags" | "subject"> & {
    tags: { tag: unknown }[] | null;
    subject: unknown;
  };
  return {
    ...raw,
    subject: (Array.isArray(raw.subject) ? raw.subject[0] : raw.subject) as ReaderModule["subject"],
    authors: [...(raw.authors ?? [])].sort((a, b) => a.position - b.position),
    tags: (raw.tags ?? []).flatMap((t) => (Array.isArray(t.tag) ? t.tag : t.tag ? [t.tag] : [])) as ReaderModule["tags"],
    sections: (sections ?? []) as ReaderModule["sections"],
    termNormalized: (terms ?? []).map((t) => t.normalized as string),
    progress: progress ?? null,
  };
}

export async function getLabels(ctx: ViewerContext) {
  const [c, s, t] = await Promise.all([
    ctx.supabase.from("categories").select("id, name, slug, position, created_at").order("position").order("name"),
    ctx.supabase.from("subjects").select("id, category_id, name, slug, position, created_at").order("position").order("name"),
    ctx.supabase.from("tags").select("id, name, slug, created_at").order("name"),
  ]);
  return {
    categories: (c.data ?? []) as { id: string; name: string; slug: string; position: number; created_at: string }[],
    subjects: (s.data ?? []) as { id: string; category_id: string; name: string; slug: string; position: number; created_at: string }[],
    tags: (t.data ?? []) as { id: string; name: string; slug: string; created_at: string }[],
  };
}

export type SearchHit = {
  module_id: string;
  slug: string;
  module_title: string;
  section_id: string;
  section_title: string | null;
  snippet: string;
  rank: number;
};

/** search_content results grouped by module. */
export async function searchContent(ctx: ViewerContext, q: string) {
  const query = q.trim().slice(0, 200);
  if (!query) return [];
  const { data, error } = await ctx.supabase.rpc("search_content", { q: query, p_limit: 30 });
  if (error) {
    console.error("[searchContent]", error.message);
    return [];
  }
  const groups = new Map<string, { slug: string; title: string; hits: SearchHit[] }>();
  for (const hit of (data ?? []) as SearchHit[]) {
    const g = groups.get(hit.module_id) ?? { slug: hit.slug, title: hit.module_title, hits: [] };
    g.hits.push(hit);
    groups.set(hit.module_id, g);
  }
  return Array.from(groups.values());
}

/** Split a ts_headline snippet on <mark> delimiters (render as React elements, never raw HTML). */
export function splitSnippet(snippet: string): { text: string; marked: boolean }[] {
  const out: { text: string; marked: boolean }[] = [];
  const parts = snippet.split(/(<mark>|<\/mark>)/);
  let marked = false;
  for (const p of parts) {
    if (p === "<mark>") marked = true;
    else if (p === "</mark>") marked = false;
    else if (p) out.push({ text: p, marked });
  }
  return out;
}

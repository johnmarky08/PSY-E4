import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { ActionError, check } from "@/lib/server/action";
import type { AuthContext } from "@/lib/auth/guards";
import { ContentValidationError, sanitizeDoc, type DocNode } from "@/lib/content/schema";
import { findIntroSectionId, splitSections } from "@/lib/content/split-sections";
import { buildTermList } from "@/lib/content/extract-terms";
import { collectImagePaths, isModuleImagePath, removedPaths } from "@/lib/content/image-paths";
import { slugify } from "@/lib/content/normalize";
import type { moduleMetaSchema } from "@/lib/validation/schemas";
import type { z } from "zod";

const MAX_MODULE_CHARS = 1_500_000;
const MAX_SECTION_JSON_BYTES = 10_000_000;
const BUCKET = "module-images";
const ORIGINALS_BUCKET = "module-originals";

type Meta = z.infer<typeof moduleMetaSchema>;

export function sanitizeOrThrow(doc: unknown, opts: Parameters<typeof sanitizeDoc>[1]): DocNode {
  try {
    return sanitizeDoc(doc, opts);
  } catch (err) {
    if (err instanceof ContentValidationError) throw new ActionError("VALIDATION", err.message);
    throw err;
  }
}

/** Unique module slug: slugify(title), then -2, -3, ... on collision. */
export async function uniqueModuleSlug(ctx: AuthContext, title: string): Promise<string> {
  const base = slugify(title, 90);
  const { data } = await ctx.supabase.from("modules").select("slug").like("slug", `${base}%`);
  const taken = new Set((data ?? []).map((r: { slug: string }) => r.slug));
  if (!taken.has(base)) return base;
  for (let n = 2; n < 10_000; n++) {
    const candidate = `${base}-${n}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${base}-${crypto.randomUUID().slice(0, 8)}`;
}

/** Image paths referenced by a module's manual questions and flashcards. */
async function manualImagePaths(moduleId: string): Promise<Set<string>> {
  const admin = createAdminClient();
  const [q, f] = await Promise.all([
    admin.from("manual_questions").select("prompt_image_path").eq("module_id", moduleId),
    admin.from("manual_flashcards").select("front_image_path, back_image_path").eq("module_id", moduleId),
  ]);
  const out = new Set<string>();
  for (const r of q.data ?? []) if (r.prompt_image_path) out.add(r.prompt_image_path);
  for (const r of f.data ?? []) {
    if (r.front_image_path) out.add(r.front_image_path);
    if (r.back_image_path) out.add(r.back_image_path);
  }
  return out;
}

export async function deleteImages(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  const { error } = await createAdminClient().storage.from(BUCKET).remove(paths);
  if (error) console.error("[images] delete failed", error.message);
}

/**
 * The save pipeline shared by saveModuleContent and createModule (Word import):
 * validate + sanitize, split sections, extract terms, call the atomic RPC,
 * then delete orphaned images.
 */
export async function persistModuleContent(
  ctx: AuthContext,
  moduleId: string,
  expectedUpdatedAt: string,
  meta: Meta,
  rawDoc: unknown,
): Promise<{ updatedAt: string; slug: string }> {
  const doc = sanitizeOrThrow(rawDoc, { profile: "module", moduleId });
  const footer = meta.footer ? sanitizeOrThrow(meta.footer, { profile: "footer" }) : null;
  if (meta.cover_path && !isModuleImagePath(meta.cover_path, moduleId)) {
    throw new ActionError("VALIDATION", "Invalid cover image.");
  }

  const { data: existing } = await ctx.supabase
    .from("sections")
    .select("id, content, deleted_at, position")
    .eq("module_id", moduleId)
    .order("position");
  const { data: mod } = await ctx.supabase
    .from("modules")
    .select("slug, cover_path")
    .eq("id", moduleId)
    .maybeSingle();
  if (!mod) throw new ActionError("NOT_FOUND");

  const activeExisting = (existing ?? []).filter((s) => !s.deleted_at);
  const sections = splitSections(doc, findIntroSectionId(activeExisting));

  let totalChars = 0;
  for (const s of sections) {
    totalChars += s.content_text.length;
    if (JSON.stringify(s.content).length > MAX_SECTION_JSON_BYTES) {
      throw new ActionError("VALIDATION", "A section is too large (max 1 MB). Split it with a Heading 1.");
    }
  }
  if (totalChars > MAX_MODULE_CHARS) throw new ActionError("VALIDATION", "Module is longer than 200,000 characters.");

  const { data: glossary } = await ctx.supabase
    .from("key_terms")
    .select("term, definition, section_id")
    .eq("module_id", moduleId)
    .eq("source", "glossary");
  const terms = buildTermList(
    sections,
    (glossary ?? [])
      .filter((g) => g.definition)
      .map((g) => ({ term: g.term, definition: g.definition as string, section_id: g.section_id })),
  );

  const tags = Array.from(new Map(meta.tags.map((name) => [slugify(name), { name, slug: slugify(name) }])).values());

  const updatedAt = check(
    await ctx.supabase.rpc("save_module_content", {
      p_module_id: moduleId,
      p_expected_updated_at: expectedUpdatedAt,
      p_meta: { ...meta, footer, tags },
      p_sections: sections,
      p_terms: terms,
    }),
  ) as string;

  // ---- orphaned images: before (all old sections + old cover) minus after
  const before = new Set<string>();
  for (const s of existing ?? []) collectImagePaths(s.content as DocNode, before);
  if (mod.cover_path) before.add(mod.cover_path);

  const after = new Set<string>();
  for (const s of sections) collectImagePaths(s.content, after);
  const keptIds = new Set(sections.map((s) => s.id));
  // sections that are now (or were already) in the trash keep their images for restore
  for (const s of existing ?? []) if (!keptIds.has(s.id)) collectImagePaths(s.content as DocNode, after);
  if (meta.cover_path) after.add(meta.cover_path);
  for (const p of await manualImagePaths(moduleId)) after.add(p);

  await deleteImages(removedPaths(before, after).filter((p) => p.startsWith(`${moduleId}/`)));
  return { updatedAt, slug: mod.slug };
}

/** List and delete every file under module-images/{moduleId}/. */
export async function deleteAllModuleImages(moduleId: string): Promise<void> {
  const storage = createAdminClient().storage.from(BUCKET);
  for (let i = 0; i < 100; i++) {
    const { data, error } = await storage.list(moduleId, { limit: 1000 });
    if (error || !data || data.length === 0) return;
    await storage.remove(data.map((f) => `${moduleId}/${f.name}`));
    if (data.length < 1000) return;
  }
}

/** List and delete retained source files under module-originals/{moduleId}/. */
export async function deleteAllModuleOriginals(moduleId: string): Promise<void> {
  const storage = createAdminClient().storage.from(ORIGINALS_BUCKET);
  const { data, error } = await storage.list(moduleId, { limit: 100 });
  if (error || !data?.length) return;
  const { error: removeError } = await storage.remove(
    data.map((file) => `${moduleId}/${file.name}`),
  );
  if (removeError) console.error("[module originals] delete failed", removeError.message);
}

/** Permanently delete a trashed module (files first, then the row; FKs cascade). */
export async function purgeModuleById(moduleId: string): Promise<void> {
  const admin = createAdminClient();
  const { data: mod } = await admin.from("modules").select("id, deleted_at").eq("id", moduleId).maybeSingle();
  if (!mod) throw new ActionError("NOT_FOUND");
  if (!mod.deleted_at) throw new ActionError("VALIDATION", "Move the module to the trash first.");
  await Promise.all([
    deleteAllModuleImages(moduleId),
    deleteAllModuleOriginals(moduleId),
  ]);
  check(await admin.from("modules").delete().eq("id", moduleId));
}

/**
 * Purge modules trashed longer than app_settings.trash_retention_days.
 * Runs when an admin opens /admin/trash (no paid scheduler needed).
 * Callers must have verified the admin already.
 */
export async function purgeExpiredModules(): Promise<number> {
  const admin = createAdminClient();
  const { data: setting } = await admin.from("app_settings").select("value").eq("key", "trash_retention_days").maybeSingle();
  const days = typeof setting?.value === "number" && setting.value > 0 ? setting.value : 30;
  const cutoff = new Date(Date.now() - days * 86_400_000).toISOString();
  const { data } = await admin.from("modules").select("id").lt("deleted_at", cutoff).limit(50);
  let n = 0;
  for (const m of data ?? []) {
    try {
      await purgeModuleById(m.id);
      n++;
    } catch (err) {
      console.error("[purgeExpired]", m.id, err);
    }
  }
  return n;
}

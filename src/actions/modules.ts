"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { ActionError, check, runAction } from "@/lib/server/action";
import { audit } from "@/lib/security/audit";
import {
  deleteAllModuleImages,
  deleteAllModuleOriginals,
  deleteImages,
  persistModuleContent,
  purgeExpiredModules,
  purgeModuleById,
  uniqueModuleSlug,
} from "@/lib/server/modules";
import { collectImagePaths, rewriteImagePrefix } from "@/lib/content/image-paths";
import type { BlockNode, DocNode } from "@/lib/content/schema";
import { uuid } from "@/lib/validation/common";
import { createModuleSchema, moduleMetaSchema, saveModuleSchema, setStatusSchema } from "@/lib/validation/schemas";
import type { ActionResult } from "@/lib/result";

function revalidateModule(slug?: string, id?: string) {
  revalidatePath("/", "layout");
  revalidatePath("/");
  revalidatePath("/study");
  if (slug) revalidatePath(`/study/${slug}`);
  revalidatePath("/search");
  revalidatePath("/practice");
  revalidatePath("/practice/flashcards");
  revalidatePath("/practice/weak-spots");
  revalidatePath("/challenge");
  revalidatePath("/challenge/leaderboard");
  revalidatePath("/account");
  revalidatePath("/account/progress");
  revalidatePath("/admin", "layout");
  revalidatePath("/admin");
  revalidatePath("/admin/modules");
  revalidatePath("/admin/trash");
  revalidatePath("/admin/challenges");
  if (id) {
    revalidatePath(`/admin/modules/${id}/edit`);
    revalidatePath(`/admin/modules/${id}/preview`);
    revalidatePath(`/admin/modules/${id}/questions`);
    revalidatePath(`/admin/modules/${id}/flashcards`);
    revalidatePath(`/admin/modules/${id}/report`);
  }
}

/**
 * Create a draft module. `id` can be pre-generated so document images and the
 * retained source file can be uploaded under the same module folder first.
 */
export async function createModule(input: unknown): Promise<ActionResult<{ id: string; slug: string; updatedAt: string }>> {
  return runAction("createModule", async () => {
    const ctx = await requireAdmin();
    const v = createModuleSchema.parse(input);
    const id = v.id ?? crypto.randomUUID();
    const slug = await uniqueModuleSlug(ctx, v.title);
    const originalMimeType = v.originalFile
      ? {
          docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          pdf: "application/pdf",
          pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        }[v.originalFile.kind]
      : null;
    const originalFilePath = v.originalFile
      ? `${id}/source.${v.originalFile.kind}`
      : null;

    const row = check(
      await ctx.supabase
        .from("modules")
        .insert({
          id,
          slug,
          title: v.title,
          status: "draft",
          ...(v.originalFile
            ? {
                original_format_kind: v.originalFile.kind,
                original_file_path: originalFilePath,
                original_file_name: v.originalFile.fileName,
                original_file_mime_type: originalMimeType,
                original_file_size: v.originalFile.size,
                original_projection_path:
                  v.originalFile.kind === "pdf" ? null : `${id}/projection.html`,
              }
            : {}),
          created_by: ctx.user.id,
          updated_by: ctx.user.id,
        })
        .select("id, slug, updated_at")
        .single(),
    ) as { id: string; slug: string; updated_at: string };

    let updatedAt = row.updated_at;
    try {
      if (v.doc !== undefined) {
        const meta = moduleMetaSchema.parse({ title: v.title });
        ({ updatedAt } = await persistModuleContent(ctx, row.id, row.updated_at, meta, v.doc));
      }
    } catch (error) {
      await Promise.all([
        deleteAllModuleImages(row.id),
        deleteAllModuleOriginals(row.id),
        createAdminClient().from("modules").delete().eq("id", row.id),
      ]);
      throw error;
    }

    revalidateModule(row.slug, row.id);
    return { id: row.id, slug: row.slug, updatedAt };
  });
}

export async function saveModuleContent(input: unknown): Promise<ActionResult<{ updatedAt: string }>> {
  return runAction("saveModuleContent", async () => {
    const ctx = await requireAdmin();
    const v = saveModuleSchema.parse(input);
    const { updatedAt, slug } = await persistModuleContent(ctx, v.moduleId, v.expectedUpdatedAt, v.meta, v.doc);
    revalidateModule(slug, v.moduleId);
    return { updatedAt };
  });
}

export async function setStatus(input: unknown): Promise<ActionResult<null>> {
  return runAction("setStatus", async () => {
    const ctx = await requireAdmin();
    const { moduleId, status } = setStatusSchema.parse(input);
    if (status === "published") {
      const { count } = await ctx.supabase
        .from("sections")
        .select("id", { count: "exact", head: true })
        .eq("module_id", moduleId)
        .is("deleted_at", null);
      if (!count) throw new ActionError("NO_SECTIONS");
    }
    const row = check(
      await ctx.supabase
        .from("modules")
        .update({ status, updated_by: ctx.user.id })
        .eq("id", moduleId)
        .is("deleted_at", null)
        .select("slug")
        .maybeSingle(),
    ) as { slug: string } | null;
    if (!row) throw new ActionError("NOT_FOUND");
    revalidateModule(row.slug, moduleId);
    return null;
  });
}

/** Copy a module (as a draft), including its images, terms, questions and flashcards. */
export async function duplicateModule(moduleId: unknown): Promise<ActionResult<{ id: string; slug: string }>> {
  return runAction("duplicateModule", async () => {
    const ctx = await requireAdmin();
    const id = uuid.parse(moduleId);
    const { data: src } = await ctx.supabase
      .from("modules")
      .select("id, title, cover_path")
      .eq("id", id)
      .maybeSingle();
    if (!src) throw new ActionError("NOT_FOUND");
    const { data: sections } = await ctx.supabase
      .from("sections")
      .select("id, position, title, content, content_text")
      .eq("module_id", id)
      .is("deleted_at", null)
      .order("position");

    const newId = crypto.randomUUID();
    const fromPrefix = `${id}/`;
    const toPrefix = `${newId}/`;

    // Copy every referenced file to the new module's folder.
    const admin = createAdminClient();
    const paths = new Set<string>();
    for (const s of sections ?? []) collectImagePaths(s.content as DocNode, paths);
    if (src.cover_path) paths.add(src.cover_path);
    const [{ data: qs }, { data: fs }] = await Promise.all([
      admin.from("manual_questions").select("prompt_image_path").eq("module_id", id),
      admin.from("manual_flashcards").select("front_image_path, back_image_path").eq("module_id", id),
    ]);
    for (const q of qs ?? []) if (q.prompt_image_path) paths.add(q.prompt_image_path);
    for (const f of fs ?? []) {
      if (f.front_image_path) paths.add(f.front_image_path);
      if (f.back_image_path) paths.add(f.back_image_path);
    }
    for (const p of paths) {
      if (!p.startsWith(fromPrefix)) continue;
      const { error } = await admin.storage.from("module-images").copy(p, toPrefix + p.slice(fromPrefix.length));
      if (error) console.error("[duplicateModule] copy failed", p, error.message);
    }

    const sectionMap: { old: string; new: string }[] = [];
    const newSections = (sections ?? []).map((s) => {
      const nid = crypto.randomUUID();
      sectionMap.push({ old: s.id, new: nid });
      let content = rewriteImagePrefix(s.content as DocNode, fromPrefix, toPrefix);
      const first = content.content[0];
      if (first?.type === "heading" && first.attrs.level === 1) {
        const heading: BlockNode = { ...first, attrs: { level: 1, sectionId: nid } };
        content = { type: "doc", content: [heading, ...content.content.slice(1)] };
      }
      return { id: nid, position: s.position, title: s.title, content, content_text: s.content_text };
    });

    const title = `${src.title} (copy)`.slice(0, 160);
    const slug = await uniqueModuleSlug(ctx, title);
    check(
      await ctx.supabase.rpc("duplicate_module", {
        p_source_id: id,
        p_new_id: newId,
        p_slug: slug,
        p_title: title,
        p_cover_path: src.cover_path?.startsWith(fromPrefix) ? toPrefix + src.cover_path.slice(fromPrefix.length) : null,
        p_sections: newSections,
        p_section_map: sectionMap,
      }),
    );
    revalidateModule(slug, newId);
    return { id: newId, slug };
  });
}

export async function trashModule(moduleId: unknown): Promise<ActionResult<null>> {
  return runAction("trashModule", async () => {
    const ctx = await requireAdmin();
    const id = uuid.parse(moduleId);
    const row = check(
      await ctx.supabase
        .from("modules")
        .update({ deleted_at: new Date().toISOString(), editing_by: null, editing_heartbeat_at: null, updated_by: ctx.user.id })
        .eq("id", id)
        .select("slug")
        .maybeSingle(),
    ) as { slug: string } | null;
    if (!row) throw new ActionError("NOT_FOUND");
    await audit({ actorId: ctx.user.id, action: "module_trashed", target: id });
    revalidateModule(row.slug, id);
    revalidatePath("/admin/trash");
    return null;
  });
}

export async function restoreModule(moduleId: unknown): Promise<ActionResult<null>> {
  return runAction("restoreModule", async () => {
    const ctx = await requireAdmin();
    const id = uuid.parse(moduleId);
    const row = check(
      await ctx.supabase.from("modules").update({ deleted_at: null, updated_by: ctx.user.id }).eq("id", id).select("slug").maybeSingle(),
    ) as { slug: string } | null;
    if (!row) throw new ActionError("NOT_FOUND");
    revalidateModule(row.slug, id);
    revalidatePath("/admin/trash");
    return null;
  });
}

export async function purgeModule(moduleId: unknown): Promise<ActionResult<null>> {
  return runAction("purgeModule", async () => {
    const ctx = await requireAdmin();
    const id = uuid.parse(moduleId);
    const { data: existing } = await ctx.supabase
      .from("modules")
      .select("slug")
      .eq("id", id)
      .maybeSingle();
    await purgeModuleById(id);
    await audit({ actorId: ctx.user.id, action: "module_purged", target: id });
    revalidateModule(existing?.slug, id);
    return null;
  });
}

export async function purgeExpired(): Promise<ActionResult<{ purged: number }>> {
  return runAction("purgeExpired", async () => {
    await requireAdmin();
    const purged = await purgeExpiredModules();
    if (purged) revalidateModule();
    return { purged };
  });
}

/** Restore a trashed section; it is appended to the end of the module. */
export async function restoreSection(sectionId: unknown): Promise<ActionResult<null>> {
  return runAction("restoreSection", async () => {
    const ctx = await requireAdmin();
    const id = uuid.parse(sectionId);
    const { data: section } = await ctx.supabase.from("sections").select("module_id").eq("id", id).maybeSingle();
    if (!section) throw new ActionError("NOT_FOUND");
    const { data: last } = await ctx.supabase
      .from("sections")
      .select("position")
      .eq("module_id", section.module_id)
      .is("deleted_at", null)
      .order("position", { ascending: false })
      .limit(1)
      .maybeSingle();
    check(
      await ctx.supabase.from("sections").update({ deleted_at: null, position: (last?.position ?? -1) + 1 }).eq("id", id),
    );
    // bump the module's concurrency token so open editors reload
    check(await ctx.supabase.from("modules").update({ updated_at: new Date().toISOString(), updated_by: ctx.user.id }).eq("id", section.module_id));
    revalidatePath("/admin/trash");
    revalidateModule(undefined, section.module_id);
    return null;
  });
}

export async function purgeSection(sectionId: unknown): Promise<ActionResult<null>> {
  return runAction("purgeSection", async () => {
    const ctx = await requireAdmin();
    const id = uuid.parse(sectionId);
    const { data: section } = await ctx.supabase
      .from("sections")
      .select("module_id, content, deleted_at")
      .eq("id", id)
      .maybeSingle();
    if (!section) throw new ActionError("NOT_FOUND");
    if (!section.deleted_at) throw new ActionError("VALIDATION", "Only trashed sections can be deleted permanently.");

    const mine = collectImagePaths(section.content as DocNode);
    const { data: others } = await ctx.supabase.from("sections").select("content").eq("module_id", section.module_id).neq("id", id);
    const stillUsed = new Set<string>();
    for (const s of others ?? []) collectImagePaths(s.content as DocNode, stillUsed);
    check(await ctx.supabase.from("sections").delete().eq("id", id));
    await deleteImages([...mine].filter((p) => !stillUsed.has(p)));
    revalidateModule(undefined, section.module_id);
    return null;
  });
}

"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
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

const uniqueModuleIds = z.array(uuid).min(1).max(50).refine((ids) => new Set(ids).size === ids.length, {
  message: "Module selections must be unique.",
});

const uniqueSectionIds = z.array(uuid).min(1).max(50).refine((ids) => new Set(ids).size === ids.length, {
  message: "Section selections must be unique.",
});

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

    await audit({ actorId: ctx.user.id, action: "module_created", target: row.id, details: { title: v.title } });
    revalidateModule(row.slug, row.id);
    return { id: row.id, slug: row.slug, updatedAt };
  });
}

export async function saveModuleContent(input: unknown): Promise<ActionResult<{ updatedAt: string }>> {
  return runAction("saveModuleContent", async () => {
    const ctx = await requireAdmin();
    const v = saveModuleSchema.parse(input);
    const { updatedAt, slug } = await persistModuleContent(ctx, v.moduleId, v.expectedUpdatedAt, v.meta, v.doc);
    await audit({ actorId: ctx.user.id, action: "module_updated", target: v.moduleId, details: { title: v.meta.title } });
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
        .select("slug, title")
        .maybeSingle(),
    ) as { slug: string; title: string } | null;
    if (!row) throw new ActionError("NOT_FOUND");
    await audit({
      actorId: ctx.user.id,
      action: status === "published" ? "module_published" : "module_unpublished",
      target: moduleId,
      details: { title: row.title },
    });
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
    await audit({
      actorId: ctx.user.id,
      action: "module_duplicated",
      target: newId,
      details: { title, sourceId: id, sourceTitle: src.title },
    });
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
        .select("slug, title")
        .maybeSingle(),
    ) as { slug: string; title: string } | null;
    if (!row) throw new ActionError("NOT_FOUND");
    await audit({ actorId: ctx.user.id, action: "module_trashed", target: id, details: { title: row.title } });
    revalidateModule(row.slug, id);
    revalidatePath("/admin/trash");
    return null;
  });
}

export async function trashModules(moduleIds: unknown): Promise<ActionResult<{ trashed: number }>> {
  return runAction("trashModules", async () => {
    const ctx = await requireAdmin();
    const ids = uniqueModuleIds.parse(moduleIds);
    const selected = check(
      await ctx.supabase.from("modules").select("id, slug, title, deleted_at").in("id", ids),
    ) as { id: string; slug: string; title: string; deleted_at: string | null }[];
    if (selected.length !== ids.length) throw new ActionError("NOT_FOUND");
    if (selected.some((item) => item.deleted_at)) {
      throw new ActionError("CONFLICT", "One or more selected modules are already in Trash. Refresh and try again.");
    }

    const updated = check(
      await ctx.supabase
        .from("modules")
        .update({
          deleted_at: new Date().toISOString(),
          editing_by: null,
          editing_heartbeat_at: null,
          updated_by: ctx.user.id,
        })
        .in("id", ids)
        .is("deleted_at", null)
        .select("id, slug"),
    ) as { id: string; slug: string }[];
    if (updated.length !== ids.length) throw new ActionError("CONFLICT");

    await audit({
      actorId: ctx.user.id,
      action: "modules_trashed",
      target: `${updated.length} module${updated.length === 1 ? "" : "s"}`,
      details: { ids, names: selected.map((item) => item.title) },
    });
    for (const item of updated) revalidateModule(item.slug, item.id);
    return { trashed: updated.length };
  });
}

export async function restoreModule(moduleId: unknown): Promise<ActionResult<null>> {
  return runAction("restoreModule", async () => {
    const ctx = await requireAdmin();
    const id = uuid.parse(moduleId);
    const row = check(
      await ctx.supabase.from("modules").update({ deleted_at: null, updated_by: ctx.user.id }).eq("id", id).select("slug, title").maybeSingle(),
    ) as { slug: string; title: string } | null;
    if (!row) throw new ActionError("NOT_FOUND");
    await audit({ actorId: ctx.user.id, action: "module_restored", target: id, details: { title: row.title } });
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
      .select("slug, title")
      .eq("id", id)
      .maybeSingle();
    await purgeModuleById(id);
    await audit({ actorId: ctx.user.id, action: "module_purged", target: id, details: { title: existing?.title ?? null } });
    revalidateModule(existing?.slug, id);
    return null;
  });
}

export async function purgeModules(moduleIds: unknown): Promise<ActionResult<{ purged: number }>> {
  return runAction("purgeModules", async () => {
    const ctx = await requireAdmin();
    const ids = uniqueModuleIds.parse(moduleIds);
    const selected = check(
      await ctx.supabase.from("modules").select("id, slug, title, deleted_at").in("id", ids),
    ) as { id: string; slug: string; title: string; deleted_at: string | null }[];
    if (selected.length !== ids.length) throw new ActionError("NOT_FOUND");
    if (selected.some((item) => !item.deleted_at)) {
      throw new ActionError("VALIDATION", "Move every selected module to Trash before deleting it forever.");
    }

    for (const item of selected) {
      await purgeModuleById(item.id);
      await audit({ actorId: ctx.user.id, action: "module_purged", target: item.id, details: { title: item.title } });
      revalidateModule(item.slug, item.id);
    }
    return { purged: selected.length };
  });
}

export async function purgeExpired(): Promise<ActionResult<{ purged: number }>> {
  return runAction("purgeExpired", async () => {
    const ctx = await requireAdmin();
    const purged = await purgeExpiredModules();
    if (purged) {
      await audit({ actorId: ctx.user.id, action: "trash_emptied_expired", details: { purged } });
      revalidateModule();
    }
    return { purged };
  });
}

/** Restore a trashed section; it is appended to the end of the module. */
export async function restoreSection(sectionId: unknown): Promise<ActionResult<null>> {
  return runAction("restoreSection", async () => {
    const ctx = await requireAdmin();
    const id = uuid.parse(sectionId);
    const { data: section } = await ctx.supabase.from("sections").select("module_id, title").eq("id", id).maybeSingle();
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
    await audit({
      actorId: ctx.user.id,
      action: "section_restored",
      target: id,
      details: { title: section.title, moduleId: section.module_id },
    });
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
      .select("module_id, title, content, deleted_at")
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
    await audit({
      actorId: ctx.user.id,
      action: "section_purged",
      target: id,
      details: { title: section.title, moduleId: section.module_id },
    });
    revalidateModule(undefined, section.module_id);
    return null;
  });
}

export async function purgeSections(sectionIds: unknown): Promise<ActionResult<{ purged: number }>> {
  return runAction("purgeSections", async () => {
    const ctx = await requireAdmin();
    const ids = uniqueSectionIds.parse(sectionIds);
    const selected = check(
      await ctx.supabase
        .from("sections")
        .select("id, module_id, content, deleted_at")
        .in("id", ids),
    ) as { id: string; module_id: string; content: unknown; deleted_at: string | null }[];
    if (selected.length !== ids.length) throw new ActionError("NOT_FOUND");
    if (selected.some((section) => !section.deleted_at)) {
      throw new ActionError("VALIDATION", "Only trashed sections can be deleted permanently.");
    }

    const selectedIds = new Set(ids);
    const moduleIds = Array.from(new Set(selected.map((section) => section.module_id)));
    const imagePaths = new Set<string>();
    for (const section of selected) collectImagePaths(section.content as DocNode, imagePaths);

    const remainingSections = check(
      await ctx.supabase
        .from("sections")
        .select("id, content")
        .in("module_id", moduleIds),
    ) as { id: string; content: unknown }[];
    const stillUsed = new Set<string>();
    for (const section of remainingSections) {
      if (!selectedIds.has(section.id)) collectImagePaths(section.content as DocNode, stillUsed);
    }

    const deleted = check(
      await ctx.supabase
        .from("sections")
        .delete()
        .in("id", ids)
        .not("deleted_at", "is", null)
        .select("id"),
    ) as { id: string }[];
    if (deleted.length !== ids.length) throw new ActionError("CONFLICT", "One or more sections changed. Refresh Trash and try again.");

    await deleteImages([...imagePaths].filter((path) => !stillUsed.has(path)));
    await audit({
      actorId: ctx.user.id,
      action: "sections_purged",
      target: `${deleted.length} section${deleted.length === 1 ? "" : "s"}`,
      details: { ids, count: deleted.length },
    });
    revalidatePath("/admin/trash");
    for (const moduleId of moduleIds) revalidateModule(undefined, moduleId);
    return { purged: deleted.length };
  });
}

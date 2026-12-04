"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/guards";
import { ActionError, check, runAction } from "@/lib/server/action";
import { slugify } from "@/lib/content/normalize";
import {
  categorySchema,
  deleteLabelSchema,
  mergeTagsSchema,
  subjectSchema,
  tagSchema,
} from "@/lib/validation/schemas";
import type { ActionResult } from "@/lib/result";

const revalidateLabels = () => {
  revalidatePath("/admin/labels");
  revalidatePath("/study");
};

export async function upsertCategory(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction("upsertCategory", async () => {
    const ctx = await requireAdmin();
    const v = categorySchema.parse(input);
    const values = { name: v.name, slug: slugify(v.name), position: v.position };
    const res = v.id
      ? await ctx.supabase.from("categories").update(values).eq("id", v.id).select("id").single()
      : await ctx.supabase.from("categories").insert(values).select("id").single();
    const row = check(res) as { id: string };
    revalidateLabels();
    return row;
  });
}

export async function upsertSubject(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction("upsertSubject", async () => {
    const ctx = await requireAdmin();
    const v = subjectSchema.parse(input);
    const values = { category_id: v.categoryId, name: v.name, slug: slugify(v.name), position: v.position };
    const res = v.id
      ? await ctx.supabase.from("subjects").update(values).eq("id", v.id).select("id").single()
      : await ctx.supabase.from("subjects").insert(values).select("id").single();
    const row = check(res) as { id: string };
    revalidateLabels();
    return row;
  });
}

export async function upsertTag(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction("upsertTag", async () => {
    const ctx = await requireAdmin();
    const v = tagSchema.parse(input);
    const values = { name: v.name, slug: slugify(v.name) };
    const res = v.id
      ? await ctx.supabase.from("tags").update(values).eq("id", v.id).select("id").single()
      : await ctx.supabase.from("tags").insert(values).select("id").single();
    const row = check(res) as { id: string };
    revalidateLabels();
    return row;
  });
}

/** Move every module from the source tags to the target tag, then delete the sources. */
export async function mergeTags(input: unknown): Promise<ActionResult<{ moved: number }>> {
  return runAction("mergeTags", async () => {
    const ctx = await requireAdmin();
    const { sourceIds, targetId } = mergeTagsSchema.parse(input);
    const sources = sourceIds.filter((id) => id !== targetId);
    if (sources.length === 0) return { moved: 0 };

    const { data: target } = await ctx.supabase.from("tags").select("id").eq("id", targetId).maybeSingle();
    if (!target) throw new ActionError("NOT_FOUND");

    const { data: links } = await ctx.supabase.from("module_tags").select("module_id").in("tag_id", sources);
    const moduleIds = Array.from(new Set((links ?? []).map((l) => l.module_id as string)));
    if (moduleIds.length) {
      check(
        await ctx.supabase
          .from("module_tags")
          .upsert(moduleIds.map((module_id) => ({ module_id, tag_id: targetId })), { ignoreDuplicates: true }),
      );
    }
    check(await ctx.supabase.from("tags").delete().in("id", sources)); // cascades old module_tags
    revalidateLabels();
    return { moved: moduleIds.length };
  });
}

/** Delete a label. Subjects in use (and categories with subjects) are refused with a count. */
export async function deleteLabel(input: unknown): Promise<ActionResult<null>> {
  return runAction("deleteLabel", async () => {
    const ctx = await requireAdmin();
    const { kind, id } = deleteLabelSchema.parse(input);

    if (kind === "subject") {
      const { count } = await ctx.supabase.from("modules").select("id", { count: "exact", head: true }).eq("subject_id", id);
      if (count) throw new ActionError("IN_USE", `This subject is used by ${count} module(s).`);
      check(await ctx.supabase.from("subjects").delete().eq("id", id));
    } else if (kind === "category") {
      const { count } = await ctx.supabase.from("subjects").select("id", { count: "exact", head: true }).eq("category_id", id);
      if (count) throw new ActionError("IN_USE", `This category still has ${count} subject(s).`);
      check(await ctx.supabase.from("categories").delete().eq("id", id));
    } else {
      check(await ctx.supabase.from("tags").delete().eq("id", id));
    }
    revalidateLabels();
    return null;
  });
}

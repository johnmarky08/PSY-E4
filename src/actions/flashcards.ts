"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guards";
import { ActionError, check, runAction } from "@/lib/server/action";
import { audit } from "@/lib/security/audit";
import { deleteImages } from "@/lib/server/modules";
import { isModuleImagePath } from "@/lib/content/image-paths";
import { uuid } from "@/lib/validation/common";
import { flashcardSchema, reorderSchema } from "@/lib/validation/schemas";
import type { ActionResult } from "@/lib/result";

type FlashcardInput = z.infer<typeof flashcardSchema>;

function toRow(v: FlashcardInput) {
  for (const p of [v.frontImagePath, v.backImagePath]) {
    if (p && !isModuleImagePath(p, v.moduleId)) throw new ActionError("VALIDATION", "Invalid image.");
  }
  return {
    module_id: v.moduleId,
    front: v.front,
    back: v.back,
    front_image_path: v.frontImagePath,
    back_image_path: v.backImagePath,
  };
}

const revalidateCards = (moduleId: string) => {
  revalidatePath(`/admin/modules/${moduleId}/flashcards`);
  revalidatePath("/practice");
  revalidatePath("/practice/flashcards");
  revalidatePath("/", "layout");
};

export async function createFlashcard(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction("createFlashcard", async () => {
    const ctx = await requireAdmin();
    const v = flashcardSchema.parse(input);
    const { data: last } = await ctx.supabase
      .from("manual_flashcards")
      .select("position")
      .eq("module_id", v.moduleId)
      .order("position", { ascending: false })
      .limit(1)
      .maybeSingle();
    const row = check(
      await ctx.supabase
        .from("manual_flashcards")
        .insert({ ...toRow(v), position: (last?.position ?? -1) + 1, created_by: ctx.user.id })
        .select("id")
        .single(),
    ) as { id: string };
    await audit({
      actorId: ctx.user.id,
      action: "flashcard_created",
      target: row.id,
      details: { moduleId: v.moduleId, front: v.front.slice(0, 80) },
    });
    revalidateCards(v.moduleId);
    return { id: row.id };
  });
}

export async function updateFlashcard(input: unknown): Promise<ActionResult<null>> {
  return runAction("updateFlashcard", async () => {
    const ctx = await requireAdmin();
    const { id, ...rest } = z.object({ id: uuid }).passthrough().parse(input) as { id: string } & Record<string, unknown>;
    const v = flashcardSchema.parse(rest);
    const { data: old } = await ctx.supabase
      .from("manual_flashcards")
      .select("module_id, front_image_path, back_image_path")
      .eq("id", id)
      .maybeSingle();
    if (!old || old.module_id !== v.moduleId) throw new ActionError("NOT_FOUND");
    check(await ctx.supabase.from("manual_flashcards").update(toRow(v)).eq("id", id));
    const stale = [old.front_image_path, old.back_image_path].filter(
      (p): p is string => Boolean(p) && p !== v.frontImagePath && p !== v.backImagePath,
    );
    await deleteImages(stale);
    await audit({
      actorId: ctx.user.id,
      action: "flashcard_updated",
      target: id,
      details: { moduleId: v.moduleId, front: v.front.slice(0, 80) },
    });
    revalidateCards(v.moduleId);
    return null;
  });
}

export async function deleteFlashcard(flashcardId: unknown): Promise<ActionResult<null>> {
  return runAction("deleteFlashcard", async () => {
    const ctx = await requireAdmin();
    const id = uuid.parse(flashcardId);
    const row = check(
      await ctx.supabase
        .from("manual_flashcards")
        .delete()
        .eq("id", id)
        .select("module_id, front, front_image_path, back_image_path")
        .maybeSingle(),
    ) as { module_id: string; front: string; front_image_path: string | null; back_image_path: string | null } | null;
    if (!row) throw new ActionError("NOT_FOUND");
    await audit({
      actorId: ctx.user.id,
      action: "flashcard_deleted",
      target: id,
      details: { moduleId: row.module_id, front: row.front.slice(0, 80) },
    });
    await deleteImages([row.front_image_path, row.back_image_path].filter((p): p is string => Boolean(p)));
    revalidateCards(row.module_id);
    return null;
  });
}

export async function reorderFlashcards(input: unknown): Promise<ActionResult<null>> {
  return runAction("reorderFlashcards", async () => {
    const ctx = await requireAdmin();
    const { moduleId, ids } = reorderSchema.parse(input);
    await Promise.all(
      ids.map((id, position) =>
        ctx.supabase.from("manual_flashcards").update({ position }).eq("id", id).eq("module_id", moduleId),
      ),
    );
    revalidateCards(moduleId);
    return null;
  });
}

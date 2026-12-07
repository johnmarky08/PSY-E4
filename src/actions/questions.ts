"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin, type AuthContext } from "@/lib/auth/guards";
import { ActionError, check, runAction } from "@/lib/server/action";
import { audit } from "@/lib/security/audit";
import { deleteImages } from "@/lib/server/modules";
import { isModuleImagePath } from "@/lib/content/image-paths";
import { buildPool } from "@/lib/quiz/pool";
import { NotEnoughQuestionsError, selectAndGenerate } from "@/lib/quiz/select";
import type { GeneratedItem, PoolTerm } from "@/lib/quiz/types";
import { questionType, uuid } from "@/lib/validation/common";
import { questionSchema, reorderSchema } from "@/lib/validation/schemas";
import type { ActionResult } from "@/lib/result";

type QuestionInput = z.infer<typeof questionSchema>;

async function assertSection(ctx: AuthContext, moduleId: string, sectionId: string | null) {
  if (!sectionId) return;
  const { data } = await ctx.supabase.from("sections").select("id").eq("id", sectionId).eq("module_id", moduleId).maybeSingle();
  if (!data) throw new ActionError("INVALID_SECTION");
}

function toRow(q: QuestionInput) {
  if (q.promptImagePath && !isModuleImagePath(q.promptImagePath, q.moduleId)) {
    throw new ActionError("VALIDATION", "Invalid image.");
  }
  const base = {
    module_id: q.moduleId,
    section_id: q.sectionId,
    type: q.type,
    prompt: q.prompt,
    prompt_image_path: q.promptImagePath,
    explanation: q.explanation,
    choices: null as unknown,
    correct_choice_id: null as string | null,
    answer: null as string | null,
    accepted_answers: [] as string[],
    is_true: null as boolean | null,
  };
  switch (q.type) {
    case "multiple_choice":
      return { ...base, choices: q.choices, correct_choice_id: q.correctChoiceId };
    case "identification":
      return { ...base, answer: q.answer, accepted_answers: q.acceptedAnswers };
    case "true_false":
      return { ...base, is_true: q.isTrue };
  }
}

const revalidateQuestions = (moduleId: string) => {
  revalidatePath(`/admin/modules/${moduleId}/questions`);
  revalidatePath("/practice");
  revalidatePath("/challenge");
  revalidatePath("/", "layout");
};

export async function createQuestion(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction("createQuestion", async () => {
    const ctx = await requireAdmin();
    const q = questionSchema.parse(input);
    await assertSection(ctx, q.moduleId, q.sectionId);
    const { data: last } = await ctx.supabase
      .from("manual_questions")
      .select("position")
      .eq("module_id", q.moduleId)
      .order("position", { ascending: false })
      .limit(1)
      .maybeSingle();
    const row = check(
      await ctx.supabase
        .from("manual_questions")
        .insert({ ...toRow(q), position: (last?.position ?? -1) + 1, created_by: ctx.user.id })
        .select("id")
        .single(),
    ) as { id: string };
    await audit({
      actorId: ctx.user.id,
      action: "question_created",
      target: row.id,
      details: { moduleId: q.moduleId, type: q.type, prompt: q.prompt.slice(0, 80) },
    });
    revalidateQuestions(q.moduleId);
    return { id: row.id };
  });
}

export async function updateQuestion(input: unknown): Promise<ActionResult<null>> {
  return runAction("updateQuestion", async () => {
    const ctx = await requireAdmin();
    const { id, ...rest } = z.object({ id: uuid }).passthrough().parse(input) as { id: string } & Record<string, unknown>;
    const q = questionSchema.parse(rest);
    await assertSection(ctx, q.moduleId, q.sectionId);
    const { data: old } = await ctx.supabase
      .from("manual_questions")
      .select("prompt_image_path, module_id")
      .eq("id", id)
      .maybeSingle();
    if (!old || old.module_id !== q.moduleId) throw new ActionError("NOT_FOUND");
    check(await ctx.supabase.from("manual_questions").update(toRow(q)).eq("id", id));
    if (old.prompt_image_path && old.prompt_image_path !== q.promptImagePath) await deleteImages([old.prompt_image_path]);
    await audit({
      actorId: ctx.user.id,
      action: "question_updated",
      target: id,
      details: { moduleId: q.moduleId, type: q.type, prompt: q.prompt.slice(0, 80) },
    });
    revalidateQuestions(q.moduleId);
    return null;
  });
}

export async function deleteQuestion(questionId: unknown): Promise<ActionResult<null>> {
  return runAction("deleteQuestion", async () => {
    const ctx = await requireAdmin();
    const id = uuid.parse(questionId);
    const row = check(
      await ctx.supabase.from("manual_questions").delete().eq("id", id).select("module_id, prompt, prompt_image_path").maybeSingle(),
    ) as { module_id: string; prompt: string; prompt_image_path: string | null } | null;
    if (!row) throw new ActionError("NOT_FOUND");
    if (row.prompt_image_path) await deleteImages([row.prompt_image_path]);
    await audit({
      actorId: ctx.user.id,
      action: "question_deleted",
      target: id,
      details: { moduleId: row.module_id, prompt: row.prompt.slice(0, 80) },
    });
    revalidateQuestions(row.module_id);
    return null;
  });
}

export async function reorderQuestions(input: unknown): Promise<ActionResult<null>> {
  return runAction("reorderQuestions", async () => {
    const ctx = await requireAdmin();
    const { moduleId, ids } = reorderSchema.parse(input);
    await Promise.all(
      ids.map((id, position) =>
        ctx.supabase.from("manual_questions").update({ position }).eq("id", id).eq("module_id", moduleId),
      ),
    );
    revalidateQuestions(moduleId);
    return null;
  });
}

export async function setQuestionHidden(input: unknown): Promise<ActionResult<null>> {
  return runAction("setQuestionHidden", async () => {
    const ctx = await requireAdmin();
    const { id, hidden } = z.object({ id: uuid, hidden: z.boolean() }).parse(input);
    const row = check(
      await ctx.supabase.from("manual_questions").update({ is_hidden: hidden }).eq("id", id).select("module_id, prompt").maybeSingle(),
    ) as { module_id: string; prompt: string } | null;
    if (!row) throw new ActionError("NOT_FOUND");
    await audit({
      actorId: ctx.user.id,
      action: hidden ? "question_hidden" : "question_shown",
      target: id,
      details: { moduleId: row.module_id, prompt: row.prompt.slice(0, 80) },
    });
    revalidateQuestions(row.module_id);
    return null;
  });
}

/** Sample of generated auto questions for one module (admin only; not saved). Includes answers. */
export async function previewAutoQuestions(input: unknown): Promise<ActionResult<{ items: GeneratedItem[]; poolSize: number }>> {
  return runAction("previewAutoQuestions", async () => {
    const ctx = await requireAdmin();
    const { moduleId, types, count } = z
      .object({
        moduleId: uuid,
        types: z.array(questionType).min(1).max(3).default(["multiple_choice", "identification", "true_false"]),
        count: z.number().int().min(1).max(50).default(10),
      })
      .parse(input);
    const { data: terms } = await ctx.supabase
      .from("key_terms")
      .select("id, module_id, section_id, term, normalized, sentence, definition, hidden_types, accepted_answers")
      .eq("module_id", moduleId)
      .eq("is_enabled", true);
    const { candidates, index } = buildPool({
      modules: [{ id: moduleId, question_mix: "auto_only" }],
      terms: (terms ?? []) as PoolTerm[],
      manualQuestions: [],
      types,
    });
    try {
      return { items: selectAndGenerate(candidates, index, types, count), poolSize: candidates.length };
    } catch (err) {
      if (err instanceof NotEnoughQuestionsError) return { items: [], poolSize: err.poolSize };
      throw err;
    }
  });
}

"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, type AuthContext } from "@/lib/auth/guards";
import { ActionError, check, runAction } from "@/lib/server/action";
import { audit } from "@/lib/security/audit";
import { normalizeTerm } from "@/lib/content/normalize";
import { findSentence } from "@/lib/content/extract-terms";
import { uuid } from "@/lib/validation/common";
import { glossaryTermSchema, suggestionSchema, updateTermSchema } from "@/lib/validation/schemas";
import type { ActionResult } from "@/lib/result";

async function loadSection(ctx: AuthContext, moduleId: string, sectionId: string) {
  const { data } = await ctx.supabase
    .from("sections")
    .select("id, module_id, content_text")
    .eq("id", sectionId)
    .eq("module_id", moduleId)
    .is("deleted_at", null)
    .maybeSingle();
  if (!data) throw new ActionError("INVALID_SECTION");
  return data;
}

function revalidateTerms(moduleId: string) {
  revalidatePath(`/admin/modules/${moduleId}/edit`);
  revalidatePath("/study", "layout");
  revalidatePath("/practice");
  revalidatePath("/practice/flashcards");
  revalidatePath("/", "layout");
}

/** Add a glossary term (merges into an existing bold term with the same normalized form). */
export async function addGlossaryTerm(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction("addGlossaryTerm", async () => {
    const ctx = await requireAdmin();
    const v = glossaryTermSchema.parse(input);
    const section = await loadSection(ctx, v.moduleId, v.sectionId);
    const normalized = normalizeTerm(v.term);
    if (!normalized) throw new ActionError("VALIDATION", "Term must contain letters or numbers.");
    const sentence = findSentence(section.content_text, v.term);

    const row = check(
      await ctx.supabase
        .from("key_terms")
        .upsert(
          {
            module_id: v.moduleId,
            section_id: v.sectionId,
            term: v.term,
            normalized,
            definition: v.definition,
            sentence,
            source: "glossary",
          },
          { onConflict: "module_id,normalized" },
        )
        .select("id")
        .single(),
    ) as { id: string };
    await audit({ actorId: ctx.user.id, action: "term_added", target: row.id, details: { moduleId: v.moduleId, name: v.term } });
    revalidateTerms(v.moduleId);
    return { id: row.id };
  });
}

export async function updateTerm(input: unknown): Promise<ActionResult<null>> {
  return runAction("updateTerm", async () => {
    const ctx = await requireAdmin();
    const { termId, ...fields } = updateTermSchema.parse(input);
    const patch: Record<string, unknown> = {};
    if (fields.is_enabled !== undefined) patch.is_enabled = fields.is_enabled;
    if (fields.definition !== undefined) patch.definition = fields.definition;
    if (fields.accepted_answers !== undefined) patch.accepted_answers = fields.accepted_answers;
    if (fields.hidden_types !== undefined) patch.hidden_types = fields.hidden_types;
    if (Object.keys(patch).length === 0) return null;
    const row = check(
      await ctx.supabase.from("key_terms").update(patch).eq("id", termId).select("module_id, term").maybeSingle(),
    ) as { module_id: string; term: string } | null;
    if (!row) throw new ActionError("NOT_FOUND");
    await audit({
      actorId: ctx.user.id,
      action: "term_updated",
      target: termId,
      details: { moduleId: row.module_id, name: row.term, changed: Object.keys(patch) },
    });
    revalidateTerms(row.module_id);
    return null;
  });
}

async function insertSuggestion(input: unknown, enabled: boolean): Promise<{ id: string }> {
  const ctx = await requireAdmin();
  const v = suggestionSchema.parse(input);
  await loadSection(ctx, v.moduleId, v.sectionId);
  const normalized = normalizeTerm(v.term);
  if (!normalized) throw new ActionError("VALIDATION", "Term must contain letters or numbers.");
  const row = check(
    await ctx.supabase
      .from("key_terms")
      .insert({
        module_id: v.moduleId,
        section_id: v.sectionId,
        term: v.term,
        normalized,
        sentence: v.sentence,
        source: "suggestion",
        is_enabled: enabled,
      })
      .select("id")
      .single(),
  ) as { id: string };
  revalidateTerms(v.moduleId);
  return row;
}

/** ✓ on a suggestion: stored as an enabled `suggestion` term. */
export async function acceptSuggestion(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction("acceptSuggestion", () => insertSuggestion(input, true));
}

/** ✗ on a suggestion: stored disabled so it is never suggested again. */
export async function dismissSuggestion(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction("dismissSuggestion", () => insertSuggestion(input, false));
}

/** Bold terms come back on the next save while still bold; disable them instead. */
export async function deleteTerm(termId: unknown): Promise<ActionResult<null>> {
  return runAction("deleteTerm", async () => {
    const ctx = await requireAdmin();
    const id = uuid.parse(termId);
    const row = check(
      await ctx.supabase.from("key_terms").delete().eq("id", id).select("module_id, term").maybeSingle(),
    ) as { module_id: string; term: string } | null;
    if (!row) throw new ActionError("NOT_FOUND");
    await audit({ actorId: ctx.user.id, action: "term_deleted", target: id, details: { moduleId: row.module_id, name: row.term } });
    revalidateTerms(row.module_id);
    return null;
  });
}

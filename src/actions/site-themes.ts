"use server";

import { revalidatePath, updateTag } from "next/cache";
import { requireAdmin } from "@/lib/auth/guards";
import { ActionError, check, runAction } from "@/lib/server/action";
import { audit } from "@/lib/security/audit";
import {
  copySiteThemeSchema,
  deleteSiteThemesSchema,
  saveSiteThemeSchema,
  selectSiteThemeSchema,
  updateSiteThemeConnectionSchema,
} from "@/lib/validation/site-theme";
import {
  applySiteThemeModeSource,
  siteThemeFromDatabaseRow,
  type SiteThemeRecord,
} from "@/lib/site-theme";
import type { ActionResult } from "@/lib/result";

function revalidateSiteThemes() {
  updateTag("site-theme");
  revalidatePath("/", "layout");
  revalidatePath("/admin/customize");
}

export async function saveSiteTheme(input: unknown): Promise<ActionResult<SiteThemeRecord>> {
  return runAction("saveSiteTheme", async () => {
    const ctx = await requireAdmin();
    const value = saveSiteThemeSchema.parse(input);
    const paletteValues = {
      name: value.name,
      description: value.description,
      source_preset_key: value.sourcePresetKey ?? null,
      light_source_theme_id: value.lightSourceThemeId ?? null,
      dark_source_theme_id: value.darkSourceThemeId ?? null,
      light_source_mode: value.lightSourceMode,
      dark_source_mode: value.darkSourceMode,
      light_palette: value.light,
      dark_palette: value.dark,
      updated_by: ctx.user.id,
    };

    let row: Record<string, unknown> | null;
    if (value.id) {
      const existing = check(
        await ctx.supabase
          .from("site_themes")
          .select("id, is_preset")
          .eq("id", value.id)
          .maybeSingle(),
      ) as { id: string; is_preset: boolean } | null;
      if (!existing) throw new ActionError("NOT_FOUND");
      if (existing.is_preset) {
        throw new ActionError("FORBIDDEN", "Preset colors and labels are protected. Copy a preset before editing its palette.");
      }
      row = check(
        await ctx.supabase
          .from("site_themes")
          .update(paletteValues)
          .eq("id", value.id)
          .eq("is_preset", false)
          .select("id, name, description, preset_key, source_preset_key, light_source_theme_id, dark_source_theme_id, light_source_mode, dark_source_mode, is_preset, is_active, light_palette, dark_palette, created_at")
          .maybeSingle(),
      ) as Record<string, unknown> | null;
      if (!row) throw new ActionError("NOT_FOUND");
    } else {
      row = check(
        await ctx.supabase
          .from("site_themes")
          .insert({
            ...paletteValues,
            is_preset: false,
            is_active: false,
            created_by: ctx.user.id,
          })
          .select("id, name, description, preset_key, source_preset_key, light_source_theme_id, dark_source_theme_id, light_source_mode, dark_source_mode, is_preset, is_active, light_palette, dark_palette, created_at")
          .single(),
      ) as Record<string, unknown>;
    }

    const theme = siteThemeFromDatabaseRow(row);
    await audit({
      actorId: ctx.user.id,
      action: value.id ? "site_theme_updated" : "site_theme_created",
      target: theme.id,
      details: { name: theme.name },
    });
    revalidateSiteThemes();
    return theme;
  });
}

export async function updateSiteThemeConnection(
  input: unknown,
): Promise<ActionResult<SiteThemeRecord>> {
  return runAction("updateSiteThemeConnection", async () => {
    const ctx = await requireAdmin();
    const value = updateSiteThemeConnectionSchema.parse(input);
    const existingRow = check(
      await ctx.supabase
        .from("site_themes")
        .select("id, name, description, preset_key, source_preset_key, light_source_theme_id, dark_source_theme_id, light_source_mode, dark_source_mode, is_preset, is_active, light_palette, dark_palette, created_at")
        .eq("id", value.themeId)
        .maybeSingle(),
    ) as Record<string, unknown> | null;
    if (!existingRow) throw new ActionError("NOT_FOUND");

    const sourceRow = value.sourceThemeId
      ? (check(
          await ctx.supabase
            .from("site_themes")
            .select("id, name, description, preset_key, source_preset_key, light_source_theme_id, dark_source_theme_id, light_source_mode, dark_source_mode, is_preset, is_active, light_palette, dark_palette, created_at")
            .eq("id", value.sourceThemeId)
            .maybeSingle(),
        ) as Record<string, unknown> | null)
      : null;
    if (value.sourceThemeId && !sourceRow) throw new ActionError("NOT_FOUND");

    const existingTheme = siteThemeFromDatabaseRow(existingRow);
    const sourceTheme = sourceRow ? siteThemeFromDatabaseRow(sourceRow) : null;
    const updatedTheme = applySiteThemeModeSource(
      existingTheme,
      value.mode,
      sourceTheme,
      value.sourceMode,
    );
    if (existingTheme.isPreset) {
      updatedTheme.sourcePresetKey = existingTheme.sourcePresetKey;
    }

    const row = check(
      await ctx.supabase
        .from("site_themes")
        .update({
          light_source_theme_id: updatedTheme.lightSourceThemeId,
          dark_source_theme_id: updatedTheme.darkSourceThemeId,
          light_source_mode: updatedTheme.lightSourceMode,
          dark_source_mode: updatedTheme.darkSourceMode,
          source_preset_key: updatedTheme.sourcePresetKey,
          light_palette: updatedTheme.light,
          dark_palette: updatedTheme.dark,
          updated_by: ctx.user.id,
        })
        .eq("id", value.themeId)
        .select("id, name, description, preset_key, source_preset_key, light_source_theme_id, dark_source_theme_id, light_source_mode, dark_source_mode, is_preset, is_active, light_palette, dark_palette, created_at")
        .maybeSingle(),
    ) as Record<string, unknown> | null;
    if (!row) throw new ActionError("NOT_FOUND");

    const theme = siteThemeFromDatabaseRow(row);
    await audit({
      actorId: ctx.user.id,
      action: "site_theme_connection_updated",
      target: theme.id,
      details: { mode: value.mode, sourceThemeId: value.sourceThemeId, sourceMode: value.sourceMode },
    });
    revalidateSiteThemes();
    return theme;
  });
}

export async function copySiteTheme(input: unknown): Promise<ActionResult<SiteThemeRecord>> {
  return runAction("copySiteTheme", async () => {
    const ctx = await requireAdmin();
    const value = copySiteThemeSchema.parse(input);
    const source = check(
      await ctx.supabase
        .from("site_themes")
        .select("id, name, description, preset_key, source_preset_key, light_source_theme_id, dark_source_theme_id, light_source_mode, dark_source_mode, is_preset, light_palette, dark_palette")
        .eq("id", value.presetId)
        .maybeSingle(),
    ) as Record<string, unknown> | null;
    if (!source || source.is_preset !== true || typeof source.preset_key !== "string") {
      throw new ActionError("NOT_FOUND");
    }

    const row = check(
      await ctx.supabase
        .from("site_themes")
        .insert({
          name: value.name ?? `${String(source.name)} copy`.slice(0, 60),
          description: source.description,
          source_preset_key: source.source_preset_key ?? source.preset_key,
          light_source_theme_id: source.light_source_theme_id ?? null,
          dark_source_theme_id: source.dark_source_theme_id ?? null,
          light_source_mode: source.light_source_mode ?? "light",
          dark_source_mode: source.dark_source_mode ?? "dark",
          is_preset: false,
          is_active: false,
          light_palette: source.light_palette,
          dark_palette: source.dark_palette,
          created_by: ctx.user.id,
          updated_by: ctx.user.id,
        })
        .select("id, name, description, preset_key, source_preset_key, light_source_theme_id, dark_source_theme_id, light_source_mode, dark_source_mode, is_preset, is_active, light_palette, dark_palette, created_at")
        .single(),
    ) as Record<string, unknown>;

    const theme = siteThemeFromDatabaseRow(row);
    await audit({ actorId: ctx.user.id, action: "site_theme_copied", target: theme.id, details: { sourcePreset: source.preset_key } });
    revalidateSiteThemes();
    return theme;
  });
}

export async function activateSiteTheme(input: unknown): Promise<ActionResult<null>> {
  return runAction("activateSiteTheme", async () => {
    const ctx = await requireAdmin();
    const { themeId } = selectSiteThemeSchema.parse(input);
    const theme = check(
      await ctx.supabase
        .from("site_themes")
        .select("id, name")
        .eq("id", themeId)
        .maybeSingle(),
    ) as { id: string; name: string } | null;
    if (!theme) throw new ActionError("NOT_FOUND");

    check(await ctx.supabase.rpc("activate_site_theme", { p_theme_id: themeId }));
    await audit({ actorId: ctx.user.id, action: "site_theme_activated", target: themeId, details: { name: theme.name } });
    revalidateSiteThemes();
    return null;
  });
}

export async function deleteSiteThemes(input: unknown): Promise<ActionResult<{ deleted: number }>> {
  return runAction("deleteSiteThemes", async () => {
    const ctx = await requireAdmin();
    const { themeIds } = deleteSiteThemesSchema.parse(input);
    const selected = check(
      await ctx.supabase
        .from("site_themes")
        .select("id, name, is_preset, is_active")
        .in("id", themeIds),
    ) as { id: string; name: string; is_preset: boolean; is_active: boolean }[];
    if (selected.length !== themeIds.length) throw new ActionError("NOT_FOUND");
    if (selected.some((theme) => theme.is_preset)) {
      throw new ActionError("FORBIDDEN", "Presets cannot be deleted. Only saved copies can be removed.");
    }

    if (selected.some((theme) => theme.is_active)) {
      const fallback = check(
        await ctx.supabase
          .from("site_themes")
          .select("id")
          .eq("preset_key", "default")
          .maybeSingle(),
      ) as { id: string } | null;
      if (!fallback) throw new ActionError("NOT_FOUND", "The default theme preset is missing.");
      check(await ctx.supabase.rpc("activate_site_theme", { p_theme_id: fallback.id }));
    }

    const deleted = check(
      await ctx.supabase
        .from("site_themes")
        .delete()
        .in("id", themeIds)
        .eq("is_preset", false)
        .select("id"),
    ) as { id: string }[];
    if (deleted.length !== themeIds.length) throw new ActionError("NOT_FOUND");

    await audit({
      actorId: ctx.user.id,
      action: "site_themes_deleted",
      target: `${themeIds.length} saved theme${themeIds.length === 1 ? "" : "s"}`,
      details: { ids: themeIds, names: selected.map((theme) => theme.name) },
    });
    revalidateSiteThemes();
    return { deleted: deleted.length };
  });
}

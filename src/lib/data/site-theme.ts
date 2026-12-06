import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  DEFAULT_SITE_THEME,
  siteThemeFromDatabaseRow,
  type SiteThemeRecord,
} from "@/lib/site-theme";
import { IS_SUPABASE_CONFIGURED } from "@/lib/env";
import { isMissingSiteThemeConnectionColumn } from "@/lib/site-theme-db-error";

const SITE_THEME_COLUMNS =
  "id, name, description, preset_key, source_preset_key, light_source_theme_id, dark_source_theme_id, light_source_mode, dark_source_mode, is_preset, is_active, light_palette, dark_palette, created_at";
const LEGACY_SITE_THEME_COLUMNS =
  "id, name, description, preset_key, source_preset_key, light_source_theme_id, dark_source_theme_id, is_preset, is_active, light_palette, dark_palette, created_at";

export async function getActiveSiteTheme(): Promise<SiteThemeRecord> {
  "use cache";
  cacheLife("hours");
  cacheTag("site-theme");

  if (!IS_SUPABASE_CONFIGURED) return DEFAULT_SITE_THEME;
  try {
    const supabase = createAdminClient();
    const result = await supabase
      .from("site_themes")
      .select(SITE_THEME_COLUMNS)
      .eq("is_active", true)
      .maybeSingle();
    if (!result.error) {
      return result.data
        ? siteThemeFromDatabaseRow(result.data as Record<string, unknown>)
        : DEFAULT_SITE_THEME;
    }

    if (isMissingSiteThemeConnectionColumn(result.error)) {
      const legacyResult = await supabase
        .from("site_themes")
        .select(LEGACY_SITE_THEME_COLUMNS)
        .eq("is_active", true)
        .maybeSingle();
      return legacyResult.data
        ? siteThemeFromDatabaseRow(legacyResult.data as Record<string, unknown>)
        : DEFAULT_SITE_THEME;
    }

    return DEFAULT_SITE_THEME;
  } catch {
    return DEFAULT_SITE_THEME;
  }
}

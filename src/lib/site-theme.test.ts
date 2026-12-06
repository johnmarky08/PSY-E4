import { describe, expect, it } from "vitest";
import {
  DEFAULT_SITE_THEME,
  SITE_THEME_PRESETS,
  applySiteThemeModeSource,
  normalizeThemePalette,
  siteThemeAccentForeground,
  siteThemeAccentText,
  siteThemeContrastRatio,
  siteThemeCssVariables,
  siteThemeFromDatabaseRow,
  siteThemePaletteContrastIssues,
} from "@/lib/site-theme";
import {
  saveSiteThemeSchema,
  updateSiteThemeConnectionSchema,
} from "@/lib/validation/site-theme";

describe("site theme utilities", () => {
  it("ships the immutable default, grayscale, and blue paired presets", () => {
    expect(SITE_THEME_PRESETS.map((theme) => theme.presetKey)).toEqual([
      "default",
      "grayscale",
      "blue",
    ]);
    expect(DEFAULT_SITE_THEME.light.accent).toBe("#245A1F");
    expect(DEFAULT_SITE_THEME.dark.page).toBe("#0B170D");
    expect(SITE_THEME_PRESETS.every((theme) => theme.isPreset)).toBe(true);
  });

  it("creates CSS variables for both modes without image customization tokens", () => {
    const variables = siteThemeCssVariables(DEFAULT_SITE_THEME) as unknown as Record<string, string>;
    expect(variables["--pq-site-page-light"]).toBe("#F3F6F0");
    expect(variables["--pq-site-soft-surface-dark"]).toBe("#102013");
    expect(variables["--pq-site-header-light"]).toBe(DEFAULT_SITE_THEME.light.header);
    expect(variables["--pq-site-accent-foreground-dark"]).toBe(
      siteThemeAccentForeground(DEFAULT_SITE_THEME.dark),
    );
    expect(variables["--pq-site-header-gradient-light"]).toContain(
      DEFAULT_SITE_THEME.light.header,
    );
    expect(variables["--pq-site-accent-gradient-light"]).toContain(
      DEFAULT_SITE_THEME.light.accent,
    );
    expect(variables["--pq-site-accent-soft-light"]).toContain(
      DEFAULT_SITE_THEME.light.accent,
    );
    expect(variables["--pq-site-accent-track-dark"]).toContain(
      DEFAULT_SITE_THEME.dark.accent,
    );

    const blue = SITE_THEME_PRESETS.find((theme) => theme.presetKey === "blue");
    expect(blue).toBeDefined();
    if (blue) {
      const blueVariables = siteThemeCssVariables(blue) as unknown as Record<string, string>;
      expect(blueVariables["--pq-site-header-gradient-light"]).toContain(blue.light.header);
      expect(blueVariables["--pq-site-header-gradient-light"]).toContain(blue.light.accent);
      expect(blueVariables["--pq-site-accent-gradient-dark"]).toContain(blue.dark.accent);
      expect(blueVariables["--pq-site-accent-soft-light"]).toContain(blue.light.accent);
      expect(blueVariables["--pq-site-accent-track-dark"]).toContain(blue.dark.accent);
      expect(blueVariables["--pq-site-header-gradient-light"]).not.toContain("#0F2E12");
    }

    expect(Object.keys(variables).some((key) => key.includes("image"))).toBe(false);
  });

  it("keeps accent text at WCAG AA contrast even when a saved palette has a bad foreground", () => {
    const blue = SITE_THEME_PRESETS.find((theme) => theme.presetKey === "blue");
    expect(blue).toBeDefined();
    if (!blue) return;

    const invalidLight = { ...blue.light, accentText: "#142B4A" };
    const invalidDark = { ...blue.dark, accentText: "#FFFFFF" };
    expect(siteThemeAccentText(invalidLight)).toBe("#FFFFFF");
    expect(siteThemeAccentText(invalidDark)).toBe("#000000");
    expect(siteThemeContrastRatio(siteThemeAccentText(invalidLight), invalidLight.accent)).toBeGreaterThanOrEqual(4.5);
    expect(siteThemeContrastRatio(siteThemeAccentText(invalidDark), invalidDark.accent)).toBeGreaterThanOrEqual(4.5);

    const variables = siteThemeCssVariables({
      ...blue,
      light: invalidLight,
      dark: invalidDark,
    }) as unknown as Record<string, string>;
    expect(variables["--pq-site-accent-text-light"]).toBe("#FFFFFF");
    expect(variables["--pq-site-accent-text-dark"]).toBe("#000000");
  });

  it("checks WCAG AA contrast across all built-in light and dark palette surfaces", () => {
    expect(siteThemeContrastRatio("#FFFFFF", "#000000")).toBeCloseTo(21, 5);
    for (const theme of SITE_THEME_PRESETS) {
      expect(siteThemePaletteContrastIssues(theme.light)).toEqual([]);
      expect(siteThemePaletteContrastIssues(theme.dark)).toEqual([]);
    }

    for (const theme of SITE_THEME_PRESETS) {
      for (const mode of ["light", "dark"] as const) {
        const palette = theme[mode];
        const accentForeground = siteThemeAccentForeground(palette);
        for (const surface of [palette.page, palette.surface, palette.softSurface]) {
          expect(siteThemeContrastRatio(accentForeground, surface)).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it("normalizes malformed palettes and ignores legacy image customization fields", () => {
    const normalized = normalizeThemePalette(
      { page: "red", text: "#000000", imageUrl: "https://legacy.example.test/background.jpg" },
      DEFAULT_SITE_THEME.light,
    );
    expect(normalized.page).toBe(DEFAULT_SITE_THEME.light.page);
    expect(normalized.text).toBe("#000000");
    expect("imageUrl" in normalized).toBe(false);
  });

  it("maps paired-mode source IDs from persisted rows", () => {
    const theme = siteThemeFromDatabaseRow({
      id: "theme-1",
      name: "Paired",
      light_source_theme_id: "source-light",
      dark_source_theme_id: "source-dark",
      light_source_mode: "dark",
      dark_source_mode: "light",
      light_palette: DEFAULT_SITE_THEME.light,
      dark_palette: DEFAULT_SITE_THEME.dark,
      is_preset: false,
      is_active: true,
    });
    expect(theme.lightSourceThemeId).toBe("source-light");
    expect(theme.darkSourceThemeId).toBe("source-dark");
    expect(theme.lightSourceMode).toBe("dark");
    expect(theme.darkSourceMode).toBe("light");
    expect(theme.isActive).toBe(true);
  });

  it("applies and records light/dark preset pairings, preserving custom colors when unlinked", () => {
    const customTheme = {
      ...DEFAULT_SITE_THEME,
      id: "custom-theme",
      name: "Custom pair",
      presetKey: null,
      sourcePresetKey: null,
      lightSourceThemeId: null,
      darkSourceThemeId: null,
      isPreset: false,
      isActive: false,
    };
    const blue = SITE_THEME_PRESETS.find((theme) => theme.presetKey === "blue");
    expect(blue).toBeDefined();
    if (!blue) return;

    const withLight = applySiteThemeModeSource(customTheme, "light", blue);
    expect(withLight.light).toEqual(blue.light);
    expect(withLight.lightSourceThemeId).toBe(blue.id);
    expect(withLight.sourcePresetKey).toBeNull();

    const crossMode = applySiteThemeModeSource(customTheme, "dark", blue, "light");
    expect(crossMode.dark).toEqual(blue.light);
    expect(crossMode.darkSourceThemeId).toBe(blue.id);
    expect(crossMode.darkSourceMode).toBe("light");

    const paired = applySiteThemeModeSource(withLight, "dark", blue);
    expect(paired.dark).toEqual(blue.dark);
    expect(paired.darkSourceThemeId).toBe(blue.id);
    expect(paired.sourcePresetKey).toBe("blue");

    const unlinked = applySiteThemeModeSource(paired, "light", null);
    expect(unlinked.light).toEqual(blue.light);
    expect(unlinked.lightSourceThemeId).toBeNull();
    expect(unlinked.sourcePresetKey).toBeNull();
  });
});

describe("site theme validation", () => {
  const baseTheme = {
    name: "Custom theme",
    description: "A saved theme",
    sourcePresetKey: null,
    lightSourceThemeId: null,
    darkSourceThemeId: null,
    light: DEFAULT_SITE_THEME.light,
    dark: DEFAULT_SITE_THEME.dark,
  };

  it("accepts paired valid palettes and strips legacy image customization fields", () => {
    const result = saveSiteThemeSchema.safeParse({
      ...baseTheme,
      light: { ...baseTheme.light, imageUrl: "https://legacy.example.test/background.jpg" },
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect("imageUrl" in result.data.light).toBe(false);
    }
  });

  it("rejects invalid colors and non-UUID source links", () => {
    expect(saveSiteThemeSchema.safeParse({
      ...baseTheme,
      light: { ...baseTheme.light, accent: "green" },
    }).success).toBe(false);
    expect(saveSiteThemeSchema.safeParse({
      ...baseTheme,
      lightSourceThemeId: "not-a-uuid",
    }).success).toBe(false);
  });

  it("rejects a palette foreground that misses the WCAG AA contrast threshold", () => {
    const result = saveSiteThemeSchema.safeParse({
      ...baseTheme,
      light: { ...baseTheme.light, muted: "#9EB98D" },
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((issue) =>
        issue.path[0] === "light" &&
        issue.path[1] === "muted" &&
        issue.message.includes("at least 4.5:1"),
      )).toBe(true);
    }
  });

  it("validates independently saved light/dark source connections", () => {
    expect(updateSiteThemeConnectionSchema.safeParse({
      themeId: "00000000-0000-4000-8000-000000000010",
      mode: "light",
      sourceThemeId: SITE_THEME_PRESETS[1].id,
      sourceMode: "dark",
    }).success).toBe(true);
    expect(updateSiteThemeConnectionSchema.safeParse({
      themeId: "00000000-0000-4000-8000-000000000010",
      mode: "both",
      sourceThemeId: null,
      sourceMode: "light",
    }).success).toBe(false);
  });
});

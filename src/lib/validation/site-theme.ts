import { z } from "zod";
import { cleanText } from "./common";
import { siteThemePaletteContrastIssues } from "@/lib/site-theme";

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a six-digit hex color.");

const siteThemePaletteSchema = z
  .object({
    page: hexColor,
    surface: hexColor,
    softSurface: hexColor,
    text: hexColor,
    muted: hexColor,
    accent: hexColor,
    accentText: hexColor,
    border: hexColor,
    header: hexColor,
    headerText: hexColor,
  })
  .superRefine((palette, context) => {
    for (const issue of siteThemePaletteContrastIssues(palette)) {
      context.addIssue({
        code: "custom",
        path: [issue.foreground],
        message: `${issue.foregroundLabel} on ${issue.backgroundLabel} needs at least 4.5:1 contrast (currently ${issue.ratio}:1).`,
      });
    }
  });

export const saveSiteThemeSchema = z.object({
  id: z.uuid().optional(),
  name: cleanText(60, 1),
  description: cleanText(180).nullable().optional().transform((value) => value ?? ""),
  sourcePresetKey: z.enum(["default", "grayscale", "blue"]).nullable().default(null),
  lightSourceThemeId: z.uuid().nullable().default(null),
  darkSourceThemeId: z.uuid().nullable().default(null),
  lightSourceMode: z.enum(["light", "dark"]).default("light"),
  darkSourceMode: z.enum(["light", "dark"]).default("dark"),
  light: siteThemePaletteSchema,
  dark: siteThemePaletteSchema,
});

export const copySiteThemeSchema = z.object({
  presetId: z.uuid(),
  name: cleanText(60, 1).optional(),
});

export const selectSiteThemeSchema = z.object({ themeId: z.uuid() });

export const updateSiteThemeConnectionSchema = z.object({
  themeId: z.uuid(),
  mode: z.enum(["light", "dark"]),
  sourceThemeId: z.uuid().nullable(),
  sourceMode: z.enum(["light", "dark"]),
});

export const deleteSiteThemesSchema = z.object({
  themeIds: z.array(z.uuid()).min(1).max(50).refine((ids) => new Set(ids).size === ids.length, {
    message: "Theme selections must be unique.",
  }),
});

export type SaveSiteThemeInput = z.infer<typeof saveSiteThemeSchema>;

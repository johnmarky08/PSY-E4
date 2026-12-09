"use client";

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  Eye,
  Link2,
  Loader2,
  Palette,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  activateSiteTheme,
  copySiteTheme,
  deleteSiteThemes,
  saveSiteTheme,
  updateSiteThemeConnection,
} from "@/actions/site-themes";
import { dialog } from "@/components/ui/Dialog";
import { AnimatedSelect, type SelectOption } from "@/components/ui/AnimatedSelect";
import { AnimatedContentSwap } from "@/components/ui/MotionPrimitives";
import { invalidateRenderedRoutes } from "@/components/ui/NavigationFeedback";
import { toast } from "@/components/ui/Toaster";
import {
  ModuleDeleteProgress,
  waitForModuleDeleteCompletion,
} from "@/components/admin/ModuleDeleteProgress";
import {
  DEFAULT_SITE_THEME,
  applySiteThemeModeSource,
  normalizeThemePalette,
  siteThemeDraftFromRecord,
  siteThemePaletteContrastIssues,
  type SiteThemeDraft,
  type SiteThemePalette,
  type SiteThemeRecord,
} from "@/lib/site-theme";
import {
  getPreviewActiveSiteThemeSnapshot,
  getPreviewPresetOverridesSnapshot,
  getPreviewSiteThemesSnapshot,
  setPreviewActiveSiteTheme,
  setPreviewSiteThemes,
  subscribePreviewThemeStore,
} from "@/lib/site-theme-storage";
import { saveSiteThemeSchema } from "@/lib/validation/site-theme";
import { getPreferredScrollBehavior } from "@/lib/scroll-behavior";

type PaletteKey = keyof SiteThemePalette;
type Mode = "light" | "dark";
type ThemeModeConnection = {
  source: SiteThemeRecord | null;
  sourceMode: Mode;
  isLinked: boolean;
};

function modeSourceOptions(
  sources: SiteThemeRecord[],
  targetMode: Mode,
  currentPalette: SiteThemePalette,
): SelectOption[] {
  return [
    {
      value: "__current__",
      label: "Custom Palette (Unlink)",
      sublabel: `Keep this ${targetMode} palette without a linked source.`,
      colorDot: currentPalette.accent,
    },
    ...sources.flatMap((source) =>
      (["light", "dark"] as const).map((sourceMode) => ({
        value: `${source.id}::${sourceMode}`,
        label: `${source.name} · ${sourceMode}`,
        sublabel: `${source.isPreset ? "Built-in preset" : "Saved theme"} · ${sourceMode} palette${sourceMode === targetMode ? "" : ` → ${targetMode} mode`}`,
        colorDot: source[sourceMode].accent,
      })),
    ),
  ];
}

function getThemeModeConnection(
  theme: SiteThemeRecord,
  mode: Mode,
  sources: SiteThemeRecord[],
): ThemeModeConnection {
  const sourceId = mode === "light" ? theme.lightSourceThemeId : theme.darkSourceThemeId;
  return {
    source: sourceId === theme.id
      ? theme
      : sources.find((source) => source.id === sourceId) ?? null,
    sourceMode: mode === "light" ? theme.lightSourceMode : theme.darkSourceMode,
    isLinked: Boolean(sourceId),
  };
}

const PALETTE_FIELDS: { key: PaletteKey; label: string }[] = [
  { key: "page", label: "Page Background" },
  { key: "surface", label: "Card / Surface" },
  { key: "softSurface", label: "Soft Surface" },
  { key: "text", label: "Primary Text" },
  { key: "muted", label: "Muted Text" },
  { key: "accent", label: "Accent / Buttons" },
  { key: "accentText", label: "Accent Text" },
  { key: "border", label: "Borders" },
  { key: "header", label: "Header / Hero Background" },
  { key: "headerText", label: "Header / Hero Text" },
];

function blankDraft(): SiteThemeDraft {
  return {
    name: "Untitled Theme",
    description: "",
    sourcePresetKey: "default",
    lightSourceThemeId: DEFAULT_SITE_THEME.id,
    darkSourceThemeId: DEFAULT_SITE_THEME.id,
    lightSourceMode: "light",
    darkSourceMode: "dark",
    light: { ...DEFAULT_SITE_THEME.light },
    dark: { ...DEFAULT_SITE_THEME.dark },
  };
}

function ThemeSwatches({ theme }: { theme: SiteThemeRecord }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2" aria-label={`Light and dark color samples for ${theme.name}`}>
      {(["light", "dark"] as const).map((mode) => (
        <div key={mode} className="flex items-center gap-1.5" title={`${mode} mode`}>
          <span className="text-[10px] font-semibold uppercase text-[#606F49]">{mode === "light" ? "L" : "D"}</span>
          {(["page", "surface", "accent", "text"] as const).map((key) => (
            <span
              key={key}
              className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/10 shadow-sm sm:h-4 sm:w-4"
              style={{ backgroundColor: theme[mode][key] }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

function ThemeModePreview({
  theme,
  mode,
  connection,
}: {
  theme: SiteThemeRecord;
  mode: Mode;
  connection: ThemeModeConnection;
}) {
  const { source, sourceMode, isLinked } = connection;
  const palette = source?.[sourceMode] ?? theme[mode];
  const sourceTitle = source
    ? source.id === theme.id
      ? "This theme"
      : source.name
    : isLinked
      ? "Source unavailable"
      : "Custom palette";
  const sourceDetail = source
    ? source.id === theme.id
      ? `This theme’s ${sourceMode} palette`
      : `${sourceMode} palette → ${mode} mode`
    : isLinked
      ? `The linked ${sourceMode} source could not be found`
      : `This theme’s current ${mode} palette`;

  return (
    <div
      className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-black/10 px-3 py-2.5"
      style={{ backgroundColor: palette.softSurface, color: palette.text }}
    >
      <div className="min-w-0">
        <p className="truncate text-xs font-bold" style={{ color: palette.text }}>
          {sourceTitle}
        </p>
        <p className="mt-0.5 truncate text-[10px]" style={{ color: palette.muted }}>
          {sourceDetail}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1" aria-hidden="true">
        {(["page", "surface", "accent"] as const).map((key) => (
          <span
            key={key}
            className="h-5 w-5 rounded-full border border-black/10"
            style={{ backgroundColor: palette[key] }}
          />
        ))}
      </div>
    </div>
  );
}

function ThemePreview({ theme, mode }: { theme: SiteThemeRecord; mode: Mode }) {
  const palette = theme[mode];
  return (
    <div
      className="overflow-hidden rounded-2xl border shadow-sm"
      style={{
        backgroundColor: palette.page,
        color: palette.text,
        borderColor: palette.border,
      }}
    >
      <div
        className="relative flex min-h-20 items-end justify-between gap-3 overflow-hidden px-4 py-3"
        style={{
          backgroundColor: palette.header,
          color: palette.headerText,
        }}
      >
        <div className="min-w-0">
          <p className="truncate text-[10px] font-semibold uppercase tracking-[0.2em] opacity-75">PSY E4 · STUDY SPACE</p>
          <p className="mt-1 text-base font-bold leading-snug sm:text-lg">A calmer way to learn</p>
        </div>
        <span className="shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-bold" style={{ backgroundColor: palette.accent, color: palette.accentText }}>
          {mode === "light" ? "Light mode" : "Dark mode"}
        </span>
      </div>
      <div className="grid gap-3 p-4 sm:grid-cols-[1fr_auto]">
        <div className="min-w-0 rounded-xl border p-3" style={{ borderColor: palette.border, backgroundColor: palette.surface }}>
          <p className="text-sm font-bold">Psychology of learning</p>
          <p className="mt-1 text-xs leading-relaxed" style={{ color: palette.muted }}>
            Clear notes, thoughtful practice, and a focused study routine.
          </p>
        </div>
        <button type="button" tabIndex={-1} aria-hidden="true" className="min-h-10 whitespace-nowrap rounded-xl px-4 text-xs font-bold" style={{ backgroundColor: palette.accent, color: palette.accentText }}>
          Continue Studying
        </button>
      </div>
    </div>
  );
}

function recordFromDraft(
  id: string,
  draft: SiteThemeDraft,
  isActive: boolean,
): SiteThemeRecord {
  return {
    id,
    name: draft.name,
    description: draft.description,
    presetKey: null,
    sourcePresetKey: draft.sourcePresetKey,
    lightSourceThemeId: draft.lightSourceThemeId,
    darkSourceThemeId: draft.darkSourceThemeId,
    lightSourceMode: draft.lightSourceMode,
    darkSourceMode: draft.darkSourceMode,
    isPreset: false,
    isActive,
    light: { ...draft.light },
    dark: { ...draft.dark },
    createdAt: new Date().toISOString(),
  };
}

function normalizePreviewTheme(value: unknown): SiteThemeRecord | null {
  if (!value || typeof value !== "object") return null;
  const theme = value as Partial<SiteThemeRecord>;
  if (typeof theme.id !== "string" || typeof theme.name !== "string") return null;
  return {
    ...DEFAULT_SITE_THEME,
    ...theme,
    id: theme.id,
    name: theme.name,
    description: typeof theme.description === "string" ? theme.description : "",
    presetKey: typeof theme.presetKey === "string" ? theme.presetKey : null,
    sourcePresetKey: typeof theme.sourcePresetKey === "string" ? theme.sourcePresetKey : null,
    lightSourceThemeId: typeof theme.lightSourceThemeId === "string" ? theme.lightSourceThemeId : null,
    darkSourceThemeId: typeof theme.darkSourceThemeId === "string" ? theme.darkSourceThemeId : null,
    lightSourceMode: theme.lightSourceMode === "dark" ? "dark" : "light",
    darkSourceMode: theme.darkSourceMode === "light" ? "light" : "dark",
    isPreset: theme.isPreset === true,
    isActive: theme.isActive === true,
    light: normalizeThemePalette(theme.light, DEFAULT_SITE_THEME.light),
    dark: normalizeThemePalette(theme.dark, DEFAULT_SITE_THEME.dark),
    createdAt: typeof theme.createdAt === "string" ? theme.createdAt : null,
  };
}

function parsePreviewThemesSnapshot(snapshot: string): SiteThemeRecord[] {
  try {
    const value: unknown = JSON.parse(snapshot);
    if (!Array.isArray(value)) return [];
    return value
      .map(normalizePreviewTheme)
      .filter((theme): theme is SiteThemeRecord => Boolean(theme && !theme.isPreset));
  } catch {
    return [];
  }
}

function parsePreviewPresetOverridesSnapshot(snapshot: string): SiteThemeRecord[] {
  try {
    const value: unknown = JSON.parse(snapshot);
    if (!Array.isArray(value)) return [];
    return value
      .map(normalizePreviewTheme)
      .filter((theme): theme is SiteThemeRecord => Boolean(theme?.isPreset));
  } catch {
    return [];
  }
}

function parsePreviewActiveThemeSnapshot(snapshot: string): SiteThemeRecord | null {
  if (!snapshot) return null;
  try {
    return normalizePreviewTheme(JSON.parse(snapshot));
  } catch {
    return null;
  }
}

function matchesRenderedTheme(expected: SiteThemeRecord, actual: SiteThemeRecord) {
  const palettesMatch = (mode: Mode) =>
    PALETTE_FIELDS.every(({ key }) => expected[mode][key] === actual[mode][key]);

  return expected.id === actual.id &&
    expected.name === actual.name &&
    expected.description === actual.description &&
    expected.sourcePresetKey === actual.sourcePresetKey &&
    expected.presetKey === actual.presetKey &&
    expected.isPreset === actual.isPreset &&
    expected.lightSourceThemeId === actual.lightSourceThemeId &&
    expected.darkSourceThemeId === actual.darkSourceThemeId &&
    expected.lightSourceMode === actual.lightSourceMode &&
    expected.darkSourceMode === actual.darkSourceMode &&
    palettesMatch("light") &&
    palettesMatch("dark");
}

export function AdminSiteThemesClient({
  isPreviewMode,
  siteThemeConnectionsReady = true,
  activeTheme: serverActiveTheme,
  savedThemes: serverSavedThemes,
  presets: serverPresets,
}: {
  isPreviewMode: boolean;
  siteThemeConnectionsReady?: boolean;
  activeTheme: SiteThemeRecord;
  savedThemes: SiteThemeRecord[];
  presets: SiteThemeRecord[];
}) {
  const router = useRouter();
  const previewThemesSnapshot = useSyncExternalStore(
    subscribePreviewThemeStore,
    getPreviewSiteThemesSnapshot,
    () => "[]",
  );
  const previewActiveThemeSnapshot = useSyncExternalStore(
    subscribePreviewThemeStore,
    getPreviewActiveSiteThemeSnapshot,
    () => "",
  );
  const previewPresetOverridesSnapshot = useSyncExternalStore(
    subscribePreviewThemeStore,
    getPreviewPresetOverridesSnapshot,
    () => "[]",
  );
  const localPresetOverrides = useMemo(
    () => parsePreviewPresetOverridesSnapshot(previewPresetOverridesSnapshot),
    [previewPresetOverridesSnapshot],
  );
  const localSavedThemes = useMemo(
    () => parsePreviewThemesSnapshot(previewThemesSnapshot),
    [previewThemesSnapshot],
  );
  const localActiveTheme = useMemo(
    () => parsePreviewActiveThemeSnapshot(previewActiveThemeSnapshot),
    [previewActiveThemeSnapshot],
  );
  const [databaseSavedThemes, setDatabaseSavedThemes] = useState(serverSavedThemes);
  const [previousServerSavedThemes, setPreviousServerSavedThemes] = useState(serverSavedThemes);
  if (previousServerSavedThemes !== serverSavedThemes) {
    setPreviousServerSavedThemes(serverSavedThemes);
    setDatabaseSavedThemes(serverSavedThemes);
  }
  const [databasePresets, setDatabasePresets] = useState(serverPresets);
  const [previousServerPresets, setPreviousServerPresets] = useState(serverPresets);
  if (previousServerPresets !== serverPresets) {
    setPreviousServerPresets(serverPresets);
    setDatabasePresets(serverPresets);
  }
  const [databaseActiveTheme, setDatabaseActiveTheme] = useState(serverActiveTheme);
  const [previousServerActiveTheme, setPreviousServerActiveTheme] = useState(serverActiveTheme);
  if (previousServerActiveTheme !== serverActiveTheme) {
    setPreviousServerActiveTheme(serverActiveTheme);
    setDatabaseActiveTheme(serverActiveTheme);
  }
  const savedThemes = isPreviewMode ? localSavedThemes : databaseSavedThemes;
  const activeTheme = isPreviewMode ? localActiveTheme ?? serverActiveTheme : databaseActiveTheme;
  const presets = useMemo(() => {
    if (!isPreviewMode) return databasePresets;
    const overridesById = new Map(localPresetOverrides.map((theme) => [theme.id, theme]));
    return serverPresets.map((theme) => overridesById.get(theme.id) ?? theme);
  }, [databasePresets, isPreviewMode, localPresetOverrides, serverPresets]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [previewTheme, setPreviewTheme] = useState(serverActiveTheme);
  const [previewMode, setPreviewMode] = useState<Mode>("light");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<SiteThemeDraft>(blankDraft);
  const [status, setStatus] = useState<{ kind: "success" | "error" | "loading"; message: string } | null>(null);
  const [activatingThemeId, setActivatingThemeId] = useState<string | null>(null);
  const [copyingPresetId, setCopyingPresetId] = useState<string | null>(null);
  const [copiedPresetId, setCopiedPresetId] = useState<string | null>(null);
  const copySuccessTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [deletingThemeIds, setDeletingThemeIds] = useState<string[]>([]);
  const [completedDeletingThemeIds, setCompletedDeletingThemeIds] = useState<string[]>([]);
  const [savingThemePending, setSavingThemePending] = useState(false);
  const [awaitingThemeRender, setAwaitingThemeRender] = useState<{
    theme: SiteThemeRecord;
    requireActive: boolean;
    clearActivation: boolean;
    clearSave: boolean;
    message: string;
  } | null>(null);
  const [pending, startTransition] = useTransition();
  const themeUpdatePending = pending || savingThemePending || Boolean(awaitingThemeRender) || activatingThemeId !== null;
  const themeSaveSucceeded =
    status?.kind === "success" &&
    (status.message === "Theme saved." ||
      status.message === "Theme changes saved." ||
      status.message === "Theme saved in this preview." ||
      status.message === "Theme changes saved in this preview.");

  useEffect(() => () => {
    if (copySuccessTimerRef.current) clearTimeout(copySuccessTimerRef.current);
  }, []);

  // The status banner sits at the top of a long page; mirror results as toasts so they
  // are seen next to the button that was pressed (especially on mobile).
  useEffect(() => {
    if (status?.kind === "success") toast.success(status.message);
    else if (status?.kind === "error") toast.error(status.message);
  }, [status]);

  useEffect(() => {
    if (!awaitingThemeRender) return;
    const renderedThemeList = isPreviewMode
      ? [...savedThemes, ...presets]
      : [...serverSavedThemes, ...serverPresets];
    const renderedTheme = renderedThemeList.find(
      (theme) => theme.id === awaitingThemeRender.theme.id,
    );
    if (!renderedTheme || !matchesRenderedTheme(awaitingThemeRender.theme, renderedTheme)) return;
    const renderedActiveTheme = isPreviewMode ? activeTheme : serverActiveTheme;
    if (
      awaitingThemeRender.requireActive &&
      (renderedActiveTheme.id !== awaitingThemeRender.theme.id ||
        !matchesRenderedTheme(awaitingThemeRender.theme, renderedActiveTheme))
    ) return;

    let secondFrame: number | null = null;
    const firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => {
        if (awaitingThemeRender.clearActivation) setActivatingThemeId(null);
        if (awaitingThemeRender.clearSave) setSavingThemePending(false);
        setAwaitingThemeRender(null);
        setStatus({ kind: "success", message: awaitingThemeRender.message });
      });
    });
    return () => {
      window.cancelAnimationFrame(firstFrame);
      if (secondFrame !== null) window.cancelAnimationFrame(secondFrame);
    };
  }, [
    activeTheme,
    awaitingThemeRender,
    isPreviewMode,
    presets,
    savedThemes,
    serverActiveTheme,
    serverPresets,
    serverSavedThemes,
  ]);

  const sources = useMemo(() => [...presets, ...savedThemes], [presets, savedThemes]);
  const editingTheme = savedThemes.find((theme) => theme.id === editingId) ?? null;
  const selectedCount = selectedIds.filter((id) => savedThemes.some((theme) => theme.id === id)).length;

  function setField<K extends keyof SiteThemeDraft>(key: K, value: SiteThemeDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function setPaletteField(mode: Mode, key: keyof SiteThemePalette, value: string | null) {
    // A hand-tuned colour no longer matches the linked source, so the mode becomes a
    // custom palette (saved with the theme); otherwise previews keep showing the source.
    const sourceIdField = mode === "light" ? "lightSourceThemeId" : "darkSourceThemeId";
    setDraft((current) => ({
      ...current,
      [sourceIdField]: null,
      [mode]: { ...current[mode], [key]: value },
    }));
  }

  function previewThemeNow(theme: SiteThemeRecord, mode?: Mode) {
    setPreviewTheme(theme);
    if (mode) setPreviewMode(mode);
    document.getElementById("site-theme-preview")?.scrollIntoView({
      behavior: getPreferredScrollBehavior(),
      block: "center",
    });
  }

  function updateThemeConnection(
    theme: SiteThemeRecord,
    mode: Mode,
    sourceThemeId: string | null,
    sourceMode: Mode = mode,
  ) {
    const sourceIdField = mode === "light" ? "lightSourceThemeId" : "darkSourceThemeId";
    const sourceModeField = mode === "light" ? "lightSourceMode" : "darkSourceMode";
    const source = sources.find((item) => item.id === sourceThemeId) ?? null;
    const draftBeforeChange = editingId === theme.id ? draft : null;
    const optimisticTheme = applySiteThemeModeSource(theme, mode, source, sourceMode);

    if (editingId === theme.id) {
      setDraft((current) => ({
        ...current,
        [sourceIdField]: optimisticTheme[sourceIdField],
        [sourceModeField]: optimisticTheme[sourceModeField],
        sourcePresetKey: optimisticTheme.sourcePresetKey,
        [mode]: { ...optimisticTheme[mode] },
      }));
    }
    setStatus(null);

    if (isPreviewMode) {
      setPreviewSiteThemes(savedThemes.map((item) =>
        item.id === optimisticTheme.id ? optimisticTheme : item,
      ));
      if (activeTheme.id === optimisticTheme.id) {
        setPreviewActiveSiteTheme(optimisticTheme);
      }
      setPreviewTheme((current) => current.id === optimisticTheme.id ? optimisticTheme : current);
      setStatus({
        kind: "success",
        message: `${mode === "light" ? "Light" : "Dark"} mode now uses the ${source ? `${sourceMode} palette from ${source.name}` : "current custom palette"}. Saved in this preview.`,
      });
      return;
    }

    const replaceDatabaseTheme = (nextTheme: SiteThemeRecord) => {
      setDatabaseSavedThemes((current) =>
        current.map((item) => item.id === nextTheme.id ? nextTheme : item),
      );
      setDatabaseActiveTheme((current) => current.id === nextTheme.id ? nextTheme : current);
      setPreviewTheme((current) => current.id === nextTheme.id ? nextTheme : current);
    };
    const restoreTheme = () => {
      replaceDatabaseTheme(theme);
      if (draftBeforeChange) {
        setDraft((current) => ({
          ...current,
          [sourceIdField]: draftBeforeChange[sourceIdField],
          [sourceModeField]: draftBeforeChange[sourceModeField],
          sourcePresetKey: draftBeforeChange.sourcePresetKey,
          [mode]: { ...draftBeforeChange[mode] },
        }));
      }
    };

    replaceDatabaseTheme(optimisticTheme);
    setStatus({ kind: "loading", message: `Saving ${mode} mode connection for “${theme.name}”…` });
    startTransition(async () => {
      try {
        const result = await updateSiteThemeConnection({
          themeId: theme.id,
          mode,
          sourceThemeId,
          sourceMode,
        });
        if (!result.ok) {
          restoreTheme();
          setStatus({ kind: "error", message: result.message });
          return;
        }
        replaceDatabaseTheme(result.data);
        setAwaitingThemeRender({
          theme: result.data,
          requireActive: result.data.isActive,
          clearActivation: false,
          clearSave: false,
          message: `${mode === "light" ? "Light" : "Dark"} mode connection saved for “${theme.name}”.`,
        });
        router.refresh();
        invalidateRenderedRoutes();
      } catch (error) {
        restoreTheme();
        setStatus({
          kind: "error",
          message: error instanceof Error ? error.message : "Could not save the theme connection.",
        });
      }
    });
  }

  function selectedSourceFromSelection(mode: Mode, sourceSelection: string) {
    if (sourceSelection === "__current__") {
      return { source: null, sourceMode: mode };
    }
    const [sourceId = "", requestedSourceMode] = sourceSelection.split("::");
    const sourceMode: Mode = requestedSourceMode === "dark" ? "dark" : requestedSourceMode === "light" ? "light" : mode;
    return {
      source: sources.find((theme) => theme.id === sourceId) ?? null,
      sourceMode,
    };
  }

  function selectModeSource(mode: Mode, sourceSelection: string) {
    const { source, sourceMode } = selectedSourceFromSelection(mode, sourceSelection);
    if (editingTheme) {
      updateThemeConnection(editingTheme, mode, source?.id ?? null, sourceMode);
      return;
    }

    setDraft((current) => {
      const draftTheme = recordFromDraft("draft-palette-pair", current, false);
      return siteThemeDraftFromRecord(
        applySiteThemeModeSource(draftTheme, mode, source, sourceMode),
      );
    });
  }

  function startNewTheme() {
    setEditingId(null);
    setDraft(blankDraft());
    setStatus(null);
    document.getElementById("site-theme-editor")?.scrollIntoView({
      behavior: getPreferredScrollBehavior(),
      block: "start",
    });
  }

  function startEdit(theme: SiteThemeRecord) {
    if (theme.isPreset) return;
    setEditingId(theme.id);
    setDraft(siteThemeDraftFromRecord(theme));
    setStatus(null);
    document.getElementById("site-theme-editor")?.scrollIntoView({
      behavior: getPreferredScrollBehavior(),
      block: "start",
    });
  }

  async function handleSave() {
    setStatus(null);
    if (!isPreviewMode && !siteThemeConnectionsReady) {
      setStatus({
        kind: "error",
        message: "Apply the pending site-theme migration before saving palette edits.",
      });
      return;
    }
    const pairedSource =
      draft.lightSourceThemeId &&
      draft.lightSourceThemeId === draft.darkSourceThemeId
        ? sources.find((theme) => theme.id === draft.lightSourceThemeId)
        : null;
    const sourcePresetKey = pairedSource?.presetKey ?? pairedSource?.sourcePresetKey ?? null;
    const input = saveSiteThemeSchema.safeParse({
      ...(editingId ? { id: editingId } : {}),
      ...draft,
      sourcePresetKey,
    });
    if (!input.success) {
      setStatus({ kind: "error", message: input.error.issues[0]?.message ?? "Check the theme fields and try again." });
      return;
    }

    if (isPreviewMode) {
      startTransition(async () => {
        const id = editingId ?? crypto.randomUUID();
        const exists = savedThemes.some((theme) => theme.id === id);
        const next = recordFromDraft(id, input.data, exists ? editingTheme?.isActive ?? false : false);
        const updated = exists
          ? savedThemes.map((theme) => (theme.id === id ? next : theme))
          : [next, ...savedThemes];
        setPreviewSiteThemes(updated);
        setPreviewTheme(next);
        if (next.isActive) setPreviewActiveSiteTheme(next);
        setStatus({ kind: "success", message: exists ? "Theme changes saved in this preview." : "Theme saved in this preview." });
        setEditingId(id);
      });
      return;
    }

    setSavingThemePending(true);
    setStatus({ kind: "loading", message: "Saving theme…" });
    startTransition(async () => {
      let waitingForRender = false;
      try {
        const result = await saveSiteTheme(input.data);
        if (!result.ok) {
          setStatus({ kind: "error", message: result.message });
          return;
        }
        setDatabaseSavedThemes((current) => [result.data, ...current.filter((theme) => theme.id !== result.data.id)]);
        setPreviewTheme(result.data);
        if (result.data.isActive) setDatabaseActiveTheme(result.data);
        setEditingId(result.data.id);
        setAwaitingThemeRender({
          theme: result.data,
          requireActive: result.data.isActive,
          clearActivation: false,
          clearSave: true,
          message: "Theme saved.",
        });
        waitingForRender = true;
        router.refresh();
        invalidateRenderedRoutes();
      } catch (error) {
        setStatus({
          kind: "error",
          message: error instanceof Error ? error.message : "Could not save the theme.",
        });
      } finally {
        if (!waitingForRender) setSavingThemePending(false);
      }
    });
  }

  async function handleCopy(preset: SiteThemeRecord) {
    setStatus(null);
    if (!isPreviewMode && !siteThemeConnectionsReady) {
      setStatus({
        kind: "error",
        message: "Apply the pending site-theme migration before copying a preset.",
      });
      return;
    }
    if (copySuccessTimerRef.current) clearTimeout(copySuccessTimerRef.current);
    setCopiedPresetId(null);
    setCopyingPresetId(preset.id);
    if (isPreviewMode) {
      const copied = recordFromDraft(crypto.randomUUID(), {
        name: `${preset.name} Copy`.slice(0, 60),
        description: preset.description,
        sourcePresetKey: preset.sourcePresetKey ?? preset.presetKey,
        lightSourceThemeId: preset.lightSourceThemeId,
        darkSourceThemeId: preset.darkSourceThemeId,
        lightSourceMode: preset.lightSourceMode,
        darkSourceMode: preset.darkSourceMode,
        light: { ...preset.light },
        dark: { ...preset.dark },
      }, false);
      const next = [copied, ...savedThemes];
      setPreviewSiteThemes(next);
      startEdit(copied);
      setStatus({ kind: "success", message: `${preset.name} copied. Customize the editable copy below.` });
      setCopyingPresetId(null);
      setCopiedPresetId(preset.id);
      copySuccessTimerRef.current = setTimeout(() => {
        setCopiedPresetId((current) => current === preset.id ? null : current);
        copySuccessTimerRef.current = null;
      }, 1400);
      return;
    }

    startTransition(async () => {
      const result = await copySiteTheme({ presetId: preset.id });
      if (!result.ok) {
        setCopyingPresetId(null);
        setStatus({ kind: "error", message: result.message });
        return;
      }
      setDatabaseSavedThemes((current) => [result.data, ...current]);
      startEdit(result.data);
      setStatus({ kind: "success", message: `${preset.name} copied. Customize the editable copy below.` });
      setCopyingPresetId(null);
      setCopiedPresetId(preset.id);
      copySuccessTimerRef.current = setTimeout(() => {
        setCopiedPresetId((current) => current === preset.id ? null : current);
        copySuccessTimerRef.current = null;
      }, 1400);
      invalidateRenderedRoutes();
    });
  }

  async function handleActivate(theme: SiteThemeRecord) {
    setStatus({ kind: "loading", message: `Applying “${theme.name}”…` });
    setActivatingThemeId(theme.id);
    startTransition(async () => {
      let waitingForRender = false;
      try {
        if (isPreviewMode) {
          setPreviewActiveSiteTheme(theme);
          const next = savedThemes.map((item) => ({ ...item, isActive: item.id === theme.id }));
          setPreviewSiteThemes(next);
          const updated = { ...theme, isActive: true };
          setPreviewTheme(updated);
          setAwaitingThemeRender({
            theme: updated,
            requireActive: true,
            clearActivation: true,
            clearSave: false,
            message: `“${theme.name}” is now active in this preview.`,
          });
          waitingForRender = true;
          return;
        }
        const result = await activateSiteTheme({ themeId: theme.id });
        if (!result.ok) {
          setStatus({ kind: "error", message: result.message });
          return;
        }
        const updated = { ...theme, isActive: true };
        setAwaitingThemeRender({
          theme: updated,
          requireActive: true,
          clearActivation: true,
          clearSave: false,
          message: `“${theme.name}” is now active across the site.`,
        });
        waitingForRender = true;
        router.refresh();
        invalidateRenderedRoutes();
      } catch (error) {
        setStatus({
          kind: "error",
          message: error instanceof Error ? error.message : "Could not apply the site theme.",
        });
      } finally {
        if (!waitingForRender) setActivatingThemeId(null);
      }
    });
  }

  async function handleDelete(ids: string[]) {
    const targets = savedThemes.filter((theme) => ids.includes(theme.id));
    if (targets.length === 0) return;
    const targetIds = targets.map((theme) => theme.id);
    const names = targets.slice(0, 3).map((theme) => `“${theme.name}”`).join(", ");
    const more = targets.length > 3 ? ` and ${targets.length - 3} more` : "";
    const ok = await dialog.confirm({
      title: targets.length === 1 ? "Delete Saved Theme?" : `Delete ${targets.length} Saved Themes?`,
      message: `${names}${more} will be permanently removed. This cannot be undone. Presets cannot be deleted.`,
      confirmLabel: targets.length === 1 ? "Delete Theme" : `Delete ${targets.length} Themes`,
      tone: "danger",
    });
    if (!ok) return;

    setDeletingThemeIds(targetIds);
    setCompletedDeletingThemeIds([]);
    startTransition(async () => {
      try {
        if (isPreviewMode) {
          setCompletedDeletingThemeIds(targetIds);
          await waitForModuleDeleteCompletion();
          const next = savedThemes.filter((theme) => !targetIds.includes(theme.id)).map((theme) => ({
            ...theme,
            lightSourceThemeId: theme.lightSourceThemeId && targetIds.includes(theme.lightSourceThemeId) ? null : theme.lightSourceThemeId,
            darkSourceThemeId: theme.darkSourceThemeId && targetIds.includes(theme.darkSourceThemeId) ? null : theme.darkSourceThemeId,
          }));
          const activeRemoved = targets.some((theme) => theme.id === activeTheme.id);
          setPreviewSiteThemes(next);
          if (editingId && targetIds.includes(editingId)) {
            setEditingId(null);
            setDraft(blankDraft());
          }
          setSelectedIds((selected) => selected.filter((id) => !targetIds.includes(id)));
          if (activeRemoved) {
            setPreviewTheme(DEFAULT_SITE_THEME);
            setPreviewActiveSiteTheme(DEFAULT_SITE_THEME);
          }
          setStatus({ kind: "success", message: `${targets.length} saved theme${targets.length === 1 ? "" : "s"} deleted.` });
          return;
        }

        const result = await deleteSiteThemes({ themeIds: targetIds });
        if (!result.ok) {
          setStatus({ kind: "error", message: result.message });
          return;
        }
        setCompletedDeletingThemeIds(targetIds);
        await waitForModuleDeleteCompletion();
        const activeRemoved = targets.some((theme) => theme.id === activeTheme.id);
        // The database unlinks themes whose source was deleted (on delete set null).
        const unlink = (theme: SiteThemeRecord): SiteThemeRecord => ({
          ...theme,
          lightSourceThemeId: theme.lightSourceThemeId && targetIds.includes(theme.lightSourceThemeId) ? null : theme.lightSourceThemeId,
          darkSourceThemeId: theme.darkSourceThemeId && targetIds.includes(theme.darkSourceThemeId) ? null : theme.darkSourceThemeId,
        });
        const next = savedThemes.filter((theme) => !targetIds.includes(theme.id)).map(unlink);
        setDatabaseSavedThemes(next);
        setDatabasePresets((current) => current.map(unlink));
        if (editingId && targetIds.includes(editingId)) {
          setEditingId(null);
          setDraft(blankDraft());
        }
        setSelectedIds((selected) => selected.filter((id) => !targetIds.includes(id)));
        if (activeRemoved) {
          setDatabaseActiveTheme(DEFAULT_SITE_THEME);
          setPreviewTheme(DEFAULT_SITE_THEME);
        }
        setStatus({ kind: "success", message: `${result.data.deleted} saved theme${result.data.deleted === 1 ? "" : "s"} deleted.` });
        invalidateRenderedRoutes();
      } finally {
        setDeletingThemeIds([]);
        setCompletedDeletingThemeIds([]);
      }
    });
  }

  function toggleSelected(id: string) {
    setSelectedIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  function toggleAllSaved() {
    setSelectedIds((current) => current.length === savedThemes.length ? [] : savedThemes.map((theme) => theme.id));
  }

  function renderPaletteEditor(mode: Mode) {
    const palette = draft[mode];
    const contrastIssues = siteThemePaletteContrastIssues(palette);
    const sourceId = mode === "light" ? draft.lightSourceThemeId : draft.darkSourceThemeId;
    const sourceMode = mode === "light" ? draft.lightSourceMode : draft.darkSourceMode;
    const sourceSelectId = `site-theme-palette-source-${mode}`;
    return (
      <section className="min-w-0 rounded-xl border border-[#ddead1] bg-[#FAFDF8] p-3 sm:rounded-2xl sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 basis-48">
            <h4 className="text-sm font-bold text-[#0F2E12]">{mode === "light" ? "Light mode" : "Dark mode"}</h4>
            <p className="mt-1 text-xs leading-relaxed text-[#606F49]">Pick a source palette, then fine-tune any color. Changing a color unlinks this mode and keeps your custom palette.</p>
          </div>
          <div className="flex w-full min-w-0 flex-col gap-1 text-[11px] font-semibold text-[#4b6043] sm:w-60">
            <label htmlFor={sourceSelectId}>Palette Source</label>
            <AnimatedSelect
              id={sourceSelectId}
              ariaLabel={`Palette source for ${mode} mode`}
              value={sourceId ? `${sourceId}::${sourceMode}` : "__current__"}
              onChange={(sourceSelection) => selectModeSource(mode, sourceSelection)}
              options={modeSourceOptions(sources, mode, palette)}
              placeholder={`Select a ${mode} palette source`}
              disabled={themeUpdatePending || (!isPreviewMode && !siteThemeConnectionsReady)}
              size="sm"
              variant="subtle"
              searchableThreshold={8}
              truncateLabel
              className="w-full"
            />
          </div>
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
          {PALETTE_FIELDS.map(({ key, label }) => (
            <label key={key} className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-[#e5ede0] bg-white px-3 py-2 text-xs">
              <span className="min-w-0 font-medium leading-snug text-[#4b6043]">{label}</span>
              <span className="flex shrink-0 items-center gap-2">
                <input
                  type="color"
                  aria-label={`${mode} ${label}`}
                  value={/^#[0-9a-fA-F]{6}$/.test(palette[key]) ? palette[key] : "#ffffff"}
                  onChange={(event) => setPaletteField(mode, key, event.target.value.toUpperCase())}
                  className="h-8 w-9 shrink-0 cursor-pointer rounded-md border border-[#ddead1] bg-white p-0.5"
                />
                <code className="w-[4.25rem] text-right text-[10px] font-semibold tabular-nums text-[#606F49]">{palette[key]}</code>
              </span>
            </label>
          ))}
        </div>

        <div
          aria-live="polite"
          className={`mt-3 rounded-xl border px-3 py-2 text-xs leading-relaxed ${
            contrastIssues.length > 0
              ? "border-amber-200 bg-amber-50 text-amber-900"
              : "border-emerald-200 bg-emerald-50 text-emerald-900"
          }`}
        >
          {contrastIssues.length > 0 ? (
            <>
              <p className="font-semibold">Improve text contrast before saving this {mode} palette (WCAG AA: 4.5:1 minimum).</p>
              <ul className="mt-1 list-inside list-disc">
                {contrastIssues.map((issue) => (
                  <li key={`${issue.foreground}-${issue.background}`}>
                    {issue.foregroundLabel} on {issue.backgroundLabel}: {issue.ratio}:1
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p>Text color combinations meet WCAG AA for this {mode} palette.</p>
          )}
        </div>

      </section>
    );
  }

  const draftTheme = recordFromDraft(editingId ?? "draft-site-theme", draft, false);
  const draftLightConnection = getThemeModeConnection(draftTheme, "light", sources);
  const draftDarkConnection = getThemeModeConnection(draftTheme, "dark", sources);

  return (
    <div className="pq-site-themes space-y-4 sm:space-y-5">
      <header data-sr="up" suppressHydrationWarning className="overflow-hidden rounded-2xl border border-[#ddead1] bg-white shadow-card sm:rounded-3xl">
        <div data-pq-page-header="" className="relative overflow-hidden bg-[#0F2E12] px-4 py-5 text-white sm:px-7 sm:py-6">
          <div aria-hidden="true" className="pq-page-header-glow pointer-events-none absolute inset-0 opacity-70" style={{ backgroundImage: "radial-gradient(circle at 85% 10%, rgba(255,255,255,.16), transparent 38%)" }} />
          <div className="relative flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 max-w-2xl">
              <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-white opacity-80">Appearance Studio</p>
              <h2 className="mt-1 flex items-center gap-2 text-xl font-bold sm:text-2xl"><Palette className="h-5 w-5 text-white opacity-80" aria-hidden="true" /> Site themes</h2>
              <p className="mt-2 text-xs leading-relaxed text-white opacity-90 sm:text-sm">Build paired light and dark palettes, preview the result, then activate a saved theme for the whole site.</p>
            </div>
            <div className="flex min-w-0 w-full max-w-full items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold backdrop-blur-sm sm:w-auto sm:shrink-0 sm:rounded-2xl">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#A9C78B] shadow-[0_0_0_4px_rgba(169,199,139,.16)]" />
              <span className="min-w-0 truncate" title={activeTheme.name}>Active: {activeTheme.name}</span>
            </div>
          </div>
        </div>
        <div id="site-theme-preview" className="grid scroll-mt-24 gap-3 p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-4 sm:p-6">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-[#606F49]">
              {previewTheme.id === activeTheme.id ? "Active Site Appearance" : "Previewing"}
            </p>
            <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
              <p className="min-w-0 break-words text-lg font-bold leading-snug text-[#0F2E12] [overflow-wrap:anywhere]">{previewTheme.name}</p>
              {previewTheme.id !== activeTheme.id && (
                <button type="button" onClick={() => setPreviewTheme(activeTheme)} className="inline-flex min-h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#c7ddb5] bg-[#F8FAF6] px-2.5 text-[11px] font-semibold text-[#0F2E12] hover:bg-[#EEF3E9] cursor-pointer">
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" /> Back to Active
                </button>
              )}
            </div>
            <p className="mt-1 break-words text-xs leading-relaxed text-[#606F49] [overflow-wrap:anywhere]">{previewTheme.description || "No description yet."}</p>
          </div>
          <div className="flex w-full items-center gap-1 self-start justify-self-start rounded-xl border border-[#ddead1] bg-[#F8FAF6] p-1 sm:w-fit sm:justify-self-end" role="group" aria-label="Preview mode">
            {(["light", "dark"] as const).map((mode) => (
              <button key={mode} type="button" onClick={() => setPreviewMode(mode)} aria-pressed={previewMode === mode} className={`min-h-9 flex-1 whitespace-nowrap rounded-lg px-3 text-xs font-semibold capitalize transition-colors cursor-pointer sm:flex-initial ${previewMode === mode ? "bg-[#245A1F] text-white shadow-sm" : "text-[#4b6043] hover:bg-white"}`}>{mode} sample</button>
            ))}
          </div>
          <div className="min-w-0 sm:col-span-2"><ThemePreview theme={previewTheme} mode={previewMode} /></div>
        </div>
      </header>

      {status && (
        <div
          role={status.kind === "error" ? "alert" : "status"}
          aria-live={status.kind === "error" ? "assertive" : "polite"}
          className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-semibold ${
            status.kind === "error"
              ? "border-red-200 bg-red-50 text-red-800"
              : status.kind === "loading"
                ? "border-[#c7ddb5] bg-white text-[#245A1F]"
                : "border-[#b3cf99] bg-[#EEF3E9] text-[#0F2E12]"
          }`}
        >
          {status.kind === "loading" ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
          ) : status.kind === "success" ? (
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <X className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span className="min-w-0 break-words [overflow-wrap:anywhere]">{status.message}</span>
        </div>
      )}

      {isPreviewMode && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
          Preview mode: theme copies, palette edits, and activation are saved in this browser only. Apply the included SQL migrations to store them in Supabase.
        </div>
      )}
      {!isPreviewMode && !siteThemeConnectionsReady && (
        <div role="alert" className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
          The latest site-theme migration is missing. Existing theme records remain visible, but saving or copying themes is disabled until the migration is applied.
        </div>
      )}

      <section data-sr="up" suppressHydrationWarning className="rounded-2xl border border-[#ddead1] bg-white p-3.5 shadow-card sm:rounded-3xl sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#606F49]">Built-in Starting Points</p>
            <h3 className="mt-1 text-lg font-bold text-[#0F2E12]">Built-in Presets</h3>
            <p className="mt-1 text-xs text-[#606F49]">Preset names and base colors stay protected. Their saved light/dark connections appear below for reference; copy a preset to customize its colors.</p>
          </div>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {presets.map((preset) => (
            <article key={preset.id} className="flex min-w-0 flex-col rounded-xl border border-[#ddead1] bg-[#FCFDFB] p-3 transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-news sm:rounded-2xl sm:p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0"><p className="break-words font-bold leading-snug text-[#0F2E12]">{preset.name}</p><p className="mt-1 break-words text-[11px] leading-relaxed text-[#606F49]">{preset.description}</p></div>
                <span className={`shrink-0 whitespace-nowrap rounded-full px-2 py-1 text-[9px] font-bold uppercase tracking-wide ${preset.id === activeTheme.id ? "bg-[#E6F0DF] text-[#245A1F]" : "border border-[#ddead1] bg-white text-[#606F49]"}`}>{preset.id === activeTheme.id ? "Active" : "Preset"}</span>
              </div>
              <div className="mt-3"><ThemeSwatches theme={preset} /></div>
              <div className="mt-auto grid grid-cols-2 gap-2 pt-4 sm:flex sm:flex-wrap">
                <button type="button" onClick={() => previewThemeNow(preset, "light")} className="inline-flex min-h-10 items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-[#c7ddb5] bg-white px-3 text-xs font-semibold text-[#0F2E12] transition-colors hover:bg-[#EEF3E9] sm:flex-1 cursor-pointer"><Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> Preview</button>
                {(preset.id !== activeTheme.id || activatingThemeId === preset.id) && <button type="button" disabled={themeUpdatePending} aria-busy={activatingThemeId === preset.id} onClick={() => void handleActivate(preset)} className="inline-flex min-h-10 items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-[#c7ddb5] bg-white px-3 text-xs font-semibold text-[#0F2E12] transition-colors hover:bg-[#EEF3E9] disabled:opacity-50 sm:flex-1 cursor-pointer">{activatingThemeId === preset.id ? <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" /> : <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />} Make active</button>}
                <button type="button" disabled={themeUpdatePending || (!isPreviewMode && !siteThemeConnectionsReady)} aria-busy={copyingPresetId === preset.id} onClick={() => void handleCopy(preset)} className="col-span-2 inline-flex min-h-10 items-center justify-center gap-1 whitespace-nowrap rounded-xl bg-[#245A1F] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#3F7A2E] disabled:opacity-60 sm:col-span-1 sm:flex-1 cursor-pointer">
                  {copyingPresetId === preset.id ? (
                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
                  ) : copiedPresetId === preset.id ? (
                    <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                  {copyingPresetId === preset.id
                    ? "Copying…"
                    : copiedPresetId === preset.id
                      ? "Copied"
                      : "Copy & customize"}
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section data-sr="up" suppressHydrationWarning className="rounded-2xl border border-[#ddead1] bg-white p-3.5 shadow-card sm:rounded-3xl sm:p-6">
        <div className="flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
          <div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#606F49]">Your Designs</p><h3 className="mt-1 text-lg font-bold text-[#0F2E12]">Saved themes <span className="text-sm font-semibold text-[#606F49]">({savedThemes.length})</span></h3></div>
          <div className="grid w-full grid-cols-2 gap-2 sm:w-auto sm:flex sm:flex-wrap sm:items-center sm:justify-end">
            {savedThemes.length > 0 && <button type="button" onClick={toggleAllSaved} className="inline-flex min-h-10 items-center justify-center whitespace-nowrap rounded-xl border border-[#c7ddb5] bg-[#F8FAF6] px-3 text-xs font-semibold text-[#0F2E12] transition-colors hover:bg-[#EEF3E9] cursor-pointer">{selectedCount === savedThemes.length ? "Clear selection" : "Select all"}</button>}
            {selectedCount > 0 && <button type="button" disabled={themeUpdatePending || deletingThemeIds.length > 0} aria-busy={deletingThemeIds.length > 0} onClick={() => void handleDelete(selectedIds)} className="col-span-2 inline-flex min-h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-red-700 px-3 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-50 cursor-pointer sm:col-span-1">{deletingThemeIds.length > 0 ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />} Delete selected ({selectedCount})</button>}
            <button type="button" onClick={startNewTheme} className={`${selectedCount > 0 || savedThemes.length === 0 ? "col-span-2" : "col-span-1"} inline-flex min-h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#245A1F] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#3F7A2E] cursor-pointer sm:col-span-1`}><Plus className="h-4 w-4" aria-hidden="true" /> New theme</button>
          </div>
        </div>
        {savedThemes.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-[#c7ddb5] bg-[#FAFDF8] px-4 py-9 text-center"><Sparkles className="mx-auto h-6 w-6 text-[#3F7A2E]" aria-hidden="true" /><p className="mt-2 text-sm font-bold text-[#0F2E12]">No saved themes yet</p><p className="mt-1 text-xs text-[#606F49]">Start from a preset or create a new custom palette.</p></div>
        ) : (
          <div className="mt-4 grid gap-3 xl:grid-cols-2">
            {savedThemes.map((theme) => {
              const isDeleting = deletingThemeIds.includes(theme.id);
              return (
              <article key={theme.id} aria-busy={isDeleting} className={`min-w-0 rounded-xl border p-3 transition-all duration-200 hover:shadow-news sm:rounded-2xl sm:p-4 ${theme.id === activeTheme.id ? "border-[#78a95e] bg-[#F8FBF5]" : "border-[#ddead1] bg-white"} ${isDeleting ? "pq-module-delete-pending" : ""}`}>
                <div className="flex items-start gap-3">
                  <input type="checkbox" checked={selectedIds.includes(theme.id)} onChange={() => toggleSelected(theme.id)} aria-label={`Select ${theme.name} for bulk deletion`} className="mt-1 h-4 w-4 shrink-0 cursor-pointer rounded accent-[#245A1F]" />
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 items-start gap-2"><h4 className="min-w-0 break-words font-bold leading-snug text-[#0F2E12] [overflow-wrap:anywhere]">{theme.name}</h4>{theme.id === activeTheme.id && <span className="mt-0.5 shrink-0 rounded-full bg-[#E6F0DF] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[#245A1F]">Active</span>}</div>
                    <p className="mt-1 line-clamp-2 break-words text-[11px] leading-relaxed text-[#606F49] [overflow-wrap:anywhere]">{theme.description || "Custom paired palette"}</p>
                    <div className="mt-3"><ThemeSwatches theme={theme} /></div>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2 pl-7 sm:flex sm:flex-wrap sm:items-center">
                  <button type="button" onClick={() => previewThemeNow(theme, "light")} className="inline-flex min-h-10 items-center justify-center gap-1 rounded-lg border border-[#c7ddb5] bg-white px-2.5 text-[11px] font-semibold text-[#0F2E12] transition-colors hover:bg-[#EEF3E9] sm:min-h-8 cursor-pointer"><Eye className="h-3.5 w-3.5" aria-hidden="true" /> Preview</button>
                  <button type="button" onClick={() => startEdit(theme)} className="inline-flex min-h-10 items-center justify-center gap-1 rounded-lg border border-[#c7ddb5] bg-white px-2.5 text-[11px] font-semibold text-[#0F2E12] transition-colors hover:bg-[#EEF3E9] sm:min-h-8 cursor-pointer"><Palette className="h-3.5 w-3.5" aria-hidden="true" /> Edit</button>
                  {(theme.id !== activeTheme.id || activatingThemeId === theme.id) && <button type="button" disabled={themeUpdatePending} aria-busy={activatingThemeId === theme.id} onClick={() => void handleActivate(theme)} className="col-span-2 inline-flex min-h-10 items-center justify-center gap-1 rounded-lg bg-[#245A1F] px-2.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#3F7A2E] disabled:opacity-50 sm:col-span-1 sm:min-h-8 cursor-pointer">{activatingThemeId === theme.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Check className="h-3.5 w-3.5" aria-hidden="true" />} Make active</button>}
                  <button type="button" disabled={themeUpdatePending || isDeleting} aria-busy={isDeleting} onClick={() => void handleDelete([theme.id])} aria-label={`Delete ${theme.name}`} className="col-span-2 inline-flex min-h-10 items-center justify-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 text-[11px] font-semibold text-red-700 transition-colors hover:bg-red-100 disabled:opacity-50 sm:ml-auto sm:col-span-1 sm:min-h-8 cursor-pointer">{isDeleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />} Delete</button>
                </div>
                {isDeleting && (
                  <ModuleDeleteProgress
                    label="Deleting saved theme…"
                    complete={completedDeletingThemeIds.includes(theme.id)}
                  />
                )}
              </article>
              );
            })}
          </div>
        )}
      </section>

      <section id="site-theme-editor" data-sr="up" suppressHydrationWarning className="scroll-mt-24 rounded-2xl border border-[#ddead1] bg-white p-3.5 shadow-card sm:rounded-3xl sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 basis-64"><p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#606F49]">Theme Builder</p><h3 className="mt-1 break-words text-lg font-bold leading-snug text-[#0F2E12] [overflow-wrap:anywhere]">{editingId ? `Edit ${editingTheme?.name ?? "saved theme"}` : "Create a custom theme"}</h3><p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#606F49]">Presets are never edited in place. Choose a source palette for each mode here, then fine-tune its colors. The connection map below is a read-only reference.</p></div>
          {editingId && <button type="button" onClick={() => { setEditingId(null); setDraft(blankDraft()); setStatus(null); }} className="inline-flex min-h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#c7ddb5] bg-white px-2.5 text-xs font-semibold text-[#4b6043] hover:bg-[#EEF3E9] cursor-pointer"><X className="h-3.5 w-3.5" aria-hidden="true" /> Close editor</button>}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-semibold text-[#4b6043]">Theme name
            <input maxLength={60} value={draft.name} onChange={(event) => setField("name", event.target.value)} className="mt-1.5 min-h-10 w-full rounded-xl border border-[#c7ddb5] bg-white px-3 text-sm text-[#0F2E12]" />
          </label>
          <label className="text-xs font-semibold text-[#4b6043]">Description
            <input maxLength={180} value={draft.description} onChange={(event) => setField("description", event.target.value)} className="mt-1.5 min-h-10 w-full rounded-xl border border-[#c7ddb5] bg-white px-3 text-sm text-[#0F2E12]" />
          </label>
        </div>

        <div className="mt-5 rounded-xl border border-[#c7ddb5] bg-[#F8FAF6] p-3.5 sm:rounded-2xl sm:p-5">
          <div className="mb-3 flex items-start gap-2.5">
            <Link2 className="mt-0.5 h-4 w-4 shrink-0 text-[#245A1F]" aria-hidden="true" />
            <div>
              <h4 className="text-sm font-bold text-[#0F2E12]">Saved Mode Connections</h4>
              <p className="mt-0.5 text-xs leading-relaxed text-[#606F49]">
                This preview reflects the selected source for each mode. Use the Palette source controls in the mode editors below to update a link, then adjust the colors as needed.
              </p>
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="min-w-0 space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#606F49]">Light Mode Uses</p>
              <ThemeModePreview theme={draftTheme} mode="light" connection={draftLightConnection} />
            </div>
            <div className="min-w-0 space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#606F49]">Dark Mode Uses</p>
              <ThemeModePreview theme={draftTheme} mode="dark" connection={draftDarkConnection} />
            </div>
          </div>
        </div>

        <div className="mt-4 grid gap-4 xl:grid-cols-2">
          {renderPaletteEditor("light")}
          {renderPaletteEditor("dark")}
        </div>

        <div className="mt-5">
          <div className="min-w-0 rounded-xl border border-[#ddead1] bg-[#FCFDFB] p-3.5 sm:rounded-2xl sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-[#0F2E12]">Live Preview</h4>
                <p className="mt-0.5 text-[11px] text-[#606F49]">Sample content updates as you change the palette colors.</p>
              </div>
              <div className="w-36">
                <AnimatedSelect
                  ariaLabel="Preview theme mode"
                  value={previewMode}
                  onChange={(mode) => setPreviewMode(mode as Mode)}
                  options={[
                    { value: "light", label: "Light Mode" },
                    { value: "dark", label: "Dark Mode" },
                  ]}
                  size="sm"
                  variant="subtle"
                />
              </div>
            </div>
            <div className="mt-3"><ThemePreview theme={draftTheme} mode={previewMode} /></div>
          </div>
        </div>

        {/* Keep the save action at the end of the builder and within thumb reach on phones. */}
        <div className="pq-site-theme-save-panel mt-5 flex flex-wrap items-center gap-x-4 gap-y-2.5 rounded-xl border border-[#c7ddb5] bg-[#F8FAF6] p-3 sm:rounded-2xl sm:px-4">
          <p className="min-w-0 flex-1 basis-56 text-[11px] leading-relaxed text-[#606F49] sm:text-xs">
            {editingId
              ? editingTheme?.id === activeTheme.id
                ? "This theme is active: saving updates the site right away."
                : "Save your edits, then use “Make active” on its card to apply it site-wide."
              : "Save this theme, then use “Make active” on its card to apply it site-wide."}
          </p>
          <button
            type="button"
            disabled={themeUpdatePending || (!isPreviewMode && !siteThemeConnectionsReady)}
            onClick={() => void handleSave()}
            className="inline-flex min-h-12 w-full shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#245A1F] px-5 text-sm font-bold text-white transition-colors hover:bg-[#3F7A2E] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer sm:min-h-10 sm:w-auto sm:text-sm"
          >
            {themeUpdatePending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : themeSaveSucceeded ? (
              <Check className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
            ) : (
              <Save className="h-4 w-4" aria-hidden="true" />
            )}
            {themeSaveSucceeded ? "Saved" : editingId ? "Save changes" : "Save theme"}
          </button>
        </div>
      </section>

      <section
        aria-labelledby="theme-mode-connections-title"
        className="rounded-2xl border border-[#ddead1] bg-white p-3.5 shadow-card sm:rounded-3xl sm:p-6"
      >
        <header className="space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#606F49]">Saved Palette Links</p>
          <h3 id="theme-mode-connections-title" className="text-lg font-bold text-[#0F2E12]">
            Light and Dark Mode Connections
          </h3>
          <p className="max-w-3xl text-xs leading-relaxed text-[#606F49]">
            A read-only view of the saved source for each mode across built-in presets and custom themes. Light mode is on the left; dark mode is on the right. Use the Palette source selectors in the theme builder to change links; this map has no pairing controls.
          </p>
        </header>

        <div className="mt-4 hidden grid-cols-[minmax(0,1fr)_4rem_minmax(0,1fr)] items-center gap-4 border-b border-[#ddead1] pb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#606F49] md:grid">
          <span>Light Mode Uses</span>
          <span aria-hidden="true" />
          <span>Dark Mode Uses</span>
        </div>

        {sources.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-[#c7ddb5] bg-[#F8FAF6] px-4 py-6 text-center text-sm text-[#606F49]">
            No preset or saved theme connections to show yet.
          </p>
        ) : (
          <div className="mt-3 space-y-3 md:mt-0 md:space-y-0 md:divide-y md:divide-[#e5ede0]">
            {sources.map((theme) => {
              const lightConnection = getThemeModeConnection(theme, "light", sources);
              const darkConnection = getThemeModeConnection(theme, "dark", sources);
              const lightPalette = lightConnection.source?.[lightConnection.sourceMode] ?? theme.light;
              const darkPalette = darkConnection.source?.[darkConnection.sourceMode] ?? theme.dark;
              const lightConnectionColor = lightPalette.accent;
              const darkConnectionColor = darkPalette.accent;
              const connectionGradient = `linear-gradient(90deg, ${lightConnectionColor}, ${darkConnectionColor})`;

              return (
                <article key={theme.id} className="rounded-xl border border-[#ddead1] bg-[#FCFDFB] px-3 py-4 md:rounded-none md:border-0 md:bg-transparent md:px-0 md:py-5">
                  <div className="mb-3 flex min-w-0 flex-wrap items-center gap-2">
                    <h4 className="min-w-0 break-words text-sm font-bold text-[#0F2E12] [overflow-wrap:anywhere]">{theme.name}</h4>
                    <span className="rounded-full border border-[#ddead1] bg-[#F8FAF6] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[#606F49]">
                      {theme.isPreset ? "Built-in preset" : "Saved custom theme"}
                    </span>
                    {theme.id === activeTheme.id && (
                      <span className="rounded-full bg-[#E6F0DF] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[#245A1F]">
                        Active
                      </span>
                    )}
                  </div>
                  <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_4rem_minmax(0,1fr)] md:items-center md:gap-4">
                    <section aria-label={`Light mode source for ${theme.name}`} className="min-w-0 space-y-2">
                      <h5 className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#606F49]">Light Mode</h5>
                      <ThemeModePreview theme={theme} mode="light" connection={lightConnection} />
                    </section>

                    <div aria-hidden="true" className="flex flex-col items-center justify-center gap-1 py-1 md:flex-row md:gap-0">
                      <span className="h-3 w-[3px] rounded-full md:hidden" style={{ backgroundColor: lightConnectionColor }} />
                      <span className="hidden h-[3px] flex-1 rounded-full md:block" style={{ backgroundImage: connectionGradient }} />
                      <span
                        className="mx-1 flex h-8 w-8 items-center justify-center rounded-full border-2 bg-white shadow-sm"
                        style={{
                          borderColor: lightConnectionColor,
                          color: darkConnectionColor,
                          boxShadow: `0 0 0 3px color-mix(in srgb, ${lightConnectionColor} 16%, transparent)`,
                        }}
                      >
                        <Link2 className="h-3.5 w-3.5 rotate-90 md:rotate-0" />
                      </span>
                      <span className="h-3 w-[3px] rounded-full md:hidden" style={{ backgroundColor: darkConnectionColor }} />
                      <span className="hidden h-[3px] flex-1 rounded-full md:block" style={{ backgroundImage: connectionGradient }} />
                    </div>

                    <section aria-label={`Dark mode source for ${theme.name}`} className="min-w-0 space-y-2">
                      <h5 className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#606F49]">Dark Mode</h5>
                      <ThemeModePreview theme={theme} mode="dark" connection={darkConnection} />
                    </section>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <AnimatedContentSwap swapKey={`${previewTheme.id}:${previewMode}`} direction="fade">
        <div className="sr-only" aria-live="polite">Previewing {previewTheme.name} in {previewMode} mode.</div>
      </AnimatedContentSwap>
    </div>
  );
}

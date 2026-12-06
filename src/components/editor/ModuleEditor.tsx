"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { EditorContent, useEditor } from "@tiptap/react";
import { useFullscreenSurface } from "@/hooks/useFullscreenSurface";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import {
  AlertCircle,
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Bold,
  BookOpen,
  Check,
  Eye,
  GripVertical,
  Image as ImageIcon,
  Italic,
  List,
  ListOrdered,
  Loader2,
  Lock,
  Maximize2,
  Minimize2,
  Plus,
  Quote,
  Trash2,
  Underline as UnderlineIcon,
  X,
} from "lucide-react";
import { upsertCategory, upsertSubject } from "@/actions/labels";
import { AnimatedSelect } from "@/components/ui/AnimatedSelect";
import { invalidateRenderedRoutes } from "@/components/ui/NavigationFeedback";
import { toast } from "@/components/ui/Toaster";
import { dialog } from "@/components/ui/Dialog";
import { claimEditLock, heartbeat, takeOverLock } from "@/actions/locks";
import { saveModuleContent, setStatus } from "@/actions/modules";
import { savePreviewCatalogModuleEdit } from "@/lib/preview-store";
import {
  acceptSuggestion,
  addGlossaryTerm,
  deleteTerm,
  dismissSuggestion,
  updateTerm,
} from "@/actions/terms";
import { docToPlainText } from "@/lib/content/plain-text";
import { extractBoldTerms } from "@/lib/content/extract-terms";
import { normalizeTerm } from "@/lib/content/normalize";
import {
  ContentValidationError,
  inlineText,
  sanitizeDoc,
  type BlockNode,
  type DocNode,
} from "@/lib/content/schema";
import { splitSections } from "@/lib/content/split-sections";
import { suggestTerms } from "@/lib/content/suggest-terms";
import { compressAndUpload } from "@/lib/images/compress";
import { moduleImageUrl } from "@/lib/images/url";
import { isModuleImagePath, stripInvalidImages } from "@/lib/content/image-paths";
import type { DifficultyLevel, ExamPeriod } from "@/types/db";
import { MODULE_CHARACTER_LIMIT, moduleExtensions } from "./extensions";

export type EditorTerm = {
  id: string;
  section_id: string;
  term: string;
  normalized: string;
  sentence?: string | null;
  definition: string | null;
  source: string;
  is_enabled: boolean;
  hidden_types: string[];
  accepted_answers: string[];
};

export type EditorSectionDraft = {
  id: string;
  heading: string;
  subheading: string;
  bodyDoc: DocNode;
};

type Props = {
  moduleId: string;
  slug?: string;
  initialStatus?: "draft" | "published";
  initialDoc: DocNode;
  initialMeta: {
    title?: string;
    subtitle?: string | null;
    subject_id?: string | null;
    difficulty?: DifficultyLevel | null;
    year_levels?: number[];
    exam_periods?: ExamPeriod[];
    cover_path?: string | null;
    footer?: unknown;
    question_mix?: "auto_only" | "manual_only" | "auto_and_manual";
    authors?: string[];
    tags?: string[];
    [key: string]: unknown;
  };
  initialUpdatedAt: string;
  terms: EditorTerm[];
  sections: { id: string; title: string | null; content_text: string }[];
  categories?: { id: string; name: string; slug: string; position: number }[];
  subjects?: {
    id: string;
    category_id: string;
    name: string;
    slug: string;
    position: number;
  }[];
  isPreviewMode?: boolean;
};

const draftKey = (id: string) => `pq:editor:draft:v2:${id}`;
const MOBILE_ZOOM_MIN_SCALE = 0.2;
const MOBILE_ZOOM_MAX_SCALE = 2.5;

// The admin layout owns this stable portal target.
function subscribeToEditorActionTarget() {
  return () => {};
}

function getEditorActionTargetSnapshot() {
  if (typeof document === "undefined") return null;
  return document.querySelector<HTMLElement>(
    "[data-admin-module-editor-actions]",
  );
}

function getEditorActionTargetServerSnapshot() {
  return null;
}

function parseInitialSections(doc: DocNode): EditorSectionDraft[] {
  const split = splitSections(doc);
  if (split.length === 0) {
    return [
      {
        id: crypto.randomUUID(),
        heading: "Introduction",
        subheading: "",
        bodyDoc: {
          type: "doc",
          content: [{ type: "paragraph" }],
        },
      },
    ];
  }

  return split.map((sec, idx) => {
    const blocks = [...sec.content.content];
    let heading = sec.title ?? `Section ${idx + 1}`;
    let subheading = "";

    if (blocks[0]?.type === "heading" && blocks[0].attrs.level === 1) {
      heading = inlineText(blocks[0].content).trim() || heading;
      blocks.shift();
    }
    if (blocks[0]?.type === "heading" && blocks[0].attrs.level === 2) {
      subheading = inlineText(blocks[0].content).trim();
      blocks.shift();
    }

    return {
      id: sec.id,
      heading,
      subheading,
      bodyDoc: {
        type: "doc",
        content: blocks.length > 0 ? blocks : [{ type: "paragraph" }],
      },
    };
  });
}

function combineSectionDraftsToDoc(drafts: EditorSectionDraft[]): DocNode {
  const content: BlockNode[] = [];
  for (let i = 0; i < drafts.length; i++) {
    const sec = drafts[i];
    const headingText = sec.heading.trim() || `Section ${i + 1}`;
    content.push({
      type: "heading",
      attrs: { level: 1, sectionId: sec.id },
      content: [{ type: "text", text: headingText }],
    });
    if (sec.subheading.trim()) {
      content.push({
        type: "heading",
        attrs: { level: 2, sectionId: null },
        content: [{ type: "text", text: sec.subheading.trim() }],
      });
    }
    for (const b of sec.bodyDoc.content ?? []) {
      if (b.type === "heading" && b.attrs.level === 1) {
        content.push({ ...b, attrs: { level: 3, sectionId: null } });
      } else {
        content.push(b);
      }
    }
  }
  return { type: "doc", content };
}

function footerToText(footer: unknown): string {
  const d = footer as DocNode | null;
  if (!d || d.type !== "doc" || !Array.isArray(d.content)) return "";
  return docToPlainText(d);
}

function textToFooterDoc(raw: string): DocNode | null {
  const lines = raw
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return null;
  return {
    type: "doc",
    content: lines.map((line) => ({
      type: "paragraph" as const,
      content: [{ type: "text" as const, text: line }],
    })),
  };
}

function SectionBodyEditor({
  sectionIndex,
  section,
  moduleId,
  editable,
  mobileZoomMode,
  savedTerms,
  isPreviewMode,
  onChange,
  onMoveUp,
  onMoveDown,
  onDelete,
  onDragHandleStart,
  onDragHandleEnd,
  onSelectForSwapSurface,
  isDragging,
  isSelectedForSwap,
  selectedSectionLabel,
  canMoveUp,
  canMoveDown,
  canDelete,
  onRefreshTerms,
}: {
  sectionIndex: number;
  section: EditorSectionDraft;
  moduleId: string;
  editable: boolean;
  mobileZoomMode: boolean;
  savedTerms: EditorTerm[];
  isPreviewMode: boolean;
  onChange: (next: EditorSectionDraft) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDelete: () => void;
  onDragHandleStart: (event: React.DragEvent<HTMLButtonElement>) => void;
  onDragHandleEnd: () => void;
  onSelectForSwapSurface: (event?: React.MouseEvent<HTMLElement>) => void;
  isDragging: boolean;
  isSelectedForSwap: boolean;
  selectedSectionLabel: string | null;
  canMoveUp: boolean;
  canMoveDown: boolean;
  canDelete: boolean;
  onRefreshTerms: () => void;
}) {
  const picRef = useRef<HTMLInputElement>(null);
  const insertPictureRef = useRef<(file: File) => Promise<void>>(async () => {});
  const [showKeyTerms, setShowKeyTerms] = useState(true);
  const [newGlossaryTerm, setNewGlossaryTerm] = useState("");
  const [newGlossaryDef, setNewGlossaryDef] = useState("");
  const [showAddGlossary, setShowAddGlossary] = useState(false);
  const [localMsg, setLocalMsg] = useState<string | null>(null);
  const [pendingTermOp, startTermTransition] = useTransition();
  const canEditContent = editable && !mobileZoomMode;

  // Keep latest callback ref so TipTap's onUpdate doesn't capture stale section state
  const latestSectionRef = useRef(section);
  useEffect(() => {
    latestSectionRef.current = section;
  }, [section]);

  const editor = useEditor({
    extensions: moduleExtensions({
      withEditorUi: true,
      placeholder:
        "Write section content here. Make key psychology terms bold to generate practice & flashcard items automatically.",
    }),
    content: section.bodyDoc,
    immediatelyRender: false,
    editable: canEditContent,
    editorProps: {
      // Pasted / dropped image files go through the normal upload pipeline.
      handlePaste: (_view, event) => {
        const file = Array.from(event.clipboardData?.files ?? []).find((f) => f.type.startsWith("image/"));
        if (!file) return false;
        event.preventDefault();
        void insertPictureRef.current(file);
        return true;
      },
      handleDrop: (_view, event) => {
        const file = Array.from((event as DragEvent).dataTransfer?.files ?? []).find((f) => f.type.startsWith("image/"));
        if (!file) return false;
        event.preventDefault();
        void insertPictureRef.current(file);
        return true;
      },
    },
    onUpdate: ({ editor: ed }) => {
      onChange({
        ...latestSectionRef.current,
        // plain JSON: ProseMirror attrs are null-prototype objects
        bodyDoc: JSON.parse(JSON.stringify(ed.getJSON())) as DocNode,
      });
    },
  });

  useEffect(() => {
    editor?.setEditable(canEditContent, false); // false: do not emit "update" (would mark the module dirty)
  }, [canEditContent, editor]);

  const sectionDocForPreview = useMemo(
    () => combineSectionDraftsToDoc([section]),
    [section],
  );

  const detectedBold = useMemo(() => {
    try {
      const split = splitSections(
        sanitizeDoc(sectionDocForPreview, { profile: "module" }),
      );
      return extractBoldTerms(split);
    } catch {
      return [];
    }
  }, [sectionDocForPreview]);

  const sectionSavedTerms = useMemo(
    () => savedTerms.filter((t) => t.section_id === section.id),
    [savedTerms, section.id],
  );

  const glossaryEntries = useMemo(
    () =>
      sectionSavedTerms.filter(
        (t) => t.source === "glossary" || Boolean(t.definition),
      ),
    [sectionSavedTerms],
  );

  const suggestions = useMemo(() => {
    const plain = docToPlainText(section.bodyDoc);
    const known = savedTerms
      .map((t) => t.normalized)
      .concat(detectedBold.map((d) => d.normalized));
    return suggestTerms(
      [{ id: section.id, content_text: plain }],
      known,
    ).slice(0, 6);
  }, [detectedBold, savedTerms, section.bodyDoc, section.id]);

  // Combine detected bold terms with saved term enabled flags
  const combinedBoldChips = useMemo(() => {
    const map = new Map<
      string,
      { term: string; normalized: string; savedId?: string; enabled: boolean }
    >();
    for (const st of sectionSavedTerms) {
      if (st.source === "bold" || st.source === "suggestion") {
        map.set(st.normalized, {
          term: st.term,
          normalized: st.normalized,
          savedId: st.id,
          enabled: st.is_enabled,
        });
      }
    }
    for (const d of detectedBold) {
      const existing = map.get(d.normalized);
      if (!existing) {
        map.set(d.normalized, {
          term: d.term,
          normalized: d.normalized,
          enabled: true,
        });
      }
    }
    return Array.from(map.values());
  }, [detectedBold, sectionSavedTerms]);

  /** Toggle a quote; text inside a new quote is bolded automatically. */
  function toggleQuote() {
    if (!editor) return;
    if (editor.isActive("blockquote")) {
      editor.chain().focus().lift("blockquote").run();
      return;
    }
    editor
      .chain()
      .focus()
      .wrapIn("blockquote")
      .command(({ tr, state }) => {
        const bold = state.schema.marks.bold;
        if (!bold) return true;
        const { $from } = tr.selection;
        for (let d = $from.depth; d > 0; d--) {
          if ($from.node(d).type.name === "blockquote") {
            tr.addMark($from.before(d), $from.after(d), bold.create());
            break;
          }
        }
        // typing into an empty quote continues in bold
        if (tr.selection.empty) tr.setStoredMarks(bold.create().addToSet(tr.storedMarks ?? $from.marks()));
        return true;
      })
      .run();
  }

  async function handleInsertPicture(file: File) {
    if (!editor) return;
    const alt = (
      await dialog.prompt({
        title: "Describe This Image",
        message:
          "Alt text is read aloud by screen readers and shown if the picture can't load.",
        label: "Alt Text",
        placeholder: "e.g. Diagram of Freud's id, ego and superego",
        required: true,
        maxLength: 300,
        confirmLabel: "Insert Picture",
      })
    )?.trim();
    if (!alt) {
      setLocalMsg("Picture not inserted: alt text is required.");
      return;
    }

    if (isPreviewMode) {
      setLocalMsg(
        "Image uploads connect to Supabase Storage when .env.local is configured.",
      );
      return;
    }

    setLocalMsg("Uploading picture…");
    try {
      const uploaded = await compressAndUpload(file, "module", moduleId);
      if (!isModuleImagePath(uploaded.path, moduleId)) {
        throw new Error(
          `Upload returned an unexpected path "${uploaded.path}" for module "${moduleId}".`,
        );
      }
      editor
        .chain()
        .focus()
        .insertContent({
          type: "image",
          attrs: {
            path: uploaded.path,
            alt,
            caption: null,
            width: uploaded.width,
            height: uploaded.height,
          },
        })
        .run();
      setLocalMsg("Picture inserted.");
      toast.success("Picture inserted.");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Image upload failed.";
      setLocalMsg(msg);
      toast.error(msg);
    }
  }

  useEffect(() => {
    insertPictureRef.current = handleInsertPicture;
  });

  function handleToggleTermEnabled(savedId: string | undefined, next: boolean) {
    if (!savedId) {
      setLocalMsg("Save the module once first to toggle newly bolded terms.");
      return;
    }
    if (isPreviewMode) return;
    startTermTransition(async () => {
      const res = await updateTerm({ termId: savedId, is_enabled: next });
      if (!res.ok) setLocalMsg(res.message);
      else onRefreshTerms();
    });
  }

  function handleAddGlossary(e: React.FormEvent) {
    e.preventDefault();
    if (!newGlossaryTerm.trim() || !newGlossaryDef.trim()) return;
    setLocalMsg(null);

    if (isPreviewMode) {
      setNewGlossaryTerm("");
      setNewGlossaryDef("");
      setShowAddGlossary(false);
      setLocalMsg("Glossary entry staged in preview.");
      return;
    }

    startTermTransition(async () => {
      const res = await addGlossaryTerm({
        moduleId,
        sectionId: section.id,
        term: newGlossaryTerm.trim(),
        definition: newGlossaryDef.trim(),
      });
      if (!res.ok) {
        setLocalMsg(
          res.code === "INVALID_SECTION"
            ? "Save this new section first, then add glossary definitions."
            : res.message,
        );
        return;
      }
      setNewGlossaryTerm("");
      setNewGlossaryDef("");
      setShowAddGlossary(false);
      onRefreshTerms();
    });
  }

  const numLabel = `SECTION ${String(sectionIndex + 1).padStart(2, "0")}`;
  const reorderControlLabel = mobileZoomMode
    ? isSelectedForSwap
      ? `Cancel swap selection for ${numLabel}`
      : selectedSectionLabel
        ? `Swap ${selectedSectionLabel} with ${numLabel}`
        : `Select ${numLabel} to swap with another section`
    : `Drag ${numLabel} to reorder`;
  const reorderControlTitle = mobileZoomMode
    ? isSelectedForSwap
      ? "Tap this section again to unselect it."
      : selectedSectionLabel
        ? `Tap to swap positions with ${selectedSectionLabel}.`
        : "Tap anywhere on this section to select it, then tap another section to swap."
    : "Drag to reorder; use the arrow buttons for keyboard reordering";

  return (
    <article
      onClick={(event) => {
        if (!mobileZoomMode || !editable) return;
        const target = event.target instanceof Element ? event.target : null;
        if (target?.closest("[data-pq-section-swap-control]")) return;
        onSelectForSwapSurface(event);
      }}
      className={`relative rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card transition-[opacity,border-color,box-shadow,transform] duration-150 motion-reduce:transition-none sm:p-7 ${
        mobileZoomMode ? "cursor-pointer" : ""
      } ${
        isDragging
          ? mobileZoomMode
            ? "z-20 scale-[1.015] border-2 border-[#245A1F] bg-[#F8FAF6] opacity-100 shadow-2xl ring-4 ring-[#A9C78B]/80 pq-section-drag-highlight"
            : "z-10 border-[#3F7A2E] opacity-70 shadow-lg pq-section-drag-highlight"
          : isSelectedForSwap
            ? "z-20 scale-[1.015] border-2 border-[#245A1F] bg-[#F8FAF6] shadow-2xl ring-4 ring-[#A9C78B]/80 pq-section-drag-highlight"
            : ""
      }`}
    >
      {/* SECTION HEADER + REORDER / DELETE CONTROLS (Module Editor.png) */}
      <div className="flex items-center justify-between gap-2">
        {mobileZoomMode ? (
          <button
            type="button"
            disabled={!editable}
            data-pq-section-swap-control=""
            aria-label={reorderControlLabel}
            aria-pressed={isSelectedForSwap}
            title={reorderControlTitle}
            onClick={onSelectForSwapSurface}
            className={`inline-flex min-h-9 items-center gap-2 rounded-xl border px-2.5 py-1 text-xs font-bold uppercase tracking-[0.14em] transition-colors disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer ${
              isSelectedForSwap
                ? "border-[#245A1F] bg-[#DCEBCA] text-[#0F2E12] ring-2 ring-[#A9C78B]"
                : selectedSectionLabel
                  ? "border-[#6E9A47] bg-[#EEF3E9] text-[#245A1F]"
                  : "border-[#ddead1] bg-[#F8FAF6] text-[#245A1F]"
            }`}
          >
            <span>{numLabel}</span>
            <ArrowLeftRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          </button>
        ) : (
          <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#245A1F]">
            {numLabel}
          </span>
        )}

        <div className="flex items-center gap-1.5">
          {!mobileZoomMode && (
            <button
              type="button"
              disabled={!editable}
              draggable={editable}
              data-pq-section-drag-handle=""
              aria-label={`Drag ${numLabel} to reorder`}
              title="Drag to reorder; use the arrow buttons for keyboard reordering"
              onDragStart={onDragHandleStart}
              onDragEnd={onDragHandleEnd}
              onKeyDown={(event) => {
                if (event.key === "ArrowUp") {
                  event.preventDefault();
                  onMoveUp();
                } else if (event.key === "ArrowDown") {
                  event.preventDefault();
                  onMoveDown();
                }
              }}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#ddead1] bg-[#F8FAF6] text-[#4b6043] disabled:cursor-not-allowed disabled:opacity-40 enabled:cursor-grab enabled:active:cursor-grabbing cursor-pointer"
            >
              <GripVertical className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            </button>
          )}
          {!mobileZoomMode && (
            <>
              <button
                type="button"
                disabled={!editable || !canMoveUp}
                aria-label={`Move ${numLabel} up`}
                onClick={onMoveUp}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#ddead1] bg-white text-[#4b6043] transition-colors hover:bg-[#EEF3E9] disabled:opacity-35 cursor-pointer"
              >
                <ArrowUp className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </button>

              <button
                type="button"
                disabled={!editable || !canMoveDown}
                aria-label={`Move ${numLabel} down`}
                onClick={onMoveDown}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#ddead1] bg-white text-[#4b6043] transition-colors hover:bg-[#EEF3E9] disabled:opacity-35 cursor-pointer"
              >
                <ArrowDown className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </button>

              <button
                type="button"
                disabled={!editable || !canDelete}
                aria-label={`Delete ${numLabel}`}
                onClick={onDelete}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8F1E3] text-[#245A1F] transition-colors hover:bg-red-100 hover:text-red-700 disabled:opacity-35 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      </div>

      <fieldset
        disabled={!canEditContent}
        className={`m-0 w-full min-w-0 border-0 p-0 ${
          mobileZoomMode ? "pointer-events-none select-none" : ""
        }`}
      >
      {/* HEADING * */}
      <div className="mt-4">
        <label className="block text-xs font-semibold text-[#4b6043] sm:text-sm">
          Heading *
        </label>
        <input
          type="text"
          required
          disabled={!editable}
          maxLength={200}
          placeholder="Section heading"
          value={section.heading}
          onChange={(e) => onChange({ ...section, heading: e.target.value })}
          className="mt-1.5 min-h-11 w-full rounded-xl border border-[#c7ddb5] bg-white px-3.5 py-2.5 text-sm font-medium text-[#0F2E12] focus:border-[#245A1F] focus:outline-none focus:ring-2 focus:ring-[#245A1F]/15"
        />
      </div>

      {/* SUBHEADING */}
      <div className="mt-3.5">
        <label className="block text-xs font-semibold text-[#4b6043] sm:text-sm">
          Subheading
        </label>
        <input
          type="text"
          disabled={!editable}
          maxLength={200}
          placeholder="Optional"
          value={section.subheading}
          onChange={(e) => onChange({ ...section, subheading: e.target.value })}
          className="mt-1.5 min-h-11 w-full rounded-xl border border-[#c7ddb5] bg-white px-3.5 py-2.5 text-sm text-[#0F2E12] placeholder:text-[#606F49] focus:border-[#245A1F] focus:outline-none focus:ring-2 focus:ring-[#245A1F]/15"
        />
      </div>

      {/* SECTION BODY TIPTAP EDITOR WITH SOFT SAGE TOOLBAR (Module Editor.png) */}
      <div className="mt-4">
        <span className="block text-xs font-semibold text-[#4b6043] sm:text-sm">
          Section Body
        </span>

        <div className="mt-1.5 rounded-2xl border border-[#c7ddb5] bg-white focus-within:border-[#245A1F]">
          <div
            role="toolbar"
            aria-label="Section formatting"
            className="flex flex-wrap items-center gap-1.5 rounded-t-2xl border-b border-[#ddead1] bg-[#E4EFE0] p-2"
          >
            {(
              [
                {
                  key: "bold",
                  label: "Bold",
                  hint: "Bold (Ctrl+B) — creates a key term",
                  icon: <Bold className="h-4 w-4" strokeWidth={2.3} aria-hidden="true" />,
                  run: () => editor?.chain().focus().toggleBold().run(),
                },
                {
                  key: "italic",
                  label: "Italic",
                  hint: "Italic (Ctrl+I)",
                  icon: <Italic className="h-4 w-4" strokeWidth={2} aria-hidden="true" />,
                  run: () => editor?.chain().focus().toggleItalic().run(),
                },
                {
                  key: "underline",
                  label: "Underline",
                  hint: "Underline (Ctrl+U)",
                  icon: <UnderlineIcon className="h-4 w-4" strokeWidth={2} aria-hidden="true" />,
                  run: () => editor?.chain().focus().toggleUnderline().run(),
                },
                {
                  key: "bulletList",
                  label: "Bullet List",
                  hint: "Bullet list",
                  icon: <List className="h-4 w-4" strokeWidth={2} aria-hidden="true" />,
                  run: () => editor?.chain().focus().toggleBulletList().run(),
                },
                {
                  key: "orderedList",
                  label: "Numbered List",
                  hint: "Numbered list",
                  icon: <ListOrdered className="h-4 w-4" strokeWidth={2} aria-hidden="true" />,
                  run: () => editor?.chain().focus().toggleOrderedList().run(),
                },
                {
                  key: "blockquote",
                  label: "Quote",
                  hint: "Quote (text is bolded automatically)",
                  icon: <Quote className="h-4 w-4" strokeWidth={2} aria-hidden="true" />,
                  run: () => toggleQuote(),
                },
              ] as const
            ).map((b) => (
              <span key={b.key} className="group relative inline-flex">
                <button
                  type="button"
                  disabled={!editable}
                  aria-label={b.hint}
                  aria-pressed={editor?.isActive(b.key) ?? false}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={b.run}
                  className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 ${
                    editor?.isActive(b.key)
                      ? "border-[#245A1F] bg-[#245A1F] text-white"
                      : "border-[#c7ddb5] bg-white text-[#0F2E12] hover:bg-[#F4F7F1]"
                  }`}
                >
                  {b.icon}
                </button>
                <span
                  role="tooltip"
                  className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#0F2E12] px-2 py-1 text-[11px] font-semibold text-white opacity-0 shadow-md transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
                >
                  {b.label}
                </span>
              </span>
            ))}
          </div>

          <div className="min-h-40 px-4 py-3 text-sm leading-relaxed text-[#233320] [&_.ProseMirror]:min-h-36 [&_.ProseMirror]:outline-none [&_.ProseMirror_p]:mb-3 [&_.ProseMirror_strong]:rounded [&_.ProseMirror_strong]:bg-[#E2F0DA] [&_.ProseMirror_strong]:px-1 [&_.ProseMirror_strong]:font-bold [&_.ProseMirror_strong]:text-[#0F2E12] [&_.ProseMirror_ul]:list-disc [&_.ProseMirror_ul]:pl-5 [&_.ProseMirror_ol]:list-decimal [&_.ProseMirror_ol]:pl-5 [&_.ProseMirror_blockquote]:my-3 [&_.ProseMirror_blockquote]:rounded-xl [&_.ProseMirror_blockquote]:border-l-4 [&_.ProseMirror_blockquote]:border-[#87ab69] [&_.ProseMirror_blockquote]:bg-[#F4F7F1] [&_.ProseMirror_blockquote]:px-4 [&_.ProseMirror_blockquote]:py-2 [&_.ProseMirror_blockquote]:italic [&_.ProseMirror_img]:my-3 [&_.ProseMirror_img]:max-h-96 [&_.ProseMirror_img]:rounded-xl">
            <EditorContent editor={editor} />
          </div>
        </div>

        <p className="mt-2 text-xs text-[#606F49]">
          Select text and use the toolbar. Click &ldquo;Review Terms&rdquo; after
          making text bold.
        </p>

        <button
          type="button"
          onClick={() => setShowKeyTerms((v) => !v)}
          className="mt-2.5 inline-flex min-h-9 items-center rounded-xl border border-[#c7ddb5] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0F2E12] transition-colors hover:bg-[#EEF3E9] cursor-pointer"
        >
          Review Terms
        </button>
      </div>

      {/* KEY TERMS & GLOSSARY PANEL (Module Editor.png soft green card) */}
      {showKeyTerms && (
        <div className="mt-4 rounded-2xl border border-[#c7ddb5] bg-[#E8F1E3]/80 p-4 space-y-4">
          <div>
            <h3 className="text-xs font-bold text-[#0F2E12] sm:text-sm">
              Key Terms
            </h3>
            <p className="mt-0.5 text-xs leading-relaxed text-[#4b6043]">
              Untick bold text used only for emphasis. Glossary definitions
              appear on flashcard backs.
            </p>

            {combinedBoldChips.length === 0 ? (
              <p className="mt-2.5 text-xs italic text-[#606F49]">
                Bold any psychology term in the section body above to extract it
                automatically.
              </p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                {combinedBoldChips.map((chip) => (
                  <label
                    key={chip.normalized}
                    className="inline-flex min-h-9 items-center gap-2 rounded-xl border border-[#c7ddb5] bg-white px-3 py-1.5 text-xs font-medium text-[#0F2E12] cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={chip.enabled}
                      disabled={pendingTermOp}
                      onChange={(e) =>
                        handleToggleTermEnabled(chip.savedId, e.target.checked)
                      }
                      className="h-3.5 w-3.5 rounded accent-[#245A1F] cursor-pointer"
                    />
                    <span>{chip.term}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* Glossary entries */}
          <div>
            <p className="text-xs font-semibold text-[#4b6043]">
              Glossary Entries
            </p>

            {glossaryEntries.length > 0 && (
              <div className="mt-2 space-y-2.5">
                {glossaryEntries.map((g) => (
                  <div
                    key={g.id}
                    className="rounded-xl border border-[#c7ddb5] bg-white p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#0F2E12]">
                        {g.term}
                      </span>
                      <button
                        type="button"
                        aria-label={`Remove definition for ${g.term}`}
                        disabled={pendingTermOp}
                        onClick={() => {
                          if (isPreviewMode) return;
                          startTermTransition(async () => {
                            const ok = await dialog.confirm({
                              title: "Remove Definition?",
                              message:
                                g.source === "glossary"
                                  ? `The glossary entry "${g.term}" will be deleted. Its flashcard loses this definition.`
                                  : `The definition for "${g.term}" will be removed from its flashcard.`,
                              confirmLabel: "Remove",
                              tone: "danger",
                            });
                            if (!ok) return;
                            if (g.source === "glossary") {
                              await deleteTerm(g.id);
                            } else {
                              await updateTerm({ termId: g.id, definition: null });
                            }
                            onRefreshTerms();
                          });
                        }}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-[#606F49] hover:bg-[#F4F7F1] hover:text-red-700 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                      </button>
                    </div>
                    <input
                      type="text"
                      defaultValue={g.definition ?? ""}
                      placeholder="Definition shown on flashcard back..."
                      onBlur={(e) => {
                        const val = e.target.value.trim();
                        if (isPreviewMode || val === (g.definition ?? "")) return;
                        startTermTransition(async () => {
                          await updateTerm({
                            termId: g.id,
                            definition: val || null,
                          });
                          onRefreshTerms();
                        });
                      }}
                      className="min-h-9 w-full rounded-lg border border-[#ddead1] bg-[#FAFDF8] px-3 py-1.5 text-xs text-[#0F2E12] focus:border-[#245A1F] focus:bg-white focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            )}

            {showAddGlossary ? (
              <form
                onSubmit={handleAddGlossary}
                className="mt-2.5 space-y-2 rounded-xl border border-[#c7ddb5] bg-white p-3"
              >
                <input
                  type="text"
                  required
                  maxLength={120}
                  placeholder="Term (e.g. superego)"
                  value={newGlossaryTerm}
                  onChange={(e) => setNewGlossaryTerm(e.target.value)}
                  className="min-h-9 w-full rounded-lg border border-[#c7ddb5] px-3 py-1.5 text-xs text-[#0F2E12]"
                />
                <input
                  type="text"
                  required
                  maxLength={600}
                  placeholder="Clear student-facing definition..."
                  value={newGlossaryDef}
                  onChange={(e) => setNewGlossaryDef(e.target.value)}
                  className="min-h-9 w-full rounded-lg border border-[#c7ddb5] px-3 py-1.5 text-xs text-[#0F2E12]"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={pendingTermOp}
                    className="inline-flex min-h-8 items-center rounded-lg bg-[#245A1F] px-3 py-1 text-xs font-semibold text-white cursor-pointer"
                  >
                    Save Entry
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddGlossary(false)}
                    className="inline-flex min-h-8 items-center rounded-lg px-2.5 py-1 text-xs font-medium text-[#606F49] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setShowAddGlossary(true)}
                className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-bold text-[#245A1F] hover:underline cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2.3} aria-hidden="true" />
                <span>Add Glossary Term</span>
              </button>
            )}
          </div>

          {/* Possible terms to add */}
          {suggestions.length > 0 && (
            <div>
              <p className="text-xs font-medium text-[#606F49]">
                Possible terms to add
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {suggestions.map((sug) => (
                  <div
                    key={sug.normalized}
                    className="inline-flex items-center gap-1 rounded-full border border-[#c7ddb5] bg-white py-1 pl-3 pr-1.5 text-xs font-semibold text-[#245A1F]"
                  >
                    <button
                      type="button"
                      disabled={pendingTermOp}
                      onClick={() => {
                        if (isPreviewMode) return;
                        startTermTransition(async () => {
                          await acceptSuggestion({
                            moduleId,
                            sectionId: section.id,
                            term: sug.term,
                            sentence: sug.sentence,
                          });
                          onRefreshTerms();
                        });
                      }}
                      className="inline-flex items-center gap-1 hover:underline cursor-pointer"
                    >
                      <Plus className="h-3 w-3" strokeWidth={2.4} aria-hidden="true" />
                      <span>{sug.term}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Dismiss ${sug.term}`}
                      disabled={pendingTermOp}
                      onClick={() => {
                        if (isPreviewMode) return;
                        startTermTransition(async () => {
                          await dismissSuggestion({
                            moduleId,
                            sectionId: section.id,
                            term: sug.term,
                            sentence: sug.sentence,
                          });
                          onRefreshTerms();
                        });
                      }}
                      className="rounded-full p-0.5 text-[#606F49] hover:bg-[#EEF3E9] cursor-pointer"
                    >
                      <X className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {localMsg && (
            <p className="text-xs font-medium text-[#245A1F]">{localMsg}</p>
          )}
        </div>
      )}

      {/* ADD PICTURE BUTTON (Module Editor.png bottom of section card) */}
      <div className="mt-4">
        <input
          ref={picRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleInsertPicture(f);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          disabled={!editable}
          onClick={() => picRef.current?.click()}
          className="inline-flex min-h-9 items-center gap-2 rounded-xl border border-[#c7ddb5] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0F2E12] transition-colors hover:bg-[#EEF3E9] disabled:opacity-45 cursor-pointer"
        >
          <ImageIcon
            className="h-4 w-4 text-[#245A1F]"
            strokeWidth={2}
            aria-hidden="true"
          />
          <span>Add Picture</span>
        </button>
      </div>
      </fieldset>
    </article>
  );
}

function LockNotice({
  by,
  failed,
  pending,
  floating = false,
  onTakeOver,
  onRetry,
}: {
  by?: string | null;
  failed?: boolean;
  pending: boolean;
  floating?: boolean;
  onTakeOver: () => void;
  onRetry: () => void;
}) {
  const text = failed
    ? "Couldn't confirm the edit lock (connection problem). Editing is paused."
    : by
      ? `Locked: ${by} is editing this module. You are in read-only mode.`
      : "Locked: you no longer hold the edit lock. You are in read-only mode.";
  return (
    <div
      role={floating ? "alert" : undefined}
      aria-live={floating ? "assertive" : undefined}
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-950 sm:text-sm"
    >
      <span className="inline-flex items-center gap-2">
        <Lock className="h-4 w-4 shrink-0 text-amber-700" strokeWidth={2} aria-hidden="true" />
        <span>{text}</span>
      </span>
      <div className="flex items-center gap-2">
        {failed && (
          <button
            type="button"
            onClick={onRetry}
            title="Try to claim the edit lock again"
            className="rounded-xl border border-amber-700 px-3.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer"
          >
            Retry
          </button>
        )}
        <button
          type="button"
          disabled={pending}
          onClick={onTakeOver}
          title="Take the edit lock so you can edit and save"
          className="rounded-xl bg-amber-800 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-900 disabled:opacity-50 cursor-pointer"
        >
          Take Over Lock
        </button>
      </div>
    </div>
  );
}

type MobileSectionPoint = { x: number; y: number };

type MobileSectionGesture =
  | {
      kind: "pan";
      pointerId: number;
      startX: number;
      startY: number;
      startPanX: number;
      startPanY: number;
    }
  | {
      kind: "pinch";
      startDistance: number;
      startScale: number;
      anchorX: number;
      anchorY: number;
    };

function shouldInsertSectionAfter(
  target: HTMLElement,
  clientX: number,
  clientY: number,
) {
  const bounds = target.getBoundingClientRect();
  const hasRowSibling = Array.from(target.parentElement?.children ?? []).some(
    (sibling) =>
      sibling !== target &&
      sibling instanceof HTMLElement &&
      Math.abs(sibling.getBoundingClientRect().top - bounds.top) < 2,
  );

  return hasRowSibling
    ? clientX >= bounds.left + bounds.width / 2
    : clientY >= bounds.top + bounds.height / 2;
}

export function ModuleEditor({
  moduleId,
  initialStatus = "draft",
  initialDoc,
  initialMeta,
  initialUpdatedAt,
  terms,
  categories = [],
  subjects = [],
  isPreviewMode = false,
}: Props) {
  const router = useRouter();
  const coverInputRef = useRef<HTMLInputElement>(null);
  const editorRootRef = useRef<HTMLDivElement | null>(null);
  const {
    isFullscreen,
    isFallbackFullscreen,
    toggleFullscreen: toggleEditorFullscreen,
  } = useFullscreenSurface(editorRootRef);

  const [updatedAt, setUpdatedAt] = useState(initialUpdatedAt);
  const [moduleStatus, setModuleStatus] = useState<"draft" | "published">(
    initialStatus,
  );
  const [lock, setLock] = useState<{
    held: boolean;
    /** true until the first claim answers, so the page never flashes read-only */
    checking?: boolean;
    /** the lock could not be verified (network/server error) */
    failed?: boolean;
    by?: string | null;
  }>({
    held: isPreviewMode,
    checking: !isPreviewMode,
  });
  const lockHeldRef = useRef(isPreviewMode);
  const lockNoticeRef = useRef<HTMLDivElement | null>(null);
  const [lockNoticeVisible, setLockNoticeVisible] = useState(true);
  const lockLocked = !lock.held && !lock.checking;
  useEffect(() => {
    const el = lockNoticeRef.current;
    if (!lockLocked || !el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) =>
      setLockNoticeVisible(entry?.isIntersecting ?? true),
    );
    io.observe(el);
    return () => io.disconnect();
  }, [lockLocked]);
  const [dirty, setDirty] = useState(false);
  useUnsavedChangesGuard(dirty, {
    title: "Leave Without Saving?",
    message:
      "This module has unsaved changes. Leave now and they will be lost — save as a draft first to keep them.",
  });
  const [restorable, setRestorable] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);
  const [pending, startTransition] = useTransition();
  const actionTarget = useSyncExternalStore(
    subscribeToEditorActionTarget,
    getEditorActionTargetSnapshot,
    getEditorActionTargetServerSnapshot,
  );
  const [actionInProgress, setActionInProgress] = useState<
    "save" | "publish" | null
  >(null);
  const [mobileZoomMode, setMobileZoomMode] = useState(false);
  const [mobileZoomOrientation, setMobileZoomOrientation] = useState<"portrait" | "landscape">("portrait");
  const [mobileZoomNotice, setMobileZoomNotice] = useState<string | null>(null);
  const [mobileZoomPercent, setMobileZoomPercent] = useState(100);
  const mobileZoomOwnsFullscreenRef = useRef(false);
  const mobileZoomFocusPendingRef = useRef(false);
  const mobileZoomReturnFocusRef = useRef<HTMLElement | null>(null);
  const mobileZoomEntryButtonRef = useRef<HTMLButtonElement | null>(null);
  const mobileZoomExitButtonRef = useRef<HTMLButtonElement | null>(null);
  const mobileZoomDialogRef = useRef<HTMLElement | null>(null);
  const mobileZoomViewportRef = useRef<HTMLDivElement | null>(null);
  const mobileZoomCanvasRef = useRef<HTMLDivElement | null>(null);
  const mobileZoomScaleRef = useRef(1);
  const mobileZoomPanRef = useRef({ x: 0, y: 0 });
  const mobileZoomPointersRef = useRef(new Map<number, MobileSectionPoint>());
  const mobileZoomGestureRef = useRef<MobileSectionGesture | null>(null);
  const mobileZoomPanMovedRef = useRef(false);
  const mobileZoomTapCandidateRef = useRef<{
    pointerId: number;
    sectionId: string;
  } | null>(null);
  const mobileZoomSuppressCardClickRef = useRef(false);
  const [draggedSectionId, setDraggedSectionId] = useState<string | null>(null);
  const [sectionToSwapId, setSectionToSwapId] = useState<string | null>(null);
  const [sectionToScrollTo, setSectionToScrollTo] = useState<string | null>(null);
  const sectionRefs = useRef(new Map<string, HTMLDivElement>());

  // Structured Module Details form state (Module Editor.png)
  const [title, setTitle] = useState(initialMeta.title ?? "");
  const [subtitle, setSubtitle] = useState(initialMeta.subtitle ?? "");

  const initialCategoryId = useMemo(() => {
    if (initialMeta.subject_id) {
      const sub = subjects.find((s) => s.id === initialMeta.subject_id);
      if (sub) return sub.category_id;
    }
    return categories[0]?.id ?? "";
  }, [categories, initialMeta.subject_id, subjects]);

  const [categoryId, setCategoryId] = useState(initialCategoryId);
  const [subjectId, setSubjectId] = useState(initialMeta.subject_id ?? "");
  const [tagsInput, setTagsInput] = useState(
    (initialMeta.tags ?? []).join(", "),
  );
  const [difficulty, setDifficulty] = useState<DifficultyLevel | "">(
    initialMeta.difficulty ?? "intermediate",
  );
  const [yearLevels, setYearLevels] = useState<number[]>(
    initialMeta.year_levels ?? [1],
  );
  // Exam periods aren't used by the course anymore: no UI, existing values are kept as-is.
  const [examPeriods] = useState<ExamPeriod[]>(
    initialMeta.exam_periods ?? [],
  );
  const [authorsInput, setAuthorsInput] = useState(
    (initialMeta.authors ?? []).join(", "),
  );
  const [questionMix, setQuestionMix] = useState<
    "auto_only" | "manual_only" | "auto_and_manual"
  >(initialMeta.question_mix ?? "auto_and_manual");
  const [coverPath, setCoverPath] = useState<string | null>(
    initialMeta.cover_path ?? null,
  );
  const [footerText, setFooterText] = useState(() =>
    footerToText(initialMeta.footer),
  );

  // Quick inline label creation if category/subject list is empty
  const [quickCategoryName, setQuickCategoryName] = useState("");
  const [quickSubjectName, setQuickSubjectName] = useState("");
  const [showQuickSubjectCreator, setShowQuickSubjectCreator] = useState(false);

  // Structured Section Cards state
  const [sectionDrafts, setSectionDrafts] = useState<EditorSectionDraft[]>(() =>
    parseInitialSections(initialDoc),
  );
  const draggedSectionIndex = draggedSectionId
    ? sectionDrafts.findIndex((section) => section.id === draggedSectionId)
    : -1;
  const draggedSectionLabel =
    draggedSectionIndex >= 0
      ? `Section ${String(draggedSectionIndex + 1).padStart(2, "0")}`
      : "section";
  const sectionToSwapIndex = sectionToSwapId
    ? sectionDrafts.findIndex((section) => section.id === sectionToSwapId)
    : -1;
  const selectedSectionLabel =
    sectionToSwapIndex >= 0
      ? `SECTION ${String(sectionToSwapIndex + 1).padStart(2, "0")}`
      : null;

  useEffect(() => {
    if (!sectionToScrollTo) return;
    const sectionElement = sectionRefs.current.get(sectionToScrollTo);
    if (!sectionElement) return;

    const frame = window.requestAnimationFrame(() => {
      const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      sectionElement.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "start",
      });
      setSectionToScrollTo((current) =>
        current === sectionToScrollTo ? null : current,
      );
    });
    return () => window.cancelAnimationFrame(frame);
  }, [sectionDrafts, sectionToScrollTo]);

  // Claim concurrency edit lock on open, heartbeat every 30s, release on unload.
  // The heartbeat also re-claims a lock that was released meanwhile, so a single
  // admin is never locked out of their own module.
  const applyLockResult = useCallback(
    (res: Awaited<ReturnType<typeof claimEditLock>>) => {
      if (!res.ok) {
        setLock((prev) =>
          prev.held ? prev : { held: false, failed: true, by: null },
        );
        return;
      }
      if (res.data.held) {
        lockHeldRef.current = true;
        setLock({ held: true });
        return;
      }
      const by = res.data.displayName;
      if (lockHeldRef.current) {
        toast.error(
          by
            ? `${by} took over editing. You are now read-only — unsaved changes are kept locally.`
            : "You lost the edit lock. You are now read-only — unsaved changes are kept locally.",
        );
      }
      lockHeldRef.current = false;
      setLock({ held: false, by });
    },
    [],
  );

  const refreshLock = useCallback(async () => {
    try {
      applyLockResult(await heartbeat(moduleId));
    } catch {
      applyLockResult({ ok: false, code: "INTERNAL", message: "" });
    }
  }, [applyLockResult, moduleId]);

  useEffect(() => {
    if (isPreviewMode) return;
    let cancelled = false;
    let retry: ReturnType<typeof setTimeout> | null = null;

    const claim = (attempt: number) => {
      claimEditLock(moduleId)
        .catch(() => ({ ok: false, code: "INTERNAL", message: "" }) as const)
        .then((res) => {
          if (cancelled) return;
          if (attempt === 0) {
            const saved = window.localStorage.getItem(draftKey(moduleId));
            if (saved) setRestorable(saved);
          }
          applyLockResult(res);
          // transient failure: retry a few times with backoff
          if (!res.ok && attempt < 4) {
            retry = setTimeout(() => claim(attempt + 1), 2000 * (attempt + 1));
          }
        });
    };
    claim(0);

    const beat = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void refreshLock();
    }, 30_000);

    // Coming back to the tab: refresh right away (the lock may have gone stale).
    const onVisible = () => {
      if (document.visibilityState === "visible") void refreshLock();
    };
    document.addEventListener("visibilitychange", onVisible);

    const release = () => navigator.sendBeacon("/api/lock/release", moduleId);
    window.addEventListener("pagehide", release);
    return () => {
      cancelled = true;
      if (retry) clearTimeout(retry);
      clearInterval(beat);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pagehide", release);
      lockHeldRef.current = false;
      release();
    };
  }, [applyLockResult, isPreviewMode, moduleId, refreshLock]);

  // Auto-backup unsaved work to localStorage every 10s
  useEffect(() => {
    if (!dirty) return;
    const t = setInterval(() => {
      window.localStorage.setItem(
        draftKey(moduleId),
        JSON.stringify({
          title,
          subtitle,
          subjectId,
          tagsInput,
          difficulty,
          yearLevels,
          examPeriods,
          authorsInput,
          footerText,
          sectionDrafts,
          at: Date.now(),
        }),
      );
    }, 10_000);

    return () => clearInterval(t);
  }, [
    authorsInput,
    difficulty,
    dirty,
    examPeriods,
    footerText,
    moduleId,
    sectionDrafts,
    subjectId,
    subtitle,
    tagsInput,
    title,
    yearLevels,
  ]);

  const filteredSubjects = useMemo(
    () =>
      categoryId
        ? subjects.filter((s) => s.category_id === categoryId)
        : subjects,
    [categoryId, subjects],
  );

  const totalChars = useMemo(
    () =>
      sectionDrafts.reduce(
        (sum, s) =>
          sum +
          s.heading.length +
          s.subheading.length +
          docToPlainText(s.bodyDoc).length,
        0,
      ),
    [sectionDrafts],
  );

  const persist = useCallback(
    (publishTarget?: "draft" | "published") => {
      setFeedback(null);
      if (!title.trim()) {
        setFeedback({ kind: "error", text: "Module title is required." });
        return;
      }

      const { doc: assembledDoc, removed: removedImages } = stripInvalidImages(
        combineSectionDraftsToDoc(sectionDrafts),
        moduleId,
      );
      if (removedImages > 0) {
        toast.info(
          `${removedImages} picture${removedImages === 1 ? " was" : "s were"} not uploaded (pasted from elsewhere) and ${removedImages === 1 ? "was" : "were"} left out. Use "Add picture" to upload ${removedImages === 1 ? "it" : "them"}.`,
        );
      }
      // sanitizeDoc rebuilds every node from plain object literals. TipTap/ProseMirror
      // attrs are null-prototype objects, which the Server Action serializer sends
      // as `null` (that dropped image paths -> "Invalid image path (missing)").
      let docToSave: DocNode;
      try {
        docToSave = sanitizeDoc(assembledDoc, { profile: "module", moduleId });
      } catch (err) {
        setFeedback({
          kind: "error",
          text: err instanceof ContentValidationError ? err.message : "This content could not be validated.",
        });
        return;
      }

      const metaPayload = {
        title: title.trim(),
        subtitle: subtitle.trim() || null,
        subject_id: subjectId || null,
        difficulty: difficulty || null,
        year_levels: yearLevels,
        exam_periods: examPeriods,
        cover_path: coverPath,
        footer: textToFooterDoc(footerText),
        question_mix: questionMix,
        authors: authorsInput
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        tags: tagsInput
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      };

      setActionInProgress(
        publishTarget === "published" ? "publish" : "save",
      );
      startTransition(async () => {
        try {
          if (isPreviewMode) {
            const nextSt = publishTarget ?? moduleStatus;
            if (publishTarget) setModuleStatus(publishTarget);
            savePreviewCatalogModuleEdit(moduleId, {
              title: title.trim(),
              subtitle: subtitle.trim() || null,
              status: nextSt,
              sectionCount: sectionDrafts.length,
              sections: sectionDrafts.map((sd, idx) => ({
                id: sd.id,
                position: idx,
                title: sd.heading || null,
                content: sd.bodyDoc,
              })),
            });
            invalidateRenderedRoutes();
            setDirty(false);
            setFeedback({
              kind: "ok",
              text:
                publishTarget === "published"
                  ? "Module published in preview!"
                  : "Draft saved in preview.",
            });
            return;
          }

          const saveRes = await saveModuleContent({
            moduleId,
            expectedUpdatedAt: updatedAt,
            meta: metaPayload,
            doc: docToSave,
          });
          if (!saveRes.ok) {
            setFeedback({ kind: "error", text: saveRes.message });
            return;
          }

          setUpdatedAt(saveRes.data.updatedAt);
          setDirty(false);
          window.localStorage.removeItem(draftKey(moduleId));

          if (publishTarget && publishTarget !== moduleStatus) {
            const stRes = await setStatus({ moduleId, status: publishTarget });
            if (!stRes.ok) {
              setFeedback({
                kind: "error",
                text: `Content saved, but status change failed: ${stRes.message}`,
              });
              return;
            }
            setModuleStatus(publishTarget);
          }

          setFeedback({
            kind: "ok",
            text:
              publishTarget === "published"
                ? "Changes published to Student Library!"
                : "Module saved.",
          });
          invalidateRenderedRoutes();
          router.refresh();
        } finally {
          setActionInProgress(null);
        }
      });
    },
    [
      authorsInput,
      coverPath,
      difficulty,
      examPeriods,
      footerText,
      isPreviewMode,
      moduleId,
      moduleStatus,
      questionMix,
      router,
      sectionDrafts,
      subjectId,
      subtitle,
      tagsInput,
      title,
      updatedAt,
      yearLevels,
    ],
  );

  async function handleCoverUpload(file: File) {
    if (isPreviewMode) {
      setFeedback({
        kind: "ok",
        text: "Cover image upload activates when Supabase Storage is configured.",
      });
      return;
    }
    try {
      const up = await compressAndUpload(file, "module", moduleId);
      setCoverPath(up.path);
      setDirty(true);
      setFeedback({
        kind: "ok",
        text: "Cover uploaded. Click Save or Publish to apply.",
      });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Cover upload failed.",
      });
    }
  }

  async function takeOver() {
    if (lock.by) {
      const ok = await dialog.confirm({
        title: "Take Over Editing?",
        message: `${lock.by} is editing this module. If you take over, they switch to read-only and any changes they haven't saved can't be saved.`,
        confirmLabel: "Take Over Lock",
        tone: "warning",
      });
      if (!ok) return;
    }
    startTransition(async () => {
      const res = await takeOverLock(moduleId);
      if (res.ok) {
        lockHeldRef.current = true;
        setLock({ held: true });
        toast.success("You now hold the edit lock.");
      } else {
        toast.error(res.message);
      }
    });
  }

  // Mirror save results as toasts: the inline banner sits at the top of a long page.
  useEffect(() => {
    if (!feedback) return;
    if (feedback.kind === "error") toast.error(feedback.text);
    else toast.success(feedback.text);
  }, [feedback]);

  function addSection() {
    const id = crypto.randomUUID();
    setDirty(true);
    setSectionToScrollTo(id);
    setSectionDrafts((prev) => [
      ...prev,
      {
        id,
        heading: `Section ${prev.length + 1}`,
        subheading: "",
        bodyDoc: { type: "doc", content: [{ type: "paragraph" }] },
      },
    ]);
  }

  function reorderSection(
    sourceId: string,
    targetId: string,
    insertAfter: boolean,
  ) {
    const sourceIndex = sectionDrafts.findIndex((section) => section.id === sourceId);
    const targetIndex = sectionDrafts.findIndex((section) => section.id === targetId);
    if (sourceIndex < 0 || targetIndex < 0 || sourceId === targetId) return;

    const rawInsertionIndex = targetIndex + (insertAfter ? 1 : 0);
    const insertionIndex =
      sourceIndex < rawInsertionIndex ? rawInsertionIndex - 1 : rawInsertionIndex;
    if (sourceIndex === insertionIndex) return;

    setDirty(true);
    setSectionDrafts((prev) => {
      const fromIndex = prev.findIndex((section) => section.id === sourceId);
      const toIndex = prev.findIndex((section) => section.id === targetId);
      if (fromIndex < 0 || toIndex < 0) return prev;

      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      if (!moved) return prev;
      let nextInsertionIndex = toIndex + (insertAfter ? 1 : 0);
      if (fromIndex < nextInsertionIndex) nextInsertionIndex -= 1;
      if (fromIndex === nextInsertionIndex) return prev;
      next.splice(nextInsertionIndex, 0, moved);
      return next;
    });
  }

  function handleSectionSwapTap(sectionId: string) {
    if (!lock.held) return;

    if (!sectionToSwapId) {
      if (!sectionDrafts.some((section) => section.id === sectionId)) return;
      setSectionToSwapId(sectionId);
      setMobileZoomNotice(null);
      return;
    }

    const sourceIndex = sectionDrafts.findIndex(
      (section) => section.id === sectionToSwapId,
    );
    const destinationIndex = sectionDrafts.findIndex(
      (section) => section.id === sectionId,
    );
    if (sourceIndex < 0 || destinationIndex < 0) {
      setSectionToSwapId(null);
      setMobileZoomNotice("Select a section again to swap its position.");
      return;
    }

    const sourceLabel = `SECTION ${String(sourceIndex + 1).padStart(2, "0")}`;
    if (sectionToSwapId === sectionId) {
      setSectionToSwapId(null);
      setMobileZoomNotice(`${sourceLabel} swap selection canceled.`);
      return;
    }

    const destinationLabel = `SECTION ${String(destinationIndex + 1).padStart(2, "0")}`;
    setDirty(true);
    setSectionDrafts((prev) => {
      const fromIndex = prev.findIndex((section) => section.id === sectionToSwapId);
      const toIndex = prev.findIndex((section) => section.id === sectionId);
      if (fromIndex < 0 || toIndex < 0) return prev;

      const next = [...prev];
      [next[fromIndex], next[toIndex]] = [next[toIndex], next[fromIndex]];
      return next;
    });
    setSectionToSwapId(null);
    setMobileZoomNotice(`${sourceLabel} and ${destinationLabel} swapped.`);
  }

  function handleSectionSwapSurfaceTap(
    sectionId: string,
    event?: React.MouseEvent<HTMLElement>,
  ) {
    if (mobileZoomSuppressCardClickRef.current) {
      mobileZoomSuppressCardClickRef.current = false;
      if (event?.detail !== 0) return;
    }
    handleSectionSwapTap(sectionId);
  }

  function applyMobileZoomTransform(scale: number, pan: MobileSectionPoint) {
    const nextScale = Math.min(
      MOBILE_ZOOM_MAX_SCALE,
      Math.max(MOBILE_ZOOM_MIN_SCALE, scale),
    );
    mobileZoomScaleRef.current = nextScale;
    mobileZoomPanRef.current = pan;
    if (mobileZoomCanvasRef.current) {
      // Keep each card's layout width steady while zooming out, and expand the
      // unscaled grid so additional cards reflow into view as they do on desktop.
      const layoutWidthScale = Math.max(1, 1 / nextScale);
      mobileZoomCanvasRef.current.style.width = `${layoutWidthScale * 100}%`;
      mobileZoomCanvasRef.current.style.transform =
        `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${nextScale})`;
    }
  }

  function enterMobileZoomMode() {
    mobileZoomFocusPendingRef.current = true;
    mobileZoomReturnFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    mobileZoomPointersRef.current.clear();
    mobileZoomGestureRef.current = null;
    mobileZoomPanMovedRef.current = false;
    mobileZoomTapCandidateRef.current = null;
    mobileZoomSuppressCardClickRef.current = false;
    setDraggedSectionId(null);
    setSectionToSwapId(null);
    applyMobileZoomTransform(1, { x: 0, y: 0 });
    setMobileZoomPercent(100);
    setMobileZoomNotice(null);
    const currentOrientation = window.screen.orientation?.type.startsWith("landscape")
      ? "landscape"
      : "portrait";
    setMobileZoomOrientation(currentOrientation);
    setMobileZoomMode(true);
  }

  const exitMobileZoomMode = useCallback(() => {
    mobileZoomPointersRef.current.clear();
    mobileZoomGestureRef.current = null;
    mobileZoomPanMovedRef.current = false;
    mobileZoomTapCandidateRef.current = null;
    mobileZoomSuppressCardClickRef.current = false;
    mobileZoomScaleRef.current = 1;
    mobileZoomPanRef.current = { x: 0, y: 0 };
    if (mobileZoomCanvasRef.current) {
      mobileZoomCanvasRef.current.style.removeProperty("transform");
      mobileZoomCanvasRef.current.style.removeProperty("width");
    }
    setDraggedSectionId(null);
    setSectionToSwapId(null);
    setMobileZoomPercent(100);
    setMobileZoomMode(false);
    const screenOrientation = window.screen.orientation as ScreenOrientation & {
      unlock?: () => void;
    };
    screenOrientation?.unlock?.();

    if (mobileZoomOwnsFullscreenRef.current) {
      mobileZoomOwnsFullscreenRef.current = false;
      if (isFullscreen) void toggleEditorFullscreen();
    }
  }, [isFullscreen, toggleEditorFullscreen]);

  async function chooseMobileZoomOrientation(orientation: "portrait" | "landscape") {
    setMobileZoomNotice(null);
    const screenOrientation = window.screen.orientation as ScreenOrientation & {
      lock?: (orientation: "portrait" | "landscape") => Promise<void>;
    };
    if (typeof screenOrientation?.lock !== "function") {
      setMobileZoomOrientation(orientation);
      setMobileZoomNotice(
        `Rotate your device to ${orientation}; automatic orientation locking is not supported here.`,
      );
      return;
    }

    try {
      if (!isFullscreen) {
        mobileZoomOwnsFullscreenRef.current = true;
        await toggleEditorFullscreen();
      }
      await screenOrientation.lock(orientation);
      setMobileZoomOrientation(orientation);
      setMobileZoomNotice(`${orientation === "landscape" ? "Landscape" : "Portrait"} view selected.`);
    } catch {
      setMobileZoomOrientation(orientation);
      setMobileZoomNotice(
        `Rotate your device to ${orientation}; this browser could not lock orientation automatically.`,
      );
    }
  }

  function handleMobileZoomPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (!mobileZoomMode) return;
    if (mobileZoomPointersRef.current.size === 0) {
      mobileZoomTapCandidateRef.current = null;
      mobileZoomSuppressCardClickRef.current = false;
    }
    if (event.pointerType !== "touch") return;
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    // Section reordering in mobile zoom mode is tap-to-swap. Keep pointer
    // gestures reserved for panning and pinching so taps on controls remain native.
    const viewport = mobileZoomViewportRef.current;
    if (!viewport) return;
    const bounds = viewport.getBoundingClientRect();
    const point = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
    const pointers = mobileZoomPointersRef.current;
    pointers.set(event.pointerId, point);
    const sectionCard = target.closest("[data-pq-section-id]");
    const isSectionSwapControl = Boolean(
      target.closest("[data-pq-section-swap-control]"),
    );
    const isInteractiveTarget = Boolean(
      target.closest("button,input,textarea,select,a,[role='button'],[contenteditable='true']") &&
        (!sectionCard || isSectionSwapControl),
    );

    if (pointers.size === 1) {
      mobileZoomGestureRef.current = null;
      if (isInteractiveTarget) {
        mobileZoomTapCandidateRef.current = null;
        return;
      }
      mobileZoomPanMovedRef.current = false;
      const sectionId = target
        .closest("[data-pq-section-id]")
        ?.getAttribute("data-pq-section-id");
      // Pointer capture may retarget the browser's click to the viewport, so
      // a stationary section tap is selected directly on pointerup instead.
      mobileZoomTapCandidateRef.current = sectionId
        ? { pointerId: event.pointerId, sectionId }
        : null;
      const pan = mobileZoomPanRef.current;
      mobileZoomGestureRef.current = {
        kind: "pan",
        pointerId: event.pointerId,
        startX: point.x,
        startY: point.y,
        startPanX: pan.x,
        startPanY: pan.y,
      };
      event.currentTarget.setPointerCapture(event.pointerId);
    } else if (pointers.size >= 2) {
      mobileZoomTapCandidateRef.current = null;
      const [first, second] = Array.from(pointers.values());
      if (!first || !second) return;
      const midpoint = { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
      const scale = mobileZoomScaleRef.current;
      const pan = mobileZoomPanRef.current;
      mobileZoomGestureRef.current = {
        kind: "pinch",
        startDistance: Math.max(1, Math.hypot(second.x - first.x, second.y - first.y)),
        startScale: scale,
        anchorX: (midpoint.x - pan.x) / scale,
        anchorY: (midpoint.y - pan.y) / scale,
      };
      event.currentTarget.setPointerCapture(event.pointerId);
      event.preventDefault();
    }
  }

  function handleMobileZoomPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!mobileZoomMode || event.pointerType !== "touch") return;
    const viewport = mobileZoomViewportRef.current;
    const pointers = mobileZoomPointersRef.current;
    if (!viewport || !pointers.has(event.pointerId)) return;
    const bounds = viewport.getBoundingClientRect();
    pointers.set(event.pointerId, {
      x: event.clientX - bounds.left,
      y: event.clientY - bounds.top,
    });

    const gesture = mobileZoomGestureRef.current;
    if (gesture?.kind === "pan" && gesture.pointerId === event.pointerId && pointers.size === 1) {
      const point = pointers.get(event.pointerId);
      if (!point) return;
      if (Math.hypot(point.x - gesture.startX, point.y - gesture.startY) > 8) {
        mobileZoomPanMovedRef.current = true;
        mobileZoomTapCandidateRef.current = null;
      }
      applyMobileZoomTransform(mobileZoomScaleRef.current, {
        x: gesture.startPanX + point.x - gesture.startX,
        y: gesture.startPanY + point.y - gesture.startY,
      });
      event.preventDefault();
    } else if (gesture?.kind === "pinch" && pointers.size >= 2) {
      const [first, second] = Array.from(pointers.values());
      if (!first || !second) return;
      const distance = Math.max(1, Math.hypot(second.x - first.x, second.y - first.y));
      const scale = Math.min(
        MOBILE_ZOOM_MAX_SCALE,
        Math.max(
          MOBILE_ZOOM_MIN_SCALE,
          gesture.startScale * distance / gesture.startDistance,
        ),
      );
      const midpoint = { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
      applyMobileZoomTransform(scale, {
        x: midpoint.x - gesture.anchorX * scale,
        y: midpoint.y - gesture.anchorY * scale,
      });
      event.preventDefault();
    }
  }

  function handleMobileZoomPointerUp(event: React.PointerEvent<HTMLDivElement>) {
    if (!mobileZoomMode || event.pointerType !== "touch") return;
    const pointers = mobileZoomPointersRef.current;
    if (!pointers.has(event.pointerId)) return;
    const gesture = mobileZoomGestureRef.current;
    const wasPinching = gesture?.kind === "pinch";
    const endedMovedPan =
      gesture?.kind === "pan" &&
      gesture.pointerId === event.pointerId &&
      mobileZoomPanMovedRef.current;
    const tapCandidate = mobileZoomTapCandidateRef.current;
    const endedSectionTap =
      !wasPinching &&
      gesture?.kind === "pan" &&
      gesture.pointerId === event.pointerId &&
      pointers.size === 1 &&
      !mobileZoomPanMovedRef.current &&
      tapCandidate?.pointerId === event.pointerId;
    if (endedSectionTap && tapCandidate) {
      const releasedSectionId = document
        .elementFromPoint(event.clientX, event.clientY)
        ?.closest("[data-pq-section-id]")
        ?.getAttribute("data-pq-section-id");
      if (releasedSectionId === tapCandidate.sectionId) {
        mobileZoomSuppressCardClickRef.current = true;
        handleSectionSwapTap(tapCandidate.sectionId);
      }
    }
    if (tapCandidate?.pointerId === event.pointerId) {
      mobileZoomTapCandidateRef.current = null;
    }
    if (wasPinching || endedMovedPan) mobileZoomSuppressCardClickRef.current = true;
    pointers.delete(event.pointerId);
    if (wasPinching) setMobileZoomPercent(Math.round(mobileZoomScaleRef.current * 100));

    if (pointers.size === 1) {
      const [pointerId, point] = Array.from(pointers.entries())[0] ?? [];
      if (pointerId !== undefined && point) {
        const pan = mobileZoomPanRef.current;
        mobileZoomPanMovedRef.current = false;
        mobileZoomGestureRef.current = {
          kind: "pan",
          pointerId,
          startX: point.x,
          startY: point.y,
          startPanX: pan.x,
          startPanY: pan.y,
        };
      }
    } else if (pointers.size === 0) {
      mobileZoomGestureRef.current = null;
      mobileZoomPanMovedRef.current = false;
    }
  }

  function handleMobileZoomPointerCancel(event: React.PointerEvent<HTMLDivElement>) {
    if (!mobileZoomMode || event.pointerType !== "touch") return;
    const pointers = mobileZoomPointersRef.current;
    if (!pointers.has(event.pointerId)) return;
    const gesture = mobileZoomGestureRef.current;
    const wasPinching = gesture?.kind === "pinch";
    const endedMovedPan =
      gesture?.kind === "pan" &&
      gesture.pointerId === event.pointerId &&
      mobileZoomPanMovedRef.current;
    if (mobileZoomTapCandidateRef.current?.pointerId === event.pointerId) {
      mobileZoomTapCandidateRef.current = null;
    }
    if (wasPinching || endedMovedPan) mobileZoomSuppressCardClickRef.current = true;
    pointers.delete(event.pointerId);
    if (wasPinching) setMobileZoomPercent(Math.round(mobileZoomScaleRef.current * 100));
    if (pointers.size === 1) {
      const [pointerId, point] = Array.from(pointers.entries())[0] ?? [];
      if (pointerId !== undefined && point) {
        const pan = mobileZoomPanRef.current;
        mobileZoomPanMovedRef.current = false;
        mobileZoomGestureRef.current = {
          kind: "pan",
          pointerId,
          startX: point.x,
          startY: point.y,
          startPanX: pan.x,
          startPanY: pan.y,
        };
      }
    } else if (pointers.size === 0) {
      mobileZoomGestureRef.current = null;
      mobileZoomPanMovedRef.current = false;
    }
  }

  useEffect(() => {
    if (mobileZoomMode) {
      mobileZoomExitButtonRef.current?.focus({ preventScroll: true });
      return;
    }

    if (!mobileZoomFocusPendingRef.current) return;
    mobileZoomFocusPendingRef.current = false;
    const previousFocus = mobileZoomReturnFocusRef.current;
    mobileZoomReturnFocusRef.current = null;
    if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    else mobileZoomEntryButtonRef.current?.focus({ preventScroll: true });
  }, [mobileZoomMode]);

  useEffect(() => {
    if (!mobileZoomMode) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        exitMobileZoomMode();
        return;
      }
      if (event.key !== "Tab") return;

      const dialogElement = mobileZoomDialogRef.current;
      const focusableElements = Array.from(
        dialogElement?.querySelectorAll<HTMLElement>(
          'a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"]),[contenteditable="true"]',
        ) ?? [],
      ).filter((element) => element.getClientRects().length > 0);
      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];
      if (!firstElement || !lastElement) {
        event.preventDefault();
        return;
      }

      const focusIsOutsideDialog = !dialogElement?.contains(document.activeElement);
      if (event.shiftKey && (document.activeElement === firstElement || focusIsOutsideDialog)) {
        event.preventDefault();
        lastElement.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === lastElement || focusIsOutsideDialog)
      ) {
        event.preventDefault();
        firstElement.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [exitMobileZoomMode, mobileZoomMode]);

  const coverUrl = moduleImageUrl(coverPath);

  return (
    <div
      ref={editorRootRef}
      className={`pq-editor-fullscreen-root space-y-5 ${isFallbackFullscreen ? "pq-fullscreen-fallback" : ""}`}
    >
      {/* TOP DARK MOSS MODULE AUTHORING HEADER (Module Editor.png) */}
      <section data-pq-page-header className="rounded-3xl border border-[#3F7A2E]/50 bg-[#0F2E12] p-5 text-white shadow-card sm:p-7">
        <h1 className="text-2xl font-bold leading-tight text-white sm:text-3xl">
          {title.trim() || "Untitled module"}
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-[#CFE1B9] sm:text-sm">
          Write once. Use the same content in Study, Practice and Challenge.
        </p>

        {/* Action Buttons: Fullscreen | Preview */}
        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void toggleEditorFullscreen()}
            aria-label={isFullscreen ? "Exit fullscreen editor" : "Open module editor fullscreen"}
            title={isFullscreen ? "Exit fullscreen" : "Fullscreen editor"}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#3F7A2E] bg-[#163B19] px-3.5 py-2 text-xs font-semibold text-[#DCEBCA] transition-colors hover:bg-[#1E4D1B] sm:text-sm cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            ) : (
              <Maximize2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            )}
            <span>{isFullscreen ? "Exit Fullscreen" : "Fullscreen"}</span>
          </button>

          <Link
            href={`/admin/modules/${moduleId}/preview`}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#3F7A2E] bg-[#163B19] px-4 py-2 text-xs font-semibold text-[#DCEBCA] transition-colors hover:bg-[#1E4D1B] sm:text-sm cursor-pointer"
          >
            <Eye className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            <span>Preview</span>
          </Link>

        </div>

        {/* Sub-navigation Tabs (Module Editor.png) */}
        <nav
          aria-label="Module editor tabs"
          className="pq-scroll-x mt-6 flex items-center gap-5 border-t border-[#245A1F]/70 pt-3"
        >
          <span className="border-b-2 border-[#87ab69] pb-1.5 text-xs font-semibold text-white sm:text-sm">
            Module Content
          </span>
          <Link
            href={`/admin/modules/${moduleId}/questions`}
            className="border-b-2 border-transparent pb-1.5 text-xs font-medium text-[#A9C78B] transition-colors hover:text-white sm:text-sm cursor-pointer"
          >
            Questions &amp; Flashcards
          </Link>
          <Link
            href={`/admin/modules/${moduleId}/preview`}
            className="border-b-2 border-transparent pb-1.5 text-xs font-medium text-[#A9C78B] transition-colors hover:text-white sm:text-sm cursor-pointer"
          >
            Student Preview
          </Link>
          <Link
            href={`/admin/modules/${moduleId}/report`}
            className="border-b-2 border-transparent pb-1.5 text-xs font-medium text-[#A9C78B] transition-colors hover:text-white sm:text-sm cursor-pointer"
          >
            Missed Terms
          </Link>
        </nav>
      </section>

      {/* LOCK OR RESTORE BANNERS */}
      {!lock.held && !lock.checking && (
        <>
          <div ref={lockNoticeRef}>
          <LockNotice
            by={lock.by}
            failed={lock.failed}
            pending={pending}
            onTakeOver={takeOver}
            onRetry={() => void refreshLock()}
          />
          </div>
          {/* Floating copy pinned to the viewport so it is seen even when scrolled far down. */}
          {!lockNoticeVisible && (
          <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex justify-center px-3 sm:bottom-5">
            <div className="pointer-events-auto w-full max-w-2xl shadow-lg">
              <LockNotice
                by={lock.by}
                failed={lock.failed}
                pending={pending}
                onTakeOver={takeOver}
                onRetry={() => void refreshLock()}
                floating
              />
            </div>
          </div>
          )}
        </>
      )}

      {restorable && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#b3cf99] bg-[#EEF3E9] px-4 py-3 text-xs font-medium text-[#0F2E12]">
          <span>An unsaved local draft was found in this browser.</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                try {
                  const parsed = JSON.parse(restorable) as {
                    title?: string;
                    subtitle?: string;
                    sectionDrafts?: EditorSectionDraft[];
                  };
                  if (parsed.title) setTitle(parsed.title);
                  if (parsed.subtitle !== undefined) setSubtitle(parsed.subtitle);
                  if (parsed.sectionDrafts?.length) {
                    setSectionDrafts(parsed.sectionDrafts);
                  }
                  setDirty(true);
                } catch {
                  // ignore
                }
                setRestorable(null);
              }}
              className="rounded-lg bg-[#245A1F] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
            >
              Restore
            </button>
            <button
              type="button"
              onClick={async () => {
                const ok = await dialog.confirm({
                  title: "Discard Local Draft?",
                  message: "The unsaved draft found in this browser will be deleted. This can't be undone.",
                  confirmLabel: "Discard Draft",
                  tone: "danger",
                });
                if (!ok) return;
                window.localStorage.removeItem(draftKey(moduleId));
                setRestorable(null);
              }}
              className="rounded-lg border border-[#c7ddb5] bg-white px-3 py-1.5 text-xs font-semibold text-[#4b6043] cursor-pointer"
            >
              Discard
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className={`flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs font-semibold sm:text-sm ${
            feedback.kind === "ok"
              ? "border-[#95bb72] bg-[#EEF3E9] text-[#0F2E12]"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          {feedback.kind === "ok" ? (
            <Check
              className="h-4 w-4 shrink-0 text-[#245A1F]"
              strokeWidth={2.2}
              aria-hidden="true"
            />
          ) : (
            <AlertCircle
              className="h-4 w-4 shrink-0"
              strokeWidth={2}
              aria-hidden="true"
            />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* CARD 1: MODULE DETAILS (Module Editor.png white details form) */}
      <section className="rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-7 space-y-4">
        <div className="flex items-center gap-2.5">
          <BookOpen
            className="h-5 w-5 shrink-0 text-[#245A1F]"
            strokeWidth={2}
            aria-hidden="true"
          />
          <h2 className="text-lg font-bold text-[#0F2E12] sm:text-xl">
            Module Details
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#4b6043] sm:text-sm">
              Title *
            </label>
            <input
              type="text"
              required
              disabled={!lock.held}
              maxLength={160}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setDirty(true);
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-[#c7ddb5] bg-white px-3.5 py-2.5 text-sm text-[#0F2E12] focus:border-[#245A1F] focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#4b6043] sm:text-sm">
              Subtitle
            </label>
            <input
              type="text"
              disabled={!lock.held}
              maxLength={200}
              placeholder="e.g. Freud, Jung and the humanists"
              value={subtitle}
              onChange={(e) => {
                setSubtitle(e.target.value);
                setDirty(true);
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-[#c7ddb5] bg-white px-3.5 py-2.5 text-sm text-[#0F2E12] focus:border-[#245A1F] focus:outline-none"
            />
          </div>

          {/* Category */}
          <div>
            <label className="block text-xs font-semibold text-[#4b6043] sm:text-sm">
              Category
            </label>
            <div className="mt-1.5">
              <AnimatedSelect
                disabled={!lock.held}
                ariaLabel="Module category"
                value={categoryId}
                onChange={(nextCat) => {
                  setCategoryId(nextCat);
                  const firstSub = subjects.find(
                    (s) => s.category_id === nextCat,
                  );
                  setSubjectId(firstSub?.id ?? "");
                  setDirty(true);
                }}
                options={[
                  { value: "", label: "Uncategorized" },
                  ...categories.map((c) => ({
                    value: c.id,
                    label: c.name,
                  })),
                ]}
              />
            </div>
          </div>

          {/* Subject */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <label className="block text-xs font-semibold text-[#4b6043] sm:text-sm">
                Subject
              </label>
              {!isPreviewMode && (
                <button
                  type="button"
                  onClick={() => setShowQuickSubjectCreator((v) => !v)}
                  className="text-[11px] font-semibold text-[#245A1F] hover:underline cursor-pointer"
                >
                  + Quick add
                </button>
              )}
            </div>
            <div className="mt-1.5">
              <AnimatedSelect
                disabled={!lock.held}
                ariaLabel="Module subject"
                value={subjectId}
                onChange={(val) => {
                  setSubjectId(val);
                  setDirty(true);
                }}
                options={[
                  { value: "", label: "No Subject Selected" },
                  ...filteredSubjects.map((s) => ({
                    value: s.id,
                    label: s.name,
                  })),
                ]}
              />
            </div>
          </div>

          {showQuickSubjectCreator && !isPreviewMode && (
            <div className="sm:col-span-2 rounded-2xl border border-[#c7ddb5] bg-[#F8FAF6] p-3.5 space-y-2.5">
              <p className="text-xs font-bold text-[#0F2E12]">
                Quick-Create Category &amp; Subject
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  placeholder="New Category (if needed)"
                  value={quickCategoryName}
                  onChange={(e) => setQuickCategoryName(e.target.value)}
                  className="min-h-9 rounded-xl border border-[#c7ddb5] bg-white px-3 py-1.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="New Subject name"
                  value={quickSubjectName}
                  onChange={(e) => setQuickSubjectName(e.target.value)}
                  className="min-h-9 rounded-xl border border-[#c7ddb5] bg-white px-3 py-1.5 text-xs"
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  startTransition(async () => {
                    let targetCatId = categoryId;
                    if (quickCategoryName.trim()) {
                      const cRes = await upsertCategory({
                        name: quickCategoryName.trim(),
                        position: categories.length + 1,
                      });
                      if (cRes.ok) {
                        targetCatId = cRes.data.id;
                        setCategoryId(targetCatId);
                      }
                    }
                    if (targetCatId && quickSubjectName.trim()) {
                      const sRes = await upsertSubject({
                        categoryId: targetCatId,
                        name: quickSubjectName.trim(),
                        position: subjects.length + 1,
                      });
                      if (sRes.ok) setSubjectId(sRes.data.id);
                    }
                    setQuickCategoryName("");
                    setQuickSubjectName("");
                    setShowQuickSubjectCreator(false);
                    router.refresh();
                  })
                }
                className="inline-flex min-h-8 items-center rounded-lg bg-[#245A1F] px-3 py-1 text-xs font-semibold text-white cursor-pointer"
              >
                Create &amp; select
              </button>
            </div>
          )}

          {/* Tags */}
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#4b6043] sm:text-sm">
              Tags{" "}
              <span className="font-normal text-[#606F49]">
                (comma-separated)
              </span>
            </label>
            <input
              type="text"
              disabled={!lock.held}
              placeholder="Freud, Midterms, Unconscious"
              value={tagsInput}
              onChange={(e) => {
                setTagsInput(e.target.value);
                setDirty(true);
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-[#c7ddb5] bg-white px-3.5 py-2.5 text-sm text-[#0F2E12] focus:border-[#245A1F] focus:outline-none"
            />
          </div>

          {/* Difficulty */}
          <div>
            <label className="block text-xs font-semibold text-[#4b6043] sm:text-sm">
              Difficulty
            </label>
            <div className="mt-1.5">
              <AnimatedSelect
                disabled={!lock.held}
                ariaLabel="Module difficulty"
                value={difficulty}
                onChange={(val) => {
                  setDifficulty(val as DifficultyLevel | "");
                  setDirty(true);
                }}
                options={[
                  { value: "", label: "Unspecified" },
                  { value: "beginner", label: "Beginner" },
                  { value: "intermediate", label: "Intermediate" },
                  { value: "advanced", label: "Advanced" },
                ]}
              />
            </div>
          </div>

          {/* Question Mix */}
          <div>
            <label className="block text-xs font-semibold text-[#4b6043] sm:text-sm">
              Quiz Question Source
            </label>
            <div className="mt-1.5">
              <AnimatedSelect
                disabled={!lock.held}
                ariaLabel="Quiz question source"
                value={questionMix}
                onChange={(val) => {
                  setQuestionMix(
                    val as "auto_only" | "manual_only" | "auto_and_manual",
                  );
                  setDirty(true);
                }}
                options={[
                  {
                    value: "auto_and_manual",
                    label: "Auto Terms & Manual Questions",
                  },
                  { value: "auto_only", label: "Auto-Extracted Terms Only" },
                  { value: "manual_only", label: "Manual Questions Only" },
                ]}
              />
            </div>
          </div>

          {/* Year level checkboxes */}
          <div>
            <span className="block text-xs font-semibold text-[#4b6043] sm:text-sm">
              Year Level
            </span>
            <div className="mt-2 flex flex-wrap gap-3">
              {[
                { yr: 1, label: "1st Year" },
                { yr: 2, label: "2nd Year" },
                { yr: 3, label: "3rd Year" },
                { yr: 4, label: "4th Year" },
              ].map((item) => {
                const checked = yearLevels.includes(item.yr);
                return (
                  <label
                    key={item.yr}
                    className="inline-flex items-center gap-2 text-xs font-medium text-[#0F2E12] sm:text-sm cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      disabled={!lock.held}
                      checked={checked}
                      onChange={(e) => {
                        setDirty(true);
                        setYearLevels((prev) =>
                          e.target.checked
                            ? [...prev, item.yr].sort()
                            : prev.filter((y) => y !== item.yr),
                        );
                      }}
                      className="h-4 w-4 rounded accent-[#245A1F] cursor-pointer"
                    />
                    <span>{item.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Authors */}
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#4b6043] sm:text-sm">
              Authors{" "}
              <span className="font-normal text-[#606F49]">
                (comma-separated)
              </span>
            </label>
            <input
              type="text"
              disabled={!lock.held}
              placeholder="PSY E4 Team"
              value={authorsInput}
              onChange={(e) => {
                setAuthorsInput(e.target.value);
                setDirty(true);
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-[#c7ddb5] bg-white px-3.5 py-2.5 text-sm text-[#0F2E12] focus:border-[#245A1F] focus:outline-none"
            />
          </div>

          {/* Cover image */}
          <div className="sm:col-span-2">
            <span className="block text-xs font-semibold text-[#4b6043] sm:text-sm">
              Cover Image
            </span>
            <input
              ref={coverInputRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleCoverUpload(f);
                e.target.value = "";
              }}
            />
            <div className="mt-1.5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={!lock.held}
                onClick={() => coverInputRef.current?.click()}
                className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#4b6043] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F2E12] transition-colors hover:bg-[#EEF3E9] cursor-pointer"
              >
                <ImageIcon
                  className="h-4 w-4 text-[#245A1F]"
                  strokeWidth={2}
                  aria-hidden="true"
                />
                <span>Choose Image</span>
              </button>
              {coverUrl && (
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await dialog.confirm({
                      title: "Remove Cover Image?",
                      message: "The module will show no cover once you save.",
                      confirmLabel: "Remove Cover",
                      tone: "warning",
                    });
                    if (!ok) return;
                    setCoverPath(null);
                    setDirty(true);
                  }}
                  className="text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                >
                  Remove Cover
                </button>
              )}
            </div>
            <p className="mt-1 text-[11px] text-[#606F49]">
              Optional. Compressed automatically to WebP on upload.
            </p>
          </div>

          {/* Footer / references */}
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#4b6043] sm:text-sm">
              Footer / References
            </label>
            <textarea
              rows={3}
              disabled={!lock.held}
              placeholder="For study and review. Consult your course materials for further reading."
              value={footerText}
              onChange={(e) => {
                setFooterText(e.target.value);
                setDirty(true);
              }}
              className="mt-1.5 w-full rounded-xl border border-[#c7ddb5] bg-white px-3.5 py-2.5 text-sm text-[#0F2E12] focus:border-[#245A1F] focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* WRITE YOUR MODULE + SECTION CARDS (Module Editor.png) */}
      <section
        ref={mobileZoomDialogRef}
        data-pq-mobile-section-workspace=""
        role={mobileZoomMode ? "dialog" : undefined}
        aria-modal={mobileZoomMode || undefined}
        aria-labelledby={mobileZoomMode ? "mobile-section-zoom-heading" : undefined}
        className={
          mobileZoomMode
            ? "fixed inset-0 z-[10001] flex h-[100dvh] min-h-0 flex-col gap-3 overflow-hidden bg-[#0B220E] p-3 text-white"
            : "space-y-4"
        }
        style={mobileZoomMode ? {
          paddingTop: "max(0.75rem, env(safe-area-inset-top))",
          paddingRight: "max(0.75rem, env(safe-area-inset-right))",
          paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))",
          paddingLeft: "max(0.75rem, env(safe-area-inset-left))",
        } : undefined}
      >
        {mobileZoomMode ? (
          <div className="shrink-0 rounded-2xl border border-white/15 bg-[#123317] p-3 shadow-card">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 id="mobile-section-zoom-heading" className="text-sm font-bold text-white">
                  Zoom and reorder sections
                </h2>
                <p className="mt-0.5 text-[11px] leading-relaxed text-[#CFE1B9]">
                  Content is read-only here. Pinch to zoom and drag open space to pan. Tap anywhere on a section to select it, another to swap, or the selected section again to unselect.
                </p>
              </div>
              <button
                ref={mobileZoomExitButtonRef}
                type="button"
                onClick={exitMobileZoomMode}
                aria-label="Exit zoom and reorder mode"
                className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-white/20 bg-[#163B19] px-3 py-2 text-xs font-semibold text-[#DCEBCA] transition-colors hover:bg-[#245A1F] cursor-pointer"
              >
                <Minimize2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                <span>Exit zoom</span>
              </button>
            </div>
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              <div
                role="group"
                aria-label="Section workspace orientation"
                className="inline-flex rounded-xl border border-white/15 bg-[#0F2E12] p-1"
              >
                <button
                  type="button"
                  aria-pressed={mobileZoomOrientation === "portrait"}
                  onClick={() => void chooseMobileZoomOrientation("portrait")}
                  className={`min-h-9 rounded-lg px-3 text-[11px] font-semibold transition-colors cursor-pointer ${
                    mobileZoomOrientation === "portrait"
                      ? "bg-[#DCEBCA] text-[#0F2E12]"
                      : "text-[#DCEBCA] hover:bg-white/10"
                  }`}
                >
                  Portrait
                </button>
                <button
                  type="button"
                  aria-pressed={mobileZoomOrientation === "landscape"}
                  onClick={() => void chooseMobileZoomOrientation("landscape")}
                  className={`min-h-9 rounded-lg px-3 text-[11px] font-semibold transition-colors cursor-pointer ${
                    mobileZoomOrientation === "landscape"
                      ? "bg-[#DCEBCA] text-[#0F2E12]"
                      : "text-[#DCEBCA] hover:bg-white/10"
                  }`}
                >
                  Landscape
                </button>
              </div>
              <output
                aria-label="Current mobile section zoom"
                className="min-w-12 text-right text-xs font-bold tabular-nums text-[#DCEBCA]"
              >
                {mobileZoomPercent}%
              </output>
            </div>
            <p
              role="status"
              aria-live="polite"
              className={`mt-2 flex min-h-8 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] leading-relaxed ${
                sectionToSwapId || draggedSectionId
                  ? "bg-[#DCEBCA] font-bold text-[#0F2E12] shadow-sm"
                  : "text-[#A9C78B]"
              }`}
            >
              {sectionToSwapId ? (
                <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" strokeWidth={2.4} aria-hidden="true" />
              ) : draggedSectionId ? (
                <GripVertical className="h-3.5 w-3.5 shrink-0" strokeWidth={2.4} aria-hidden="true" />
              ) : null}
              <span>
                {sectionToSwapId
                  ? `${selectedSectionLabel ?? "Selected section"} selected. Tap another section to swap positions, or tap this one again to unselect it.`
                  : draggedSectionId
                    ? `Dragging ${draggedSectionLabel}. Release over another section to reorder.`
                    : mobileZoomNotice ??
                      "Tap anywhere on a section to select it, then another section to swap. Tap the selected section again to unselect it."}
              </span>
            </p>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#ddead1] bg-[#0F2E12] px-5 py-4 text-white sm:px-6">
            <div>
              <h2 className="text-lg font-bold text-white sm:text-xl">
                Write Your Module
              </h2>
              <p className="mt-0.5 text-xs text-[#A9C78B]">
                Use bold for terms that should become quiz questions. (
                {totalChars.toLocaleString("en-US")} /{" "}
                {MODULE_CHARACTER_LIMIT.toLocaleString("en-US")} chars)
              </p>
            </div>
            <button
              ref={mobileZoomEntryButtonRef}
              type="button"
              onClick={enterMobileZoomMode}
              className="pq-mobile-zoom-entry inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#A9C78B]/45 bg-[#163B19] px-3.5 py-2 text-xs font-semibold text-[#DCEBCA] transition-colors hover:bg-[#245A1F] cursor-pointer"
            >
              <Maximize2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              <span>Zoom and reorder</span>
            </button>
          </div>
        )}

        <div
          ref={mobileZoomViewportRef}
          onPointerDown={handleMobileZoomPointerDown}
          onPointerMove={handleMobileZoomPointerMove}
          onPointerUp={handleMobileZoomPointerUp}
          onPointerCancel={handleMobileZoomPointerCancel}
          className={mobileZoomMode
            ? "relative min-h-0 flex-1 overflow-hidden rounded-2xl border border-white/15 bg-[#F3F6F0] touch-none overscroll-contain select-none"
            : "min-w-0"}
        >
          <div
            ref={mobileZoomCanvasRef}
            className={`grid min-w-0 items-start gap-4 ${mobileZoomMode ? "w-full origin-top-left p-3 will-change-transform" : ""}`}
            style={{
              gridTemplateColumns: `repeat(${mobileZoomMode ? "auto-fill" : "auto-fit"}, minmax(min(100%, ${mobileZoomMode ? 384 : 768}px), 1fr))`,
            }}
          >
            {sectionDrafts.map((sec, idx) => (
              <div
                key={sec.id}
                ref={(element) => {
                  if (element) sectionRefs.current.set(sec.id, element);
                  else sectionRefs.current.delete(sec.id);
                }}
                onDragOver={(event) => {
                  if (!draggedSectionId || draggedSectionId === sec.id) return;
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  const sourceId =
                    event.dataTransfer.getData("text/plain") || draggedSectionId;
                  if (sourceId) {
                    const insertAfter = shouldInsertSectionAfter(
                      event.currentTarget,
                      event.clientX,
                      event.clientY,
                    );
                    reorderSection(sourceId, sec.id, insertAfter);
                  }
                  setDraggedSectionId(null);
                }}
                data-pq-section-id={sec.id}
                className="min-w-0 scroll-mt-24"
              >
                <SectionBodyEditor
                  sectionIndex={idx}
                  section={sec}
                  moduleId={moduleId}
                  editable={lock.held}
                  mobileZoomMode={mobileZoomMode}
                  savedTerms={terms.map((t) => ({
                    ...t,
                    normalized: t.normalized || normalizeTerm(t.term),
                  }))}
                  isPreviewMode={isPreviewMode}
                  isDragging={draggedSectionId === sec.id}
                  isSelectedForSwap={sectionToSwapId === sec.id}
                  selectedSectionLabel={selectedSectionLabel}
                  onSelectForSwapSurface={(event) =>
                    handleSectionSwapSurfaceTap(sec.id, event)
                  }
                  onDragHandleStart={(event) => {
                    if (!lock.held) {
                      event.preventDefault();
                      return;
                    }
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData("text/plain", sec.id);
                    setDraggedSectionId(sec.id);
                  }}
                  onDragHandleEnd={() => setDraggedSectionId(null)}
                  canMoveUp={idx > 0}
                  canMoveDown={idx < sectionDrafts.length - 1}
                  canDelete={sectionDrafts.length > 1}
                  onChange={(next) => {
                    setDirty(true);
                    setSectionDrafts((prev) =>
                      prev.map((s) => (s.id === sec.id ? next : s)),
                    );
                  }}
                  onMoveUp={() => {
                    if (idx === 0) return;
                    setDirty(true);
                    setSectionDrafts((prev) => {
                      const arr = [...prev];
                      [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
                      return arr;
                    });
                  }}
                  onMoveDown={() => {
                    if (idx >= sectionDrafts.length - 1) return;
                    setDirty(true);
                    setSectionDrafts((prev) => {
                      const arr = [...prev];
                      [arr[idx + 1], arr[idx]] = [arr[idx], arr[idx + 1]];
                      return arr;
                    });
                  }}
                  onDelete={async () => {
                    if (sectionDrafts.length <= 1) return;
                    const ok = await dialog.confirm({
                      title: "Delete Section?",
                      message: `"${sec.heading.trim() || `Section ${idx + 1}`}" and everything in it will be removed from this module when you save. Its key terms, questions and flashcards stop being used.`,
                      confirmLabel: "Delete Section",
                      tone: "danger",
                    });
                    if (!ok) return;
                    setDirty(true);
                    if (sectionToSwapId === sec.id) setSectionToSwapId(null);
                    setSectionDrafts((prev) => prev.filter((s) => s.id !== sec.id));
                  }}
                  onRefreshTerms={() => router.refresh()}
                />
              </div>
            ))}
          </div>

        </div>
      </section>
      {actionTarget
        ? createPortal(
            <section
              aria-label="Module editor actions"
              className="rounded-2xl border border-[#ddead1] bg-white p-3 shadow-card sm:p-4"
            >
              <div className="mb-3 flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#0F2E12]">
                    Module Actions
                  </h2>
                  <p className="mt-0.5 text-[11px] text-[#606F49]">
                    {dirty ? "Unsaved changes" : "All changes saved"}
                  </p>
                </div>
                {dirty && (
                  <span
                    aria-hidden="true"
                    className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-amber-500"
                  />
                )}
              </div>

              <div className="grid gap-2">
                <button
                  type="button"
                  disabled={pending || !lock.held || !dirty}
                  onClick={() => persist()}
                  aria-busy={pending && actionInProgress === "save"}
                  className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#c7ddb5] bg-white px-3 py-2 text-xs font-semibold text-[#0F2E12] transition-colors hover:bg-[#EEF3E9] disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer"
                >
                  {pending && actionInProgress === "save" ? (
                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
                  ) : !dirty ? (
                    <Check className="h-4 w-4 text-[#245A1F]" strokeWidth={2.2} aria-hidden="true" />
                  ) : null}
                  <span>
                    {pending && actionInProgress === "save"
                      ? "Saving…"
                      : dirty
                        ? "Save changes"
                        : "Saved"}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={pending || !lock.held}
                  onClick={() => persist("published")}
                  aria-busy={pending && actionInProgress === "publish"}
                  className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#245A1F] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#3F7A2E] disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer"
                >
                  {pending && actionInProgress === "publish" && (
                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
                  )}
                  <span>
                    {pending && actionInProgress === "publish"
                      ? "Publishing…"
                      : "Publish changes"}
                  </span>
                </button>

                <div className="border-t border-[#EEF3E9] pt-2">
                  <button
                    type="button"
                    disabled={!lock.held}
                    onClick={addSection}
                    className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#F4F7F1] px-3 py-2 text-xs font-semibold text-[#245A1F] transition-colors hover:bg-[#E4EFE0] disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                    <span>Add section</span>
                  </button>
                </div>
              </div>
            </section>,
            actionTarget,
          )
        : null}
    </div>
  );
}

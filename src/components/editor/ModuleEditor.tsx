"use client";

// BASIC WORKING EDITOR — the logic is complete (lock, heartbeat, beacon release,
// localStorage drafts, optimistic concurrency, image upload, key-term preview,
// suggestions). The toolbar, metadata form and Key Terms panel are plain
// placeholders for the frontend team to restyle.
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import { saveModuleContent } from "@/actions/modules";
import { claimEditLock, heartbeat, takeOverLock } from "@/actions/locks";
import { acceptSuggestion, addGlossaryTerm, dismissSuggestion, updateTerm } from "@/actions/terms";
import { moduleExtensions, MODULE_CHARACTER_LIMIT } from "./extensions";
import { compressAndUpload } from "@/lib/images/compress";
import { sanitizeDoc, ContentValidationError, type DocNode } from "@/lib/content/schema";
import { splitSections } from "@/lib/content/split-sections";
import { extractBoldTerms } from "@/lib/content/extract-terms";
import { suggestTerms } from "@/lib/content/suggest-terms";

type Term = {
  id: string;
  section_id: string;
  term: string;
  normalized: string;
  definition: string | null;
  source: string;
  is_enabled: boolean;
  hidden_types: string[];
  accepted_answers: string[];
};

type Props = {
  moduleId: string;
  initialDoc: DocNode;
  initialMeta: Record<string, unknown>;
  initialUpdatedAt: string;
  terms: Term[];
  sections: { id: string; title: string | null; content_text: string }[];
};

const draftKey = (id: string) => `pq:draft:${id}`;

export function ModuleEditor({ moduleId, initialDoc, initialMeta, initialUpdatedAt, terms, sections }: Props) {
  const [updatedAt, setUpdatedAt] = useState(initialUpdatedAt);
  const [metaText, setMetaText] = useState(() => JSON.stringify(initialMeta, null, 2));
  const [status, setStatus] = useState<string>("");
  const [lock, setLock] = useState<{ held: boolean; by?: string | null }>({ held: false });
  const [dirty, setDirty] = useState(false);
  const [restorable, setRestorable] = useState<string | null>(null);
  const [preview, setPreview] = useState<DocNode>(initialDoc);
  const [pending, start] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);

  const editor = useEditor({
    extensions: moduleExtensions({ withEditorUi: true }),
    content: initialDoc,
    immediatelyRender: false,
    editable: false,
    onUpdate: ({ editor }) => {
      setDirty(true);
      setPreview(editor.getJSON() as DocNode);
    },
  });

  // ---- edit lock: claim on open, heartbeat every 30 s while visible, release on unload
  useEffect(() => {
    let cancelled = false;
    void claimEditLock(moduleId).then((res) => {
      if (cancelled) return;
      const saved = localStorage.getItem(draftKey(moduleId)); // offer restore of unsaved work
      if (saved) setRestorable(saved);
      if (!res.ok) return;
      setLock(res.data.held ? { held: true } : { held: false, by: res.data.displayName });
    });
    const beat = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void heartbeat(moduleId).then((res) => {
        if (res.ok && !res.data.held) setLock({ held: false, by: res.data.displayName });
      });
    }, 30_000);
    const release = () => navigator.sendBeacon("/api/lock/release", moduleId);
    window.addEventListener("pagehide", release);
    return () => {
      cancelled = true;
      clearInterval(beat);
      window.removeEventListener("pagehide", release);
      release();
    };
  }, [moduleId]);

  useEffect(() => {
    editor?.setEditable(lock.held);
  }, [editor, lock.held]);

  // ---- unsaved work: mirror to localStorage every 10 s; warn before leaving
  useEffect(() => {
    if (!dirty || !editor) return;
    const t = setInterval(() => {
      localStorage.setItem(draftKey(moduleId), JSON.stringify({ doc: editor.getJSON(), meta: metaText, at: Date.now() }));
    }, 10_000);
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      clearInterval(t);
      window.removeEventListener("beforeunload", warn);
    };
  }, [dirty, editor, moduleId, metaText]);

  const save = useCallback(() => {
    if (!editor) return;
    let meta: unknown;
    try {
      meta = JSON.parse(metaText);
    } catch {
      setStatus("Metadata is not valid JSON.");
      return;
    }
    const doc = editor.getJSON();
    try {
      sanitizeDoc(doc, { profile: "module", moduleId }); // early, friendly errors; the server re-validates
    } catch (err) {
      if (err instanceof ContentValidationError) {
        setStatus(err.message);
        return;
      }
    }
    start(async () => {
      const res = await saveModuleContent({ moduleId, expectedUpdatedAt: updatedAt, meta, doc });
      if (res.ok) {
        setUpdatedAt(res.data.updatedAt);
        setDirty(false);
        localStorage.removeItem(draftKey(moduleId));
        setStatus("Saved.");
      } else {
        setStatus(res.message);
      }
    });
  }, [editor, metaText, moduleId, updatedAt]);

  async function insertImage(file: File) {
    if (!editor) return;
    const alt = window.prompt("Describe this image (alt text, required):")?.trim();
    if (!alt) {
      setStatus("Images need alt text.");
      return;
    }
    try {
      const up = await compressAndUpload(file, "module", moduleId);
      editor
        .chain()
        .focus()
        .insertContent({ type: "image", attrs: { path: up.path, alt, caption: null, width: up.width, height: up.height } })
        .run();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Upload failed.");
    }
  }

  // ---- key terms preview (same extractor as the server)
  const previewSections = useMemo(() => {
    try {
      return splitSections(sanitizeDoc(preview, { profile: "module" }));
    } catch {
      return [];
    }
  }, [preview]);
  const detected = useMemo(() => extractBoldTerms(previewSections), [previewSections]);
  const suggestions = useMemo(
    () => suggestTerms(sections, terms.map((t) => t.normalized).concat(detected.map((d) => d.normalized))),
    [sections, terms, detected],
  );

  const chars = editor?.storage.characterCount?.characters?.() ?? 0;

  return (
    <div>
      {!lock.held && (
        <p role="alert">
          {lock.by ? `Being edited by ${lock.by}.` : "Read-only."}{" "}
          <button type="button" onClick={() => start(async () => {
            const res = await takeOverLock(moduleId);
            if (res.ok) setLock({ held: true });
          })}>Take over</button>
        </p>
      )}
      {restorable && (
        <p>
          Unsaved draft found.{" "}
          <button type="button" onClick={() => {
            const d = JSON.parse(restorable) as { doc: DocNode; meta: string };
            editor?.commands.setContent(d.doc);
            setMetaText(d.meta);
            setRestorable(null);
            setDirty(true);
          }}>Restore</button>{" "}
          <button type="button" onClick={() => { localStorage.removeItem(draftKey(moduleId)); setRestorable(null); }}>Discard</button>
        </p>
      )}

      <details>
        <summary>Metadata (JSON — placeholder for the real form)</summary>
        <textarea value={metaText} onChange={(e) => { setMetaText(e.target.value); setDirty(true); }} rows={14} style={{ width: "100%", fontFamily: "monospace" }} />
      </details>

      <div role="toolbar" aria-label="Formatting" style={{ display: "flex", flexWrap: "wrap", gap: 4, margin: "8px 0" }}>
        <button type="button" onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}>Title (H1 = new section)</button>
        <button type="button" onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}>Subtitle</button>
        <button type="button" onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}>Heading</button>
        <button type="button" onClick={() => editor?.chain().focus().setParagraph().run()}>Body</button>
        <button type="button" onClick={() => editor?.chain().focus().toggleBold().run()}><b>B</b></button>
        <button type="button" onClick={() => editor?.chain().focus().toggleItalic().run()}><i>I</i></button>
        <button type="button" onClick={() => editor?.chain().focus().toggleUnderline().run()}><u>U</u></button>
        <button type="button" onClick={() => editor?.chain().focus().toggleBulletList().run()}>• List</button>
        <button type="button" onClick={() => editor?.chain().focus().toggleOrderedList().run()}>1. List</button>
        <button type="button" onClick={() => editor?.chain().focus().toggleBlockquote().run()}>Quote</button>
        <button type="button" onClick={() => editor?.chain().focus().setHorizontalRule().run()}>Divider</button>
        <button type="button" onClick={() => fileInput.current?.click()}>Picture</button>
        <input ref={fileInput} type="file" accept="image/*" hidden onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void insertImage(f);
          e.target.value = "";
        }} />
      </div>

      <div style={{ border: "1px solid #ccc", minHeight: 300, padding: 8 }}>
        <EditorContent editor={editor} />
      </div>
      <p>
        {chars.toLocaleString()} / {MODULE_CHARACTER_LIMIT.toLocaleString()} characters · {dirty ? "unsaved changes" : "saved"}{" "}
        <button type="button" onClick={save} disabled={pending || !lock.held}>{pending ? "Saving…" : "Save"}</button>{" "}
        <span role="status">{status}</span>
      </p>

      <aside aria-label="Key terms">
        <h2>Key terms</h2>
        <h3>Saved terms</h3>
        <ul>
          {terms.map((t) => (
            <li key={t.id}>
              <label>
                <input type="checkbox" defaultChecked={t.is_enabled} onChange={(e) => void updateTerm({ termId: t.id, is_enabled: e.target.checked })} />{" "}
                {t.term}
              </label>{" "}
              <small>[{t.source}]</small> {t.definition ? `— ${t.definition}` : ""}
            </li>
          ))}
        </ul>
        <h3>Detected bold terms (preview, saved on Save)</h3>
        <ul>{detected.map((d) => <li key={d.normalized}>{d.term}</li>)}</ul>
        <h3>Suggestions</h3>
        <ul>
          {suggestions.slice(0, 30).map((s) => (
            <li key={s.normalized}>
              {s.term}{" "}
              <button type="button" onClick={() => void acceptSuggestion({ moduleId, sectionId: s.section_id, term: s.term, sentence: s.sentence })}>✓</button>{" "}
              <button type="button" onClick={() => void dismissSuggestion({ moduleId, sectionId: s.section_id, term: s.term, sentence: s.sentence })}>✗</button>
            </li>
          ))}
        </ul>
        <h3>Add glossary term</h3>
        <form onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          start(async () => {
            const res = await addGlossaryTerm({ moduleId, sectionId: f.get("sectionId"), term: f.get("term"), definition: f.get("definition") });
            setStatus(res.ok ? "Term added." : res.message);
          });
        }}>
          <select name="sectionId">{sections.map((s) => <option key={s.id} value={s.id}>{s.title ?? "Intro"}</option>)}</select>
          <input name="term" placeholder="Term" />
          <input name="definition" placeholder="Definition" />
          <button type="submit">Add</button>
        </form>
      </aside>
    </div>
  );
}

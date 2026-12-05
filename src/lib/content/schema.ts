// TipTap JSON types and a strict whitelist sanitizer. Content from the editor
// is untrusted input: anything not on the whitelist is rejected, and only
// known attributes are kept, so stored module content can never carry markup,
// event handlers or unexpected URLs.

export type Mark =
  | { type: "bold" }
  | { type: "italic" }
  | { type: "underline" }
  | { type: "link"; attrs: { href: string } };

export type TextNode = { type: "text"; text: string; marks?: Mark[] };

export type ImageAttrs = {
  path: string;
  alt: string;
  caption: string | null;
  width: number | null;
  height: number | null;
};

export type BlockNode =
  | { type: "paragraph"; content?: InlineNode[] }
  | { type: "heading"; attrs: { level: 1 | 2 | 3; sectionId?: string | null }; content?: InlineNode[] }
  | { type: "bulletList"; content: ListItemNode[] }
  | { type: "orderedList"; attrs?: { start?: number }; content: ListItemNode[] }
  | { type: "blockquote"; content: BlockNode[] }
  | { type: "horizontalRule" }
  | { type: "image"; attrs: ImageAttrs };

export type ListItemNode = { type: "listItem"; content: BlockNode[] };
export type InlineNode = TextNode | { type: "hardBreak" };
export type DocNode = { type: "doc"; content: BlockNode[] };

export class ContentValidationError extends Error {}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const IMAGE_PATH_RE = /^[0-9a-f-]{36}\/(cover-)?[0-9a-f-]{36}\.(webp|jpe?g|png)$/;

type Profile = "module" | "footer";

type Options = {
  profile: Profile;
  /** When set, every image path must start with `${moduleId}/`. */
  moduleId?: string;
  maxNodes?: number;
};

const LIMITS = { depth: 12, textLength: 20_000, caption: 300, alt: 300 };

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function fail(msg: string): never {
  throw new ContentValidationError(msg);
}

export function isSafeHref(href: unknown): href is string {
  if (typeof href !== "string" || href.length > 2000) return false;
  try {
    const url = new URL(href);
    return url.protocol === "https:" || url.protocol === "http:" || url.protocol === "mailto:";
  } catch {
    return false;
  }
}

/** Validate + rebuild a TipTap document, keeping only whitelisted nodes/marks/attrs. */
export function sanitizeDoc(input: unknown, opts: Options): DocNode {
  let count = 0;
  const maxNodes = opts.maxNodes ?? 50_000;

  const marksFor = (raw: unknown): Mark[] | undefined => {
    if (raw === undefined || raw === null) return undefined;
    if (!Array.isArray(raw)) fail("Invalid marks");
    const out: Mark[] = [];
    for (const m of raw) {
      if (!isObj(m)) fail("Invalid mark");
      switch (m.type) {
        case "bold":
        case "italic":
        case "underline":
          out.push({ type: m.type });
          break;
        case "link": {
          if (opts.profile !== "footer") fail("Links are only allowed in the footer");
          const href = isObj(m.attrs) ? m.attrs.href : undefined;
          if (!isSafeHref(href)) fail("Links must be http(s) or mailto URLs");
          out.push({ type: "link", attrs: { href } });
          break;
        }
        default:
          fail(`Formatting "${String(m.type)}" is not allowed`);
      }
    }
    return out.length ? out : undefined;
  };

  const inline = (raw: unknown): InlineNode[] | undefined => {
    if (raw === undefined) return undefined;
    if (!Array.isArray(raw)) fail("Invalid content");
    return raw.map((n): InlineNode => {
      if (++count > maxNodes) fail("Document is too large");
      if (!isObj(n)) fail("Invalid node");
      if (n.type === "hardBreak") return { type: "hardBreak" };
      if (n.type !== "text") fail(`Inline node "${String(n.type)}" is not allowed`);
      if (typeof n.text !== "string" || n.text.length === 0) fail("Invalid text node");
      if (n.text.length > LIMITS.textLength) fail("Text block is too long");
      const marks = marksFor(n.marks);
      return marks ? { type: "text", text: n.text, marks } : { type: "text", text: n.text };
    });
  };

  const listItems = (raw: unknown, depth: number): ListItemNode[] => {
    if (!Array.isArray(raw) || raw.length === 0) fail("Lists need at least one item");
    return raw.map((n): ListItemNode => {
      if (++count > maxNodes) fail("Document is too large");
      if (!isObj(n) || n.type !== "listItem") fail("Lists may only contain list items");
      return { type: "listItem", content: blocks(n.content, depth + 1) };
    });
  };

  const block = (n: unknown, depth: number): BlockNode => {
    if (++count > maxNodes) fail("Document is too large");
    if (depth > LIMITS.depth) fail("Document is nested too deeply");
    if (!isObj(n)) fail("Invalid node");
    const attrs = isObj(n.attrs) ? n.attrs : {};
    switch (n.type) {
      case "paragraph": {
        const content = inline(n.content);
        return content ? { type: "paragraph", content } : { type: "paragraph" };
      }
      case "heading": {
        if (opts.profile === "footer") fail("Headings are not allowed in the footer");
        const level = attrs.level;
        if (level !== 1 && level !== 2 && level !== 3) fail("Invalid heading level");
        const sectionId = level === 1 && typeof attrs.sectionId === "string" && UUID_RE.test(attrs.sectionId)
          ? attrs.sectionId.toLowerCase()
          : null;
        const content = inline(n.content);
        return { type: "heading", attrs: { level, sectionId }, ...(content ? { content } : {}) };
      }
      case "bulletList":
        return { type: "bulletList", content: listItems(n.content, depth) };
      case "orderedList": {
        const start = Number.isInteger(attrs.start) && (attrs.start as number) >= 0 && (attrs.start as number) < 10_000
          ? (attrs.start as number)
          : 1;
        return { type: "orderedList", attrs: { start }, content: listItems(n.content, depth) };
      }
      case "blockquote":
        if (opts.profile === "footer") fail("Quotes are not allowed in the footer");
        return { type: "blockquote", content: blocks(n.content, depth + 1) };
      case "horizontalRule":
        if (opts.profile === "footer") fail("Dividers are not allowed in the footer");
        return { type: "horizontalRule" };
      case "image": {
        if (opts.profile === "footer") fail("Images are not allowed in the footer");
        const path = attrs.path;
        if (typeof path !== "string" || !IMAGE_PATH_RE.test(path)) {
          // Say what was wrong (paths are random ids, nothing sensitive) so the cause is diagnosable.
          const shown = typeof path === "string" ? `"${path.slice(0, 120)}"` : "missing";
          fail(`Invalid image path (${shown}). Re-add the picture with "Add picture".`);
        }
        if (opts.moduleId && !path.startsWith(`${opts.moduleId}/`)) fail("Image belongs to another module");
        const alt = typeof attrs.alt === "string" ? attrs.alt.trim() : "";
        if (!alt) fail("Every image needs alt text");
        if (alt.length > LIMITS.alt) fail("Alt text is too long");
        const caption = typeof attrs.caption === "string" && attrs.caption.trim()
          ? attrs.caption.trim().slice(0, LIMITS.caption)
          : null;
        const dim = (v: unknown) => (Number.isInteger(v) && (v as number) > 0 && (v as number) <= 10_000 ? (v as number) : null);
        return { type: "image", attrs: { path, alt, caption, width: dim(attrs.width), height: dim(attrs.height) } };
      }
      default:
        fail(`Block "${String(n.type)}" is not allowed`);
    }
  };

  const blocks = (raw: unknown, depth: number): BlockNode[] => {
    if (raw === undefined) return [];
    if (!Array.isArray(raw)) fail("Invalid content");
    return raw.map((n) => block(n, depth));
  };

  if (!isObj(input) || input.type !== "doc") fail("Content must be a TipTap document");
  return { type: "doc", content: blocks(input.content, 0) };
}

/** Text of inline nodes (hard breaks become spaces). */
export function inlineText(nodes: InlineNode[] | undefined): string {
  if (!nodes) return "";
  return nodes.map((n) => (n.type === "text" ? n.text : " ")).join("");
}

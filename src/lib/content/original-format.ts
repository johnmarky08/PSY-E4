import type { BlockNode, DocNode, InlineNode } from "./schema";

export type UploadedOriginalKind =
  | "docx"
  | "pptx"
  | "markdown"
  | "text"
  | "html"
  | "json"
  | "pdf";

export type UploadedOriginalFormat = {
  fileName: string;
  kind: UploadedOriginalKind;
  /** Self-contained, script-free HTML document projected inside <iframe sandbox="" srcDoc={...} /> */
  srcDoc?: string;
  /** Native data/blob URL for PDF files projected inside <iframe src={...} /> */
  pdfDataUrl?: string;
  /** Raw source text for download if applicable */
  rawText?: string;
};

const ORIGINAL_FORMAT_STORE_KEY = "pq:uploaded-original-formats:v1";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Strip executable scripts, event handlers, and unsafe URLs before embedding
 * HTML inside a sandboxed `<iframe sandbox="" srcDoc={...} />`.
 */
export function sanitizeHtmlForIframe(rawHtml: string): string {
  return rawHtml
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, "")
    .replace(/<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi, "")
    .replace(/<embed\b[^>]*>/gi, "")
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");
}

function wrapInOriginalPaperSheet({
  title,
  fileName,
  formatBadge,
  bodyHtml,
  zoomPercent = 100,
  paperLayout = true,
}: {
  title: string;
  fileName: string;
  formatBadge: string;
  bodyHtml: string;
  zoomPercent?: number;
  paperLayout?: boolean;
}): string {
  const safeTitle = escapeHtml(title);
  const safeFile = escapeHtml(fileName);
  const safeBadge = escapeHtml(formatBadge);
  const fontScale = Math.max(75, Math.min(140, zoomPercent));

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${safeTitle}</title>
<style>
  :root {
    color-scheme: light;
  }
  * {
    box-sizing: border-box;
  }
  html {
    font-size: ${fontScale}%;
    -webkit-font-smoothing: antialiased;
  }
  body {
    margin: 0;
    padding: ${paperLayout ? "24px 16px 40px" : "0"};
    background: ${paperLayout ? "#EDF2E9" : "#FFFFFF"};
    color: #182619;
    font-family: Georgia, "Times New Roman", ui-serif, serif;
    line-height: 1.68;
  }
  .doc-sheet {
    max-width: ${paperLayout ? "816px" : "100%"};
    margin: 0 auto;
    background: #FFFFFF;
    border: ${paperLayout ? "1px solid #D5E2CB" : "none"};
    border-radius: ${paperLayout ? "14px" : "0"};
    box-shadow: ${
      paperLayout
        ? "0 2px 6px rgba(15, 46, 18, 0.04), 0 16px 38px -14px rgba(15, 46, 18, 0.12)"
        : "none"
    };
    padding: clamp(22px, 5vw, 56px);
  }
  .doc-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding-bottom: 14px;
    margin-bottom: 24px;
    border-bottom: 1px solid #E6EFE0;
    font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    font-size: 0.75rem;
    color: #53664C;
  }
  .doc-badge {
    display: inline-flex;
    align-items: center;
    padding: 3px 10px;
    border-radius: 999px;
    background: #EEF4EA;
    border: 1px solid #CFE0C3;
    color: #21521D;
    font-weight: 700;
    letter-spacing: 0.03em;
    text-transform: uppercase;
    font-size: 0.68rem;
  }
  h1, h2, h3, h4 {
    color: #0F2E12;
    font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    letter-spacing: -0.02em;
    line-height: 1.22;
    margin-top: 1.5em;
    margin-bottom: 0.55em;
  }
  h1:first-child, h2:first-child {
    margin-top: 0;
  }
  h1 { font-size: 1.7rem; }
  h2 { font-size: 1.32rem; border-bottom: 1px solid #EEF3E9; padding-bottom: 0.3em; }
  h3 { font-size: 1.1rem; }
  p { margin: 0 0 1em; }
  ul, ol { margin: 0 0 1.1em; padding-left: 1.45em; }
  li { margin-bottom: 0.35em; }
  strong, b { color: #0F2E12; font-weight: 700; }
  blockquote {
    margin: 1.2em 0;
    padding: 0.75em 1.1em;
    border-left: 3px solid #3F7A2E;
    background: #F7FAF5;
    border-radius: 0 8px 8px 0;
    color: #2E4229;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    margin: 1.25em 0;
    font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    font-size: 0.9rem;
  }
  th, td {
    border: 1px solid #CFE0C3;
    padding: 8px 11px;
    text-align: left;
    vertical-align: top;
  }
  th {
    background: #F2F7EE;
    font-weight: 700;
    color: #143316;
  }
  img {
    max-width: 100%;
    height: auto;
    border-radius: 8px;
    margin: 1em 0;
  }
  pre {
    white-space: pre-wrap;
    word-break: break-word;
    background: #F7FAF5;
    border: 1px solid #DCE8D3;
    border-radius: 10px;
    padding: 16px;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 0.86rem;
    line-height: 1.6;
    color: #1A2E1B;
  }
  code {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    background: #F1F6ED;
    padding: 0.12em 0.35em;
    border-radius: 4px;
    font-size: 0.88em;
  }
  pre code {
    background: transparent;
    padding: 0;
  }
</style>
</head>
<body>
  <main class="doc-sheet">
    <header class="doc-meta">
      <span>Original source: <strong>${safeFile}</strong></span>
      <span class="doc-badge">${safeBadge}</span>
    </header>
    ${bodyHtml}
  </main>
</body>
</html>`;
}

function renderMarkdownAsOriginalHtml(raw: string): string {
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  const htmlParts: string[] = [];
  let inList = false;
  let inCode = false;
  let codeLines: string[] = [];

  const formatInline = (txt: string) =>
    escapeHtml(txt)
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\*([^*]+)\*/g, "<em>$1</em>")
      .replace(/`([^`]+)`/g, "<code>$1</code>");

  const closeList = () => {
    if (inList) {
      htmlParts.push("</ul>");
      inList = false;
    }
  };

  for (const rawLine of lines) {
    if (rawLine.trim().startsWith("```")) {
      closeList();
      if (inCode) {
        htmlParts.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
        codeLines = [];
        inCode = false;
      } else {
        inCode = true;
      }
      continue;
    }
    if (inCode) {
      codeLines.push(rawLine);
      continue;
    }

    const line = rawLine.trim();
    if (!line) {
      closeList();
      continue;
    }

    const hMatch = /^(#{1,4})\s+(.+)$/.exec(line);
    if (hMatch) {
      closeList();
      const lvl = hMatch[1].length;
      htmlParts.push(`<h${lvl}>${formatInline(hMatch[2])}</h${lvl}>`);
      continue;
    }

    const liMatch = /^[-*+]\s+(.+)$/.exec(line);
    if (liMatch) {
      if (!inList) {
        htmlParts.push("<ul>");
        inList = true;
      }
      htmlParts.push(`<li>${formatInline(liMatch[1])}</li>`);
      continue;
    }

    if (line.startsWith(">")) {
      closeList();
      htmlParts.push(
        `<blockquote>${formatInline(line.replace(/^>\s?/, ""))}</blockquote>`,
      );
      continue;
    }

    closeList();
    htmlParts.push(`<p>${formatInline(line)}</p>`);
  }

  closeList();
  if (inCode && codeLines.length > 0) {
    htmlParts.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
  }
  return htmlParts.join("\n");
}

export function buildDocxOriginalFormat({
  title,
  fileName,
  originalHtml,
}: {
  title: string;
  fileName: string;
  originalHtml: string;
}): UploadedOriginalFormat {
  const cleanBody = sanitizeHtmlForIframe(originalHtml);
  return {
    fileName,
    kind: "docx",
    srcDoc: wrapInOriginalPaperSheet({
      title,
      fileName,
      formatBadge: "Word .DOCX Original",
      bodyHtml: cleanBody || `<p>${escapeHtml(title)}</p>`,
    }),
  };
}

export function buildMarkdownOrTextOriginalFormat({
  title,
  fileName,
  rawText,
}: {
  title: string;
  fileName: string;
  rawText: string;
}): UploadedOriginalFormat {
  const isMd = /\.md$/i.test(fileName);
  const bodyHtml = isMd
    ? renderMarkdownAsOriginalHtml(rawText)
    : `<pre>${escapeHtml(rawText)}</pre>`;
  return {
    fileName,
    kind: isMd ? "markdown" : "text",
    rawText,
    srcDoc: wrapInOriginalPaperSheet({
      title,
      fileName,
      formatBadge: isMd ? "Markdown .MD Original" : "Plain Text .TXT Original",
      bodyHtml,
    }),
  };
}

export function buildPptxOriginalFormat({
  title,
  fileName,
  slidesHtml,
}: {
  title: string;
  fileName: string;
  slidesHtml: string;
}): UploadedOriginalFormat {
  const cleanBody = sanitizeHtmlForIframe(slidesHtml);
  return {
    fileName,
    kind: "pptx",
    srcDoc: wrapInOriginalPaperSheet({
      title,
      fileName,
      formatBadge: "PowerPoint .PPTX Slides",
      bodyHtml: cleanBody || `<p>${escapeHtml(title)}</p>`,
    }),
  };
}

export function buildHtmlOriginalFormat({
  title,
  fileName,
  rawHtml,
}: {
  title: string;
  fileName: string;
  rawHtml: string;
}): UploadedOriginalFormat {
  const sanitized = sanitizeHtmlForIframe(rawHtml);
  // Extract inner <body> if full HTML document, otherwise wrap directly
  const bodyMatch = /<body[^>]*>([\s\S]*?)<\/body>/i.exec(sanitized);
  const bodyHtml = bodyMatch ? bodyMatch[1] : sanitized;
  return {
    fileName,
    kind: "html",
    rawText: rawHtml,
    srcDoc: wrapInOriginalPaperSheet({
      title,
      fileName,
      formatBadge: "HTML Document Original",
      bodyHtml,
    }),
  };
}

export function buildJsonOriginalFormat({
  title,
  fileName,
  rawText,
}: {
  title: string;
  fileName: string;
  rawText: string;
}): UploadedOriginalFormat {
  let pretty = rawText;
  try {
    pretty = JSON.stringify(JSON.parse(rawText), null, 2);
  } catch {
    // keep raw
  }
  return {
    fileName,
    kind: "json",
    rawText: pretty,
    srcDoc: wrapInOriginalPaperSheet({
      title,
      fileName,
      formatBadge: "JSON Package Original",
      bodyHtml: `<h1>${escapeHtml(title)}</h1><pre><code>${escapeHtml(pretty)}</code></pre>`,
    }),
  };
}

function renderInlineNodesToHtml(nodes?: InlineNode[]): string {
  if (!nodes || nodes.length === 0) return "";
  return nodes
    .map((n) => {
      if (n.type === "hardBreak") return "<br />";
      let out = escapeHtml(n.text);
      if (n.marks) {
        for (const m of n.marks) {
          if (m.type === "bold") out = `<strong>${out}</strong>`;
          if (m.type === "italic") out = `<em>${out}</em>`;
          if (m.type === "underline") out = `<u>${out}</u>`;
        }
      }
      return out;
    })
    .join("");
}

function renderBlocksToHtml(blocks: BlockNode[]): string {
  return blocks
    .map((b) => {
      if (b.type === "heading") {
        const lvl = b.attrs.level;
        return `<h${lvl}>${renderInlineNodesToHtml(b.content)}</h${lvl}>`;
      }
      if (b.type === "paragraph") {
        return `<p>${renderInlineNodesToHtml(b.content)}</p>`;
      }
      if (b.type === "blockquote") {
        return `<blockquote>${renderBlocksToHtml(b.content)}</blockquote>`;
      }
      if (b.type === "bulletList") {
        return `<ul>${b.content
          .map((item) => `<li>${renderBlocksToHtml(item.content)}</li>`)
          .join("")}</ul>`;
      }
      if (b.type === "orderedList") {
        return `<ol>${b.content
          .map((item) => `<li>${renderBlocksToHtml(item.content)}</li>`)
          .join("")}</ol>`;
      }
      if (b.type === "horizontalRule") {
        return "<hr />";
      }
      return "";
    })
    .join("\n");
}

/**
 * Fallback original-sheet renderer for previously uploaded modules whose
 * `PreviewUploadedModule` entry predated `originalFormat`.
 */
export function buildFallbackOriginalFormatFromDoc({
  title,
  fileName,
  doc,
}: {
  title: string;
  fileName: string;
  doc: DocNode;
}): UploadedOriginalFormat {
  const bodyHtml = renderBlocksToHtml(doc.content ?? []);
  return {
    fileName,
    kind: "docx",
    srcDoc: wrapInOriginalPaperSheet({
      title,
      fileName,
      formatBadge: "Uploaded Document",
      bodyHtml: bodyHtml || `<h1>${escapeHtml(title)}</h1>`,
    }),
  };
}

/**
 * Rebuild an existing `srcDoc` with updated zoom/layout controls in the reader panel.
 */
export function applyOriginalProjectionViewOptions(
  srcDoc: string,
  opts: { zoomPercent: number; paperLayout: boolean },
): string {
  const scale = Math.max(75, Math.min(140, opts.zoomPercent));
  let updated = srcDoc.replace(
    /font-size:\s*\d+%;/,
    `font-size: ${scale}%;`,
  );
  if (!opts.paperLayout) {
    updated = updated
      .replace(/max-width:\s*816px;/, "max-width: 100%;")
      .replace(/padding:\s*24px 16px 40px;/, "padding: 0;")
      .replace(/border-radius:\s*14px;/, "border-radius: 0;")
      .replace(/border:\s*1px solid #D5E2CB;/, "border: none;");
  }
  return updated;
}

const memoryOriginalCache = new Map<string, UploadedOriginalFormat>();
const IDB_NAME = "pq-original-formats-idb";
const IDB_STORE = "formats";

function openOriginalIdb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || typeof indexedDB === "undefined") {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeOriginalIdb(key: string, value: UploadedOriginalFormat) {
  const db = await openOriginalIdb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function readOriginalIdb(
  key: string,
): Promise<UploadedOriginalFormat | null> {
  const db = await openOriginalIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => {
        const val = (req.result as UploadedOriginalFormat | undefined) ?? null;
        if (val) memoryOriginalCache.set(key, val);
        resolve(val);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function saveUploadedOriginalFormatRecord(params: {
  id: string;
  slug?: string;
  originalFormat: UploadedOriginalFormat;
}) {
  if (typeof window === "undefined") return;
  memoryOriginalCache.set(params.id, params.originalFormat);
  void writeOriginalIdb(params.id, params.originalFormat);

  if (params.slug) {
    memoryOriginalCache.set(params.slug, params.originalFormat);
    void writeOriginalIdb(params.slug, params.originalFormat);
  }

  // Persist lightweight/medium entries to localStorage too; large >2.5MB payloads live safely in IndexedDB + memory
  const approxLen =
    (params.originalFormat.pdfDataUrl?.length ?? 0) +
    (params.originalFormat.srcDoc?.length ?? 0) +
    (params.originalFormat.rawText?.length ?? 0);

  if (approxLen > 2_500_000) return;

  try {
    const raw = window.localStorage.getItem(ORIGINAL_FORMAT_STORE_KEY);
    const map: Record<string, UploadedOriginalFormat> = raw
      ? (JSON.parse(raw) as Record<string, UploadedOriginalFormat>)
      : {};
    map[params.id] = params.originalFormat;
    if (params.slug) {
      map[params.slug] = params.originalFormat;
    }
    window.localStorage.setItem(ORIGINAL_FORMAT_STORE_KEY, JSON.stringify(map));
  } catch {
    // Large payloads remain safely stored in IndexedDB & memoryOriginalCache
  }
}

export function getUploadedOriginalFormatRecord(
  idOrSlug?: string | null,
): UploadedOriginalFormat | null {
  if (!idOrSlug || typeof window === "undefined") return null;
  const cached = memoryOriginalCache.get(idOrSlug);
  if (cached) return cached;
  try {
    const raw = window.localStorage.getItem(ORIGINAL_FORMAT_STORE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, UploadedOriginalFormat>;
    const found = map[idOrSlug] ?? null;
    if (found) memoryOriginalCache.set(idOrSlug, found);
    return found;
  } catch {
    return null;
  }
}

export async function loadUploadedOriginalFormatRecordAsync(
  idOrSlug?: string | null,
): Promise<UploadedOriginalFormat | null> {
  if (!idOrSlug || typeof window === "undefined") return null;
  const sync = getUploadedOriginalFormatRecord(idOrSlug);
  if (sync?.srcDoc || sync?.pdfDataUrl || sync?.rawText) return sync;
  const fromIndexedDb = await readOriginalIdb(idOrSlug);
  return fromIndexedDb ?? sync;
}

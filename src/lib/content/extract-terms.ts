// Key-term extraction, shared by the editor preview (browser) and saveModuleContent (server).
import { containsTerm, normalizeTerm } from "./normalize";
import type { BlockNode, DocNode, InlineNode } from "./schema";

export type ExtractedTerm = {
  term: string;
  normalized: string;
  section_id: string;
  sentence: string | null;
  definition: string | null;
  source: "bold" | "glossary";
};

export type SectionInput = { id: string; content: DocNode; content_text: string };
export type GlossaryInput = { term: string; definition: string; section_id: string };

const LEADING = /^["'“”‘’`(\[]+/;
const TRAILING = /["'“”‘’`)\].,;:!?]+$/;
const MAX_SENTENCE = 600;

/** Text blocks to scan for bold terms: paragraphs, including inside list items. Skips headings, captions, quotes. */
function textBlocks(nodes: BlockNode[], out: InlineNode[][] = []): InlineNode[][] {
  for (const n of nodes) {
    if (n.type === "paragraph") out.push(n.content ?? []);
    else if (n.type === "bulletList" || n.type === "orderedList") {
      for (const li of n.content) textBlocks(li.content, out);
    }
    // headings, blockquotes and images are skipped on purpose
  }
  return out;
}

/** Plain text of a block plus merged bold spans with their character offsets. */
function boldSpans(inline: InlineNode[]): { text: string; spans: { text: string; offset: number }[] } {
  let text = "";
  const spans: { text: string; offset: number }[] = [];
  let open: { text: string; offset: number } | null = null;
  for (const n of inline) {
    const piece = n.type === "text" ? n.text : " ";
    const isBold = n.type === "text" && (n.marks ?? []).some((m) => m.type === "bold");
    if (isBold) {
      // adjacent bold text nodes merge (handles bold split by italic/underline)
      if (open) open.text += piece;
      else open = { text: piece, offset: text.length };
    } else if (open) {
      spans.push(open);
      open = null;
    }
    text += piece;
  }
  if (open) spans.push(open);
  return { text, spans };
}

function cleanSpan(raw: string): { term: string; shift: number } | null {
  const trimmedStart = raw.length - raw.trimStart().length;
  let term = raw.trim();
  const lead = term.match(LEADING)?.[0].length ?? 0;
  term = term.slice(lead).replace(TRAILING, "").trim();
  if (term.length < 2 || term.length > 120) return null;
  if (term.split(/\s+/).length > 6) return null;
  if (/^\d+$/.test(term)) return null;
  return { term, shift: trimmedStart + lead };
}

const segmenter =
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? new Intl.Segmenter("en", { granularity: "sentence" })
    : null;

/** Split text into sentences (Intl.Segmenter, with a regex fallback). */
export function sentences(text: string): { text: string; index: number }[] {
  if (segmenter) {
    return Array.from(segmenter.segment(text), (s) => ({ text: s.segment, index: s.index }));
  }
  const out: { text: string; index: number }[] = [];
  const re = /[^.!?\n]+[.!?]*\s*/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) out.push({ text: m[0], index: m.index });
  return out;
}

function sentenceAt(text: string, offset: number): string | null {
  for (const s of sentences(text)) {
    if (offset >= s.index && offset < s.index + s.text.length) {
      const t = s.text.trim();
      return t ? t.slice(0, MAX_SENTENCE) : null;
    }
  }
  return null;
}

/** First sentence of `text` that contains `term` (case-insensitive, word boundaries). */
export function findSentence(text: string, term: string): string | null {
  for (const line of text.split("\n")) {
    for (const s of sentences(line)) {
      if (containsTerm(s.text, term)) return s.text.trim().slice(0, MAX_SENTENCE);
    }
  }
  return null;
}

/** Bold terms across the module, in reading order; first occurrence per normalized wins. */
export function extractBoldTerms(sections: SectionInput[]): ExtractedTerm[] {
  const seen = new Set<string>();
  const out: ExtractedTerm[] = [];
  for (const section of sections) {
    for (const block of textBlocks(section.content.content)) {
      const { text, spans } = boldSpans(block);
      for (const span of spans) {
        const cleaned = cleanSpan(span.text);
        if (!cleaned) continue;
        const normalized = normalizeTerm(cleaned.term);
        if (!normalized || normalized.length > 120 || seen.has(normalized)) continue;
        const sentence = sentenceAt(text, span.offset + cleaned.shift);
        if (!sentence) continue; // the DB requires a sentence or a definition
        seen.add(normalized);
        out.push({
          term: cleaned.term,
          normalized,
          section_id: section.id,
          sentence,
          definition: null,
          source: "bold",
        });
      }
    }
  }
  return out;
}

/**
 * Full term list for save_module_content: bold terms plus glossary terms
 * (with a freshly found sentence). A glossary term with the same normalized
 * form as a bold term merges into it and wins as the source.
 */
export function buildTermList(sections: SectionInput[], glossary: GlossaryInput[]): ExtractedTerm[] {
  const bold = extractBoldTerms(sections);
  const byNorm = new Map(bold.map((t) => [t.normalized, t]));
  const sectionText = new Map(sections.map((s) => [s.id, s.content_text]));

  for (const g of glossary) {
    if (!sectionText.has(g.section_id)) continue; // section no longer exists
    const normalized = normalizeTerm(g.term);
    if (!normalized) continue;
    const found = findSentence(sectionText.get(g.section_id) ?? "", g.term);
    const existing = byNorm.get(normalized);
    if (existing) {
      existing.source = "glossary";
      existing.definition = g.definition;
      existing.section_id = g.section_id;
      existing.term = g.term;
      existing.sentence = found ?? existing.sentence;
    } else {
      byNorm.set(normalized, {
        term: g.term,
        normalized,
        section_id: g.section_id,
        sentence: found,
        definition: g.definition,
        source: "glossary",
      });
    }
  }
  return Array.from(byNorm.values());
}

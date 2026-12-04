// Rule-based term suggestions (client-side only; nothing is saved until an admin accepts).
import { sentences } from "./extract-terms";
import { normalizeTerm } from "./normalize";

export type Suggestion = {
  term: string;
  normalized: string;
  section_id: string;
  sentence: string;
};

const DEFINITION_RE =
  /^(?:The |A |An )?([A-Z][\w'-]*(?:\s+[\w'-]+){0,4}?)\s+(?:is|are|refers to|is defined as|means)\b/;
const CALLED_RE = /\b(?:called|known as|termed)\s+(?:the\s+)?([a-z][\w'-]*(?:\s+[\w'-]+){0,3})/;
const COLON_RE = /^([A-Z][\w'\s-]{1,60}):\s+\S/;

const STOP_FIRST = new Set(["this", "it", "these", "there", "that", "he", "she", "they", "we", "those", "its"]);

function accept(raw: string | undefined): string | null {
  if (!raw) return null;
  const term = raw.trim().replace(/[.,;:!?]+$/, "");
  if (term.length < 2 || term.length > 120) return null;
  const first = term.split(/\s+/)[0]?.toLowerCase() ?? "";
  if (STOP_FIRST.has(first)) return null;
  return term;
}

/**
 * @param sections plain text per section (content_text)
 * @param existingNormalized normalized forms of every existing term, enabled or disabled
 */
export function suggestTerms(
  sections: { id: string; content_text: string }[],
  existingNormalized: Iterable<string>,
): Suggestion[] {
  const known = new Set(existingNormalized);
  const out: Suggestion[] = [];

  const add = (term: string | null, section_id: string, sentence: string) => {
    if (!term) return;
    const normalized = normalizeTerm(term);
    if (!normalized || known.has(normalized)) return;
    known.add(normalized);
    out.push({ term, normalized, section_id, sentence: sentence.trim().slice(0, 600) });
  };

  for (const section of sections) {
    for (const paragraph of section.content_text.split("\n")) {
      const colon = paragraph.match(COLON_RE);
      if (colon) add(accept(colon[1]), section.id, paragraph);

      for (const { text } of sentences(paragraph)) {
        const s = text.trim();
        add(accept(s.match(DEFINITION_RE)?.[1]), section.id, s);
        add(accept(s.match(CALLED_RE)?.[1]), section.id, s);
      }
    }
  }
  return out;
}

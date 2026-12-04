/**
 * Term normalization (spec: NFKD, strip diacritics, lowercase, remove
 * punctuation except internal hyphens and apostrophes, collapse whitespace).
 */
export function normalizeTerm(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    // keep letters, numbers, spaces, hyphens and apostrophes
    .replace(/[^\p{L}\p{N}\s'-]+/gu, " ")
    // hyphens/apostrophes only count when internal (between word chars)
    .replace(/(^|[^\p{L}\p{N}])['-]+/gu, "$1")
    .replace(/['-]+(?=[^\p{L}\p{N}]|$)/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Answer normalization for identification grading (spec: NFKD, strip
 * diacritics, lowercase, strip punctuation, collapse spaces, drop a leading
 * the / a / an).
 */
export function normalizeAnswer(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(the|a|an)\s+/, "");
}

/** Escape a string for use inside a RegExp. */
export function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Case-insensitive, word-boundary (Unicode-aware) matcher for a term. */
export function termRegExp(term: string, flags = "iu"): RegExp {
  return new RegExp(`(?<![\\p{L}\\p{N}_])${escapeRegExp(term.trim())}(?![\\p{L}\\p{N}_])`, flags);
}

/** "S contains T": case-insensitive, word-boundary match. */
export function containsTerm(sentence: string | null | undefined, term: string): boolean {
  if (!sentence || !term.trim()) return false;
  return termRegExp(term).test(sentence);
}

/** URL-safe slug. */
export function slugify(input: string, maxLength = 80): string {
  const slug = input
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, maxLength)
    .replace(/-+$/g, "");
  return slug || "item";
}

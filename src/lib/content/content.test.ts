import { describe, expect, it } from "vitest";
import { containsTerm, normalizeAnswer, normalizeTerm, slugify } from "./normalize";
import { ContentValidationError, sanitizeDoc, type DocNode } from "./schema";
import { joinSections, splitSections } from "./split-sections";
import { buildTermList, extractBoldTerms } from "./extract-terms";
import { suggestTerms } from "./suggest-terms";
import {
  applyOriginalProjectionViewOptions,
  buildDocxOriginalFormat,
  buildMarkdownOrTextOriginalFormat,
  sanitizeHtmlForIframe,
} from "./original-format";
import { safeNextPath } from "@/lib/security/redirect";

const MID = "11111111-1111-4111-8111-111111111111";
const S1 = "22222222-2222-4222-8222-222222222222";

const doc: DocNode = {
  type: "doc",
  content: [
    { type: "paragraph", content: [{ type: "text", text: "Intro text." }] },
    { type: "heading", attrs: { level: 1, sectionId: S1 }, content: [{ type: "text", text: "Learning" }] },
    {
      type: "paragraph",
      content: [
        { type: "text", text: "Pavlov showed that " },
        { type: "text", text: "classical", marks: [{ type: "bold" }] },
        { type: "text", text: " conditioning", marks: [{ type: "bold" }, { type: "italic" }] },
        { type: "text", text: " is a type of learning. A process known as habituation follows." },
      ],
    },
    { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Memory" }] },
    { type: "paragraph", content: [{ type: "text", text: "(“Ego”):", marks: [{ type: "bold" }] }, { type: "text", text: " the rational part." }] },
  ],
};

describe("normalize", () => {
  it("normalizes terms", () => {
    expect(normalizeTerm("  Café   Au-Lait! ")).toBe("cafe au-lait");
    expect(normalizeTerm("'quoted'")).toBe("quoted");
    expect(normalizeTerm("rock 'n' roll")).toBe("rock n roll");
  });
  it("normalizes answers and drops leading articles", () => {
    expect(normalizeAnswer("The Ego.")).toBe("ego");
    expect(normalizeAnswer("an  Id")).toBe("id");
  });
  it("matches whole words only", () => {
    expect(containsTerm("The id is primitive.", "id")).toBe(true);
    expect(containsTerm("The idea is primitive.", "id")).toBe(false);
    expect(containsTerm("Try a+b (x).", "a+b")).toBe(true);
  });
  it("slugifies", () => {
    expect(slugify("Intro to Psychology!")).toBe("intro-to-psychology");
    expect(slugify("¿¿??")).toBe("item");
  });
});

describe("sanitizeDoc", () => {
  it("keeps whitelisted content and drops unknown attrs", () => {
    const out = sanitizeDoc(
      { type: "doc", content: [{ type: "paragraph", attrs: { onclick: "x" }, content: [{ type: "text", text: "hi", marks: [{ type: "bold" }] }] }] },
      { profile: "module" },
    );
    expect(out).toEqual({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "hi", marks: [{ type: "bold" }] }] }] });
  });
  it("rejects unknown nodes, links in modules and bad image paths", () => {
    expect(() => sanitizeDoc({ type: "doc", content: [{ type: "codeBlock" }] }, { profile: "module" })).toThrow(ContentValidationError);
    expect(() =>
      sanitizeDoc(
        { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "x", marks: [{ type: "link", attrs: { href: "https://a.b" } }] }] }] },
        { profile: "module" },
      ),
    ).toThrow();
    expect(() =>
      sanitizeDoc({ type: "doc", content: [{ type: "image", attrs: { path: "../etc/passwd", alt: "x" } }] }, { profile: "module", moduleId: MID }),
    ).toThrow();
    expect(() =>
      sanitizeDoc(
        { type: "doc", content: [{ type: "image", attrs: { path: `${MID}/33333333-3333-4333-8333-333333333333.webp`, alt: "" } }] },
        { profile: "module", moduleId: MID },
      ),
    ).toThrow(/alt/);
  });
  it("blocks javascript: links in the footer", () => {
    expect(() =>
      sanitizeDoc(
        { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "x", marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }] }] }] },
        { profile: "footer" },
      ),
    ).toThrow();
  });
});

describe("splitSections", () => {
  it("creates an intro, keeps existing ids and assigns new ones", () => {
    const sections = splitSections(doc, "44444444-4444-4444-8444-444444444444");
    expect(sections).toHaveLength(3);
    expect(sections[0]).toMatchObject({ id: "44444444-4444-4444-8444-444444444444", title: null, position: 0 });
    expect(sections[1]).toMatchObject({ id: S1, title: "Learning" });
    expect(sections[2].id).toMatch(/^[0-9a-f-]{36}$/);
    expect(sections[1].content_text).not.toContain("Learning"); // H1 excluded
    expect(joinSections(sections).content).toHaveLength(doc.content.length);
  });
});

describe("term extraction", () => {
  it("merges split bold spans, cleans punctuation and finds the sentence", () => {
    const terms = extractBoldTerms(splitSections(doc));
    expect(terms.map((t) => t.term)).toEqual(["classical conditioning", "Ego"]);
    expect(terms[0].sentence).toBe("Pavlov showed that classical conditioning is a type of learning.");
  });
  it("glossary wins over bold and keeps the definition", () => {
    const sections = splitSections(doc);
    const list = buildTermList(sections, [{ term: "Classical conditioning", definition: "Learning by association", section_id: S1 }]);
    const t = list.find((x) => x.normalized === "classical conditioning");
    expect(t).toMatchObject({ source: "glossary", definition: "Learning by association" });
  });
  it("suggests terms by pattern and skips known ones", () => {
    const s = suggestTerms([{ id: S1, content_text: "Habituation is a decrease in response. This is ignored. A process known as sensitization." }], ["habituation"]);
    expect(s.map((x) => x.term)).toEqual(["sensitization"]);
  });
});

describe("safeNextPath", () => {
  it("only allows same-site relative paths", () => {
    expect(safeNextPath("/study/x?s=1")).toBe("/study/x?s=1");
    expect(safeNextPath("https://evil.com")).toBe("/");
    expect(safeNextPath("//evil.com")).toBe("/");
    expect(safeNextPath("/\\evil.com")).toBe("/");
    expect(safeNextPath(undefined)).toBe("/");
  });
});

describe("original-format iframe projection", () => {
  it("strips executable scripts and event handlers from HTML before srcDoc projection", () => {
    const dirty =
      '<h1>Memory</h1><script>alert(1)</script><p onclick="evil()">Consolidation</p><a href="javascript:evil()">link</a>';
    const clean = sanitizeHtmlForIframe(dirty);
    expect(clean).not.toContain("<script");
    expect(clean).not.toContain("onclick");
    expect(clean).not.toContain("javascript:");
    expect(clean).toContain("<h1>Memory</h1>");
    expect(clean).toContain("Consolidation");
  });

  it("wraps Word .docx HTML and Markdown into paper-sheet iframe srcDoc", () => {
    const docxFmt = buildDocxOriginalFormat({
      title: "Cognitive Memory",
      fileName: "Cognitive-Memory.docx",
      originalHtml: "<table><tr><th>Stage</th></tr><tr><td>Encoding</td></tr></table>",
    });
    expect(docxFmt.kind).toBe("docx");
    expect(docxFmt.srcDoc).toContain("<table>");
    expect(docxFmt.srcDoc).toContain("Cognitive-Memory.docx");

    const mdFmt = buildMarkdownOrTextOriginalFormat({
      title: "Neuro Notes",
      fileName: "Neuro-Notes.md",
      rawText: "# Synaptic Plasticity\n\n**Long-term potentiation** strengthens synapses.",
    });
    expect(mdFmt.kind).toBe("markdown");
    expect(mdFmt.srcDoc).toContain("<h1>Synaptic Plasticity</h1>");
    expect(mdFmt.srcDoc).toContain("<strong>Long-term potentiation</strong>");

    const zoomed = applyOriginalProjectionViewOptions(mdFmt.srcDoc!, {
      zoomPercent: 115,
      paperLayout: false,
    });
    expect(zoomed).toContain("font-size: 115%;");
    expect(zoomed).toContain("max-width: 100%;");
  });
});

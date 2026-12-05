// Checks the PSY E4 default modules (supabase/seed/modules, built by scripts/build-seed.mjs)
// against the app's own content rules, so seeded modules behave exactly like modules
// saved in the editor: same TipTap whitelist, same plain text, same key terms.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildTermList } from "./extract-terms";
import { normalizeTerm } from "./normalize";
import { docToPlainText } from "./plain-text";
import { IMAGE_PATH_RE, sanitizeDoc, type DocNode } from "./schema";
import { collectImagePaths } from "./image-paths";
import { flashcardSchema, glossaryTermSchema, questionSchema } from "@/lib/validation/schemas";

type Built = {
  mod: { week: number; slug: string; title: string; subtitle: string; examPeriod: string; tags: string[] };
  moduleId: string;
  cover: string | null;
  footer: DocNode | null;
  sections: { id: string; title: string; content: DocNode; content_text: string }[];
  terms: { term: string; normalized: string; section_id: string; sentence: string | null; definition: string | null; source: string }[];
  questions: { id: string; section_id: string | null; type: string; prompt: string; choices: { id: string; text: string }[] | null; correct_choice_id: string | null; answer: string | null; accepted: string[]; is_true: boolean | null; explanation: string | null }[];
  flashcards: { front: string; back: string }[];
};

const root = join(__dirname, "../../..");
const seedPath = join(root, "scripts/build-seed.mjs");
// A runtime path keeps TypeScript from type-checking the plain-JS generator.
const load = async () => {
  const gen = await import(/* @vite-ignore */ seedPath);
  const mods = await gen.loadModules();
  return mods.map((m: unknown) => gen.buildModule(m)) as Built[];
};

describe("PSY E4 default modules", async () => {
  const built = await load();
  const manifest = JSON.parse(readFileSync(join(root, "supabase/seed/images/manifest.json"), "utf8")) as Record<string, unknown>;

  it("has the ten weekly modules for 4th-year students", () => {
    expect(built.map((b) => b.mod.week)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(new Set(built.map((b) => b.mod.slug)).size).toBe(10);
    for (const b of built) {
      expect(b.mod.slug).toMatch(/^[a-z0-9-]{1,100}$/);
      expect(b.mod.title.length).toBeLessThanOrEqual(160);
      expect(b.mod.subtitle.length).toBeLessThanOrEqual(200);
      expect(b.mod.tags.length).toBeGreaterThan(0);
      for (const t of b.mod.tags) expect(t.length).toBeLessThanOrEqual(40);
    }
  });

  for (const b of built) {
    describe(`Week ${b.mod.week}`, () => {
      it("sections pass the editor's whitelist and store the same plain text", () => {
        for (const s of b.sections) {
          const clean = sanitizeDoc(s.content, { profile: "module", moduleId: b.moduleId });
          expect(clean).toEqual(s.content);
          expect(docToPlainText(clean, { skipFirstH1: true })).toBe(s.content_text);
          expect(clean.content[0]).toMatchObject({ type: "heading", attrs: { level: 1, sectionId: s.id } });
          expect(s.title.length).toBeLessThanOrEqual(200);
        }
        if (b.footer) expect(sanitizeDoc(b.footer, { profile: "footer" })).toEqual(b.footer);
      });

      it("pictures exist on disk and are listed in the manifest", () => {
        const paths = new Set<string>();
        for (const s of b.sections) collectImagePaths(s.content, paths);
        if (b.cover) paths.add(b.cover);
        expect(paths.size).toBeGreaterThan(0);
        for (const p of paths) {
          expect(p).toMatch(IMAGE_PATH_RE);
          expect(existsSync(join(root, "supabase/seed/images", p))).toBe(true);
          expect(manifest[p]).toBeDefined();
        }
      });

      it("key terms match what the editor would save", () => {
        const glossary = b.terms
          .filter((t) => t.source === "glossary")
          .map((t) => ({ term: t.term, definition: t.definition as string, section_id: t.section_id }));
        const expected = buildTermList(b.sections, glossary);
        const byNorm = (list: { normalized: string }[]) => [...list].sort((x, y) => x.normalized.localeCompare(y.normalized));
        expect(byNorm(b.terms)).toEqual(byNorm(expected));
        for (const t of b.terms) {
          expect(t.normalized).toBe(normalizeTerm(t.term));
          expect(t.sentence ?? t.definition).toBeTruthy();
          if (t.source === "glossary") {
            glossaryTermSchema.parse({ moduleId: b.moduleId, sectionId: t.section_id, term: t.term, definition: t.definition });
            expect(t.sentence).toBeTruthy();
          }
        }
        expect(b.terms.filter((t) => t.source === "glossary").length).toBeGreaterThanOrEqual(10);
      });

      it("questions and flashcards pass the admin forms' validation", () => {
        expect(b.questions.length).toBeGreaterThanOrEqual(20);
        for (const q of b.questions) {
          const base = { moduleId: b.moduleId, sectionId: q.section_id, prompt: q.prompt, explanation: q.explanation };
          if (q.type === "multiple_choice") questionSchema.parse({ ...base, type: q.type, choices: q.choices, correctChoiceId: q.correct_choice_id });
          else if (q.type === "identification") questionSchema.parse({ ...base, type: q.type, answer: q.answer, acceptedAnswers: q.accepted });
          else questionSchema.parse({ ...base, type: q.type, isTrue: q.is_true });
        }
        expect(b.flashcards.length).toBeGreaterThanOrEqual(8);
        for (const f of b.flashcards) flashcardSchema.parse({ moduleId: b.moduleId, front: f.front, back: f.back });
      });
    });
  }
});

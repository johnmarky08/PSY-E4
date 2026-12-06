// Builds supabase/seed.sql from the PSY E4 default modules in supabase/seed/modules/.
//
//   node scripts/build-seed.mjs            writes supabase/seed.sql
//   node scripts/build-seed.mjs --spec F   also writes the picture list (JSON) to F
//
// Each module file is plain data (see supabase/seed/README.md). Section bodies use a
// small Markdown subset that is turned into the same TipTap JSON the editor saves:
//   ## / ###        headings (level 2 / 3)       - item / 1. item   lists (2-space nesting)
//   > text          quote                        ---                divider
//   **bold**        key term (bold)               *italic*
//   ![alt](key "caption")   picture: key is an entry of the module's `images`
//
// Key terms follow the app's own rules (src/lib/content/extract-terms.ts): every
// bold span becomes a term, and glossary entries add definitions. A vitest
// (src/lib/content/seed-modules.test.ts) checks the output against the app code.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const modDir = join(root, "supabase/seed/modules");
const imgDir = join(root, "supabase/seed/images");

// ---------------------------------------------------------------- fixed ids
const pad = (n, len) => String(n).padStart(len, "0");
export const ids = {
  category: "e4000000-0000-4000-8100-000000000001",
  subject: "e4000000-0000-4000-8100-000000000101",
  tag: (i) => `e4000000-0000-4000-8100-${pad(200 + i, 12)}`,
  module: (w) => `e4000000-0000-4000-8000-${pad(w, 12)}`,
  section: (w, s) => `e40000${pad(w, 2)}-0000-4000-8001-${pad(s, 12)}`,
  image: (w, i) => `e40000${pad(w, 2)}-0000-4000-8002-${pad(i, 12)}`,
  question: (w, i) => `e40000${pad(w, 2)}-0000-4000-8003-${pad(i, 12)}`,
  flashcard: (w, i) => `e40000${pad(w, 2)}-0000-4000-8004-${pad(i, 12)}`,
  term: (w, i) => `e40000${pad(w, 2)}-0000-4000-8005-${pad(i, 12)}`,
  challenge: (i) => `e4000000-0000-4000-8006-${pad(i, 12)}`,
};

// ---------------------------------------------------------------- app rules (mirrors src/lib/content)
export function normalizeTerm(input) {
  return input
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[^\p{L}\p{N}\s'-]+/gu, " ")
    .replace(/(^|[^\p{L}\p{N}])['-]+/gu, "$1")
    .replace(/['-]+(?=[^\p{L}\p{N}]|$)/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}
const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const containsTerm = (sentence, term) =>
  !!sentence && new RegExp(`(?<![\\p{L}\\p{N}_])${escapeRegExp(term.trim())}(?![\\p{L}\\p{N}_])`, "iu").test(sentence);
const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });
const sentences = (text) => Array.from(segmenter.segment(text), (s) => ({ text: s.segment, index: s.index }));
const inlineText = (nodes) => (nodes ?? []).map((n) => (n.type === "text" ? n.text : " ")).join("");

function docToPlainText(doc) {
  const lines = [];
  const walk = (nodes, isRoot) =>
    nodes.forEach((n, i) => {
      if (n.type === "paragraph" || n.type === "heading") {
        if (isRoot && i === 0 && n.type === "heading" && n.attrs.level === 1) return;
        const t = inlineText(n.content).trim();
        if (t) lines.push(t);
      } else if (n.type === "bulletList" || n.type === "orderedList") {
        for (const li of n.content) walk(li.content, false);
      } else if (n.type === "blockquote") walk(n.content, false);
      else if (n.type === "image" && n.attrs.caption) lines.push(n.attrs.caption);
    });
  walk(doc.content, true);
  return lines.join("\n");
}

function textBlocks(nodes, out = []) {
  for (const n of nodes) {
    if (n.type === "paragraph") out.push(n.content ?? []);
    else if (n.type === "bulletList" || n.type === "orderedList") for (const li of n.content) textBlocks(li.content, out);
  }
  return out;
}

function boldSpans(inline) {
  let text = "";
  const spans = [];
  let open = null;
  for (const n of inline) {
    const piece = n.type === "text" ? n.text : " ";
    const isBold = n.type === "text" && (n.marks ?? []).some((m) => m.type === "bold");
    if (isBold) {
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

function cleanSpan(raw) {
  const trimmedStart = raw.length - raw.trimStart().length;
  let term = raw.trim();
  const lead = term.match(/^["'“”‘’`(\[]+/)?.[0].length ?? 0;
  term = term.slice(lead).replace(/["'“”‘’`)\].,;:!?]+$/, "").trim();
  if (term.length < 2 || term.length > 120) return null;
  if (term.split(/\s+/).length > 6) return null;
  if (/^\d+$/.test(term)) return null;
  return { term, shift: trimmedStart + lead };
}

function sentenceAt(text, offset) {
  for (const s of sentences(text)) {
    if (offset >= s.index && offset < s.index + s.text.length) {
      const t = s.text.trim();
      return t ? t.slice(0, 600) : null;
    }
  }
  return null;
}

function findSentence(text, term) {
  for (const line of text.split("\n")) for (const s of sentences(line)) if (containsTerm(s.text, term)) return s.text.trim().slice(0, 600);
  return null;
}

export function buildTerms(sections, glossary) {
  const seen = new Set();
  const out = [];
  for (const section of sections) {
    for (const block of textBlocks(section.content.content)) {
      const { text, spans } = boldSpans(block);
      for (const span of spans) {
        const c = cleanSpan(span.text);
        if (!c) continue;
        const normalized = normalizeTerm(c.term);
        if (!normalized || normalized.length > 120 || seen.has(normalized)) continue;
        const sentence = sentenceAt(text, span.offset + c.shift);
        if (!sentence) continue;
        seen.add(normalized);
        out.push({ term: c.term, normalized, section_id: section.id, sentence, definition: null, source: "bold" });
      }
    }
  }
  const byNorm = new Map(out.map((t) => [t.normalized, t]));
  const text = new Map(sections.map((s) => [s.id, s.content_text]));
  for (const g of glossary) {
    const normalized = normalizeTerm(g.term);
    const found = findSentence(text.get(g.section_id) ?? "", g.term);
    const existing = byNorm.get(normalized);
    if (existing) Object.assign(existing, { source: "glossary", definition: g.definition, section_id: g.section_id, term: g.term, sentence: found ?? existing.sentence });
    else byNorm.set(normalized, { term: g.term, normalized, section_id: g.section_id, sentence: found, definition: g.definition, source: "glossary" });
  }
  return Array.from(byNorm.values());
}

// ---------------------------------------------------------------- markdown subset -> TipTap
function parseInline(src) {
  const out = [];
  const re = /\*\*(.+?)\*\*|\*(.+?)\*/g;
  let last = 0;
  let m;
  while ((m = re.exec(src))) {
    if (m.index > last) out.push({ type: "text", text: src.slice(last, m.index) });
    if (m[1] !== undefined) out.push({ type: "text", marks: [{ type: "bold" }], text: m[1] });
    else out.push({ type: "text", marks: [{ type: "italic" }], text: m[2] });
    last = re.lastIndex;
  }
  if (last < src.length) out.push({ type: "text", text: src.slice(last) });
  if (out.some((n) => n.text.includes("*"))) throw new Error(`Unbalanced * in: ${src}`);
  return out.filter((n) => n.text.length > 0);
}

const para = (s) => ({ type: "paragraph", content: parseInline(s) });

function parseBody(body, ctx) {
  const lines = body.replace(/\r/g, "").split("\n");
  let i = 0;

  const listAt = (indent) => {
    const ordered = /^\d+\.\s/.test(lines[i].slice(indent));
    const items = [];
    while (i < lines.length) {
      const line = lines[i];
      const lead = line.length - line.trimStart().length;
      const rest = line.slice(indent);
      const m = ordered ? rest.match(/^\d+\.\s+(.*)$/) : rest.match(/^-\s+(.*)$/);
      if (lead !== indent || !m) break;
      i++;
      const content = [para(m[1])];
      if (i < lines.length) {
        const nlead = lines[i].length - lines[i].trimStart().length;
        if (nlead > indent && /^(-|\d+\.)\s/.test(lines[i].trimStart())) content.push(listAt(nlead));
      }
      items.push({ type: "listItem", content });
    }
    return ordered ? { type: "orderedList", attrs: { start: 1 }, content: items } : { type: "bulletList", content: items };
  };

  const nodes = [];
  while (i < lines.length) {
    const raw = lines[i];
    const line = raw.trim();
    if (!line) { i++; continue; }
    if (line === "---") { nodes.push({ type: "horizontalRule" }); i++; continue; }
    const h = line.match(/^(#{2,3})\s+(.*)$/);
    if (h) { nodes.push({ type: "heading", attrs: { level: h[1].length, sectionId: null }, content: parseInline(h[2]) }); i++; continue; }
    const img = line.match(/^!\[(.+?)\]\(([\w-]+)(?:\s+"(.*)")?\)$/);
    if (img) { nodes.push(ctx.image(img[2], img[1], img[3] ?? null)); i++; continue; }
    if (line.startsWith(">")) {
      const quote = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) { quote.push(lines[i].trim().replace(/^>\s?/, "")); i++; }
      nodes.push({ type: "blockquote", content: quote.filter(Boolean).map(para) });
      continue;
    }
    if (/^(-|\d+\.)\s/.test(line)) { nodes.push(listAt(raw.length - raw.trimStart().length)); continue; }
    const p = [line];
    i++;
    while (i < lines.length && lines[i].trim() && !/^(#{2,3}\s|-\s|\d+\.\s|>|!\[|---$)/.test(lines[i].trim())) { p.push(lines[i].trim()); i++; }
    nodes.push(para(p.join(" ")));
  }
  return nodes;
}

// ---------------------------------------------------------------- build
export async function loadModules() {
  const files = readdirSync(modDir).filter((f) => f.endsWith(".mjs")).sort();
  const mods = [];
  for (const f of files) mods.push((await import(pathToFileURL(join(modDir, f)).href)).default);
  return mods.sort((a, b) => a.week - b.week);
}

function imageManifest() {
  const p = join(imgDir, "manifest.json");
  return existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : {};
}

export function buildModule(mod, manifest = imageManifest()) {
  const w = mod.week;
  const moduleId = ids.module(w);
  const imageKeys = Object.keys(mod.images ?? {});
  const imagePath = (key) => {
    const idx = imageKeys.indexOf(key);
    if (idx === -1) throw new Error(`Week ${w}: unknown image "${key}"`);
    return key === "cover" ? `${moduleId}/cover-${ids.image(w, 0)}.webp` : `${moduleId}/${ids.image(w, idx + 1)}.webp`;
  };
  const used = new Set();
  const ctx = {
    image(key, alt, caption) {
      if (key === "cover") throw new Error("The cover cannot be placed in the text");
      used.add(key);
      const path = imagePath(key);
      const dim = manifest[path] ?? {};
      return { type: "image", attrs: { path, alt, caption, width: dim.width ?? null, height: dim.height ?? null } };
    },
  };

  const sections = mod.sections.map((s, idx) => {
    const id = ids.section(w, idx + 1);
    const content = {
      type: "doc",
      content: [{ type: "heading", attrs: { level: 1, sectionId: id }, content: parseInline(s.title) }, ...parseBody(s.body, ctx)],
    };
    return { id, position: idx, title: s.title, content, content_text: docToPlainText(content) };
  });
  for (const k of imageKeys) if (k !== "cover" && !used.has(k)) throw new Error(`Week ${w}: image "${k}" is never used`);

  const sectionId = (n) => {
    if (!Number.isInteger(n) || n < 1 || n > sections.length) throw new Error(`Week ${w}: bad section number ${n}`);
    return sections[n - 1].id;
  };
  const glossary = (mod.glossary ?? []).map((g) => ({ term: g.term, definition: g.definition, section_id: sectionId(g.section) }));
  const terms = buildTerms(sections, glossary);
  for (const t of terms) {
    if (!t.sentence && !t.definition) throw new Error(`Week ${w}: term "${t.term}" has no sentence or definition`);
    if (t.source === "glossary" && !t.sentence) throw new Error(`Week ${w}: glossary term "${t.term}" does not appear in its section`);
  }

  const questions = (mod.questions ?? []).map((q, idx) => {
    const base = { id: ids.question(w, idx + 1), section_id: q.section ? sectionId(q.section) : null, type: q.type, prompt: q.prompt, explanation: q.explanation ?? null, position: idx };
    if (q.type === "multiple_choice") {
      const letters = "abcdef";
      if (q.choices.length < 2 || q.choices.length > 6) throw new Error(`Week ${w}: Q${idx + 1} needs 2-6 choices`);
      const choices = q.choices.map((text, i) => ({ id: letters[i], text }));
      const correct = letters[q.correct];
      if (!correct || q.correct >= q.choices.length) throw new Error(`Week ${w}: Q${idx + 1} bad correct index`);
      return { ...base, choices, correct_choice_id: correct, answer: null, accepted: [], is_true: null };
    }
    if (q.type === "identification") return { ...base, choices: null, correct_choice_id: null, answer: q.answer, accepted: q.accepted ?? [], is_true: null };
    if (q.type === "true_false") return { ...base, choices: null, correct_choice_id: null, answer: null, accepted: [], is_true: q.answer };
    throw new Error(`Week ${w}: Q${idx + 1} unknown type ${q.type}`);
  });

  const flashcards = (mod.flashcards ?? []).map((f, idx) => ({ id: ids.flashcard(w, idx + 1), front: f.front, back: f.back, position: idx }));
  const footer = mod.footer ? { type: "doc", content: mod.footer.split("\n").filter(Boolean).map(para) } : null;
  const cover = imageKeys.includes("cover") ? imagePath("cover") : null;
  return { mod, moduleId, sections, terms, questions, flashcards, footer, cover, imagePath, imageKeys };
}

// ---------------------------------------------------------------- SQL
const q = (v) => (v === null || v === undefined ? "null" : `'${String(v).replace(/'/g, "''")}'`);
const qj = (v) => (v === null ? "null" : `${q(JSON.stringify(v))}::jsonb`);
const qa = (arr, type) => (arr.length ? `array[${arr.map(q).join(", ")}]::${type}[]` : `'{}'::${type}[]`);

export async function buildSql() {
  const mods = await loadModules();
  const built = mods.map((m) => buildModule(m));
  const tagNames = [...new Set(mods.flatMap((m) => m.tags))];
  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const out = [];
  out.push(`-- seed.sql -- the PSY E4 default modules (Recruitment and Selection, Weeks 1-10).
-- GENERATED by scripts/build-seed.mjs from supabase/seed/modules/: edit those files, then run
-- \`node scripts/build-seed.mjs\` and \`npm run db:bundle\`. Do not edit this file by hand.
-- Safe to re-run: rows that already exist are left alone (admin edits are kept).
-- Pictures live in Storage: upload them once with \`node scripts/upload-seed-images.mjs\`.
--
-- The default admin account is created by supabase/.bundle/setup.sql from DEFAULT_ADMIN_* in .env.
`);
  out.push(`insert into public.categories (id, name, slug, position) values
  (${q(ids.category)}, 'Industrial/Organizational Psychology', 'industrial-organizational-psychology', 1)
on conflict do nothing;

insert into public.subjects (id, category_id, name, slug, position) values
  (${q(ids.subject)}, ${q(ids.category)}, 'Recruitment and Selection', 'recruitment-and-selection', 1)
on conflict do nothing;

insert into public.tags (id, name, slug) values
${tagNames.map((t, i) => `  (${q(ids.tag(i + 1))}, ${q(t)}, ${q(slug(t))})`).join(",\n")}
on conflict do nothing;
`);

  for (const b of built) {
    const m = b.mod;
    const W = `Week ${m.week}`;
    out.push(`-- ===================================================== ${W}: ${m.title}`);
    out.push(`insert into public.modules (id, slug, title, subtitle, subject_id, difficulty, year_levels, exam_periods, cover_path, footer, status, question_mix)
values (${q(b.moduleId)}, ${q(m.slug)}, ${q(m.title)}, ${q(m.subtitle)}, ${q(ids.subject)}, ${q(m.difficulty)}, '{4}', ${qa([m.examPeriod], "public.exam_period")},
        ${q(b.cover)}, ${qj(b.footer)}, 'published', 'auto_and_manual')
on conflict do nothing;`);
    out.push(`insert into public.module_authors (id, module_id, name, position) values
${m.authors.map((a, i) => `  (${q(`e40000${pad(m.week, 2)}-0000-4000-8007-${pad(i + 1, 12)}`)}, ${q(b.moduleId)}, ${q(a)}, ${i})`).join(",\n")}
on conflict do nothing;`);
    out.push(`insert into public.module_tags (module_id, tag_id) values
${m.tags.map((t) => `  (${q(b.moduleId)}, ${q(ids.tag(tagNames.indexOf(t) + 1))})`).join(",\n")}
on conflict do nothing;`);
    out.push(`insert into public.sections (id, module_id, position, title, content, content_text) values
${b.sections.map((s) => `  (${q(s.id)}, ${q(b.moduleId)}, ${s.position}, ${q(s.title)},\n   ${qj(s.content)},\n   ${q(s.content_text)})`).join(",\n")}
on conflict do nothing;`);
    if (b.terms.length)
      out.push(`insert into public.key_terms (id, module_id, section_id, term, normalized, sentence, definition, source) values
${b.terms.map((t, i) => `  (${q(ids.term(m.week, i + 1))}, ${q(b.moduleId)}, ${q(t.section_id)}, ${q(t.term)}, ${q(t.normalized)}, ${q(t.sentence)}, ${q(t.definition)}, ${q(t.source)})`).join(",\n")}
on conflict do nothing;`);
    if (b.questions.length)
      out.push(`insert into public.manual_questions (id, module_id, section_id, type, prompt, choices, correct_choice_id, answer, accepted_answers, is_true, explanation, position) values
${b.questions.map((x) => `  (${q(x.id)}, ${q(b.moduleId)}, ${q(x.section_id)}, ${q(x.type)}, ${q(x.prompt)}, ${qj(x.choices)}, ${q(x.correct_choice_id)}, ${q(x.answer)}, ${qa(x.accepted, "text")}, ${x.is_true === null ? "null" : x.is_true}, ${q(x.explanation)}, ${x.position})`).join(",\n")}
on conflict do nothing;`);
    if (b.flashcards.length)
      out.push(`insert into public.manual_flashcards (id, module_id, front, back, position) values
${b.flashcards.map((f) => `  (${q(f.id)}, ${q(b.moduleId)}, ${q(f.front)}, ${q(f.back)}, ${f.position})`).join(",\n")}
on conflict do nothing;`);
    out.push("");
  }

  // Every module above was published in this one transaction, so the published_at trigger gave
  // them all the same now() and "Newest" would list them in no set order. Space them a minute
  // apart by week so Newest runs Week 10 first and Week 1 last. Only rows whose published_at
  // still equals created_at (the untouched seed value) change: a re-run, or a module an admin
  // has republished since, keeps its date.
  out.push(`-- ===================================================== publish order (Newest: Week ${mods.at(-1).week} first, Week ${mods[0].week} last)
update public.modules m
set published_at = m.created_at + make_interval(mins => v.week)
from (values
${mods.map((m) => `  (${q(ids.module(m.week))}::uuid, ${m.week})`).join(",\n")}
) as v(id, week)
where m.id = v.id and m.status = 'published' and m.published_at = m.created_at;
`);

  // One timed challenge over every module (same id as migration 0015).
  // Students pick all modules, one module, or their own mix when starting it.
  out.push("-- ===================================================== timed challenge (all modules)");
  out.push(`insert into public.challenges (id, title, description, question_types, question_count, time_limit_seconds) values
  (${q(ids.challenge(4))}, 'Timed Challenge', 'Race the clock on all modules, a single module, or your own mix.', '{multiple_choice,identification,true_false}', 20, 900)
on conflict do nothing;`);
  out.push(`insert into public.challenge_modules (challenge_id, module_id) values
${mods.map((m) => `  (${q(ids.challenge(4))}, ${q(ids.module(m.week))})`).join(",\n")}
on conflict do nothing;
`);
  return { sql: out.join("\n"), built };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { sql, built } = await buildSql();
  writeFileSync(join(root, "supabase/seed.sql"), sql);
  const specAt = process.argv.indexOf("--spec");
  if (specAt !== -1) {
    const spec = built.flatMap((b) => b.imageKeys.map((k) => ({ path: b.imagePath(k), pdf: b.mod.pdf, ...b.mod.images[k] })));
    writeFileSync(process.argv[specAt + 1], JSON.stringify(spec, null, 2));
  }
  for (const b of built)
    console.log(`Week ${b.mod.week}: ${b.sections.length} sections, ${b.terms.length} terms, ${b.questions.length} questions, ${b.flashcards.length} flashcards, ${b.imageKeys.length} pictures`);
  console.log("Wrote supabase/seed.sql");
}

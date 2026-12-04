import { docToPlainText } from "./plain-text";
import { inlineText, type BlockNode, type DocNode } from "./schema";

export type SplitSection = {
  id: string;
  position: number;
  title: string | null;
  content: DocNode;
  content_text: string;
};

const newId = () => globalThis.crypto.randomUUID();

/**
 * Split a whole-module document into sections (spec: content before the first
 * H1 becomes an untitled intro section; each H1 plus the nodes after it is one
 * section whose id is the H1's sectionId). Missing or duplicated sectionIds
 * get fresh UUIDs, and the H1 attr is updated to match.
 *
 * @param introId id to reuse for the intro section (keeps it stable across saves)
 */
export function splitSections(doc: DocNode, introId?: string | null): SplitSection[] {
  const groups: { id: string; title: string | null; nodes: BlockNode[] }[] = [];
  const seen = new Set<string>();
  let current: { id: string; title: string | null; nodes: BlockNode[] } | null = null;

  for (const node of doc.content) {
    if (node.type === "heading" && node.attrs.level === 1) {
      let id = node.attrs.sectionId ?? null;
      if (!id || seen.has(id) || id === introId) id = newId();
      seen.add(id);
      const heading: BlockNode = { ...node, attrs: { level: 1, sectionId: id } };
      current = { id, title: inlineText(node.content).trim().slice(0, 200) || null, nodes: [heading] };
      groups.push(current);
    } else {
      if (!current) {
        current = { id: introId ?? newId(), title: null, nodes: [] };
        seen.add(current.id);
        groups.push(current);
      }
      current.nodes.push(node);
    }
  }

  return groups
    // drop an intro that is only empty paragraphs
    .filter((g) => g.title !== null || g.nodes.some((n) => n.type !== "paragraph" || (n.content?.length ?? 0) > 0))
    .map((g, position) => {
      const content: DocNode = { type: "doc", content: g.nodes };
      return {
        id: g.id,
        position,
        title: g.title,
        content,
        content_text: docToPlainText(content, { skipFirstH1: true }),
      };
    });
}

/** Rebuild the editor document from stored sections (ordered by position). */
export function joinSections(sections: { content: unknown }[]): DocNode {
  const content: BlockNode[] = [];
  for (const s of sections) {
    const doc = s.content as DocNode | null;
    if (doc && Array.isArray(doc.content)) content.push(...doc.content);
  }
  return { type: "doc", content };
}

/** The intro section is the one whose content does not start with an H1. */
export function findIntroSectionId(sections: { id: string; content: unknown }[]): string | null {
  for (const s of sections) {
    const first = (s.content as DocNode | null)?.content?.[0];
    if (!first || first.type !== "heading" || first.attrs?.level !== 1) return s.id;
  }
  return null;
}

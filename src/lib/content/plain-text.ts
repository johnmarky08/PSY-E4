import { inlineText, type BlockNode, type DocNode } from "./schema";

/**
 * Plain text of a section for search and sentence extraction: the text of each
 * text block joined with "\n". The section's own H1 is excluded (it is stored
 * as the title). Image captions are included so they are searchable.
 */
export function docToPlainText(doc: DocNode, opts: { skipFirstH1?: boolean } = {}): string {
  const lines: string[] = [];
  const walk = (nodes: BlockNode[], isRoot: boolean) => {
    nodes.forEach((n, i) => {
      switch (n.type) {
        case "paragraph":
        case "heading": {
          if (isRoot && i === 0 && opts.skipFirstH1 && n.type === "heading" && n.attrs.level === 1) return;
          const t = inlineText(n.content).trim();
          if (t) lines.push(t);
          break;
        }
        case "bulletList":
        case "orderedList":
          for (const li of n.content) walk(li.content, false);
          break;
        case "blockquote":
          walk(n.content, false);
          break;
        case "image":
          if (n.attrs.caption) lines.push(n.attrs.caption);
          break;
        default:
          break;
      }
    });
  };
  walk(doc.content, true);
  return lines.join("\n");
}

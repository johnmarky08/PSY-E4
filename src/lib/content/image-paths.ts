import { IMAGE_PATH_RE, type BlockNode, type DocNode } from "./schema";

/** All Storage paths of images inside a TipTap document. */
export function collectImagePaths(doc: DocNode | null | undefined, into = new Set<string>()): Set<string> {
  const walk = (nodes: BlockNode[] | undefined) => {
    for (const n of nodes ?? []) {
      if (n.type === "image") into.add(n.attrs.path);
      else if (n.type === "bulletList" || n.type === "orderedList") n.content.forEach((li) => walk(li.content));
      else if (n.type === "blockquote") walk(n.content);
    }
  };
  walk(doc?.content);
  return into;
}

/** True if `path` is a valid module-images path that belongs to `moduleId`. */
export function isModuleImagePath(path: unknown, moduleId: string): path is string {
  return typeof path === "string" && IMAGE_PATH_RE.test(path) && path.startsWith(`${moduleId}/`);
}

/** Avatar paths look like `{userId}/{uuid}.webp`. */
export function isAvatarPath(path: unknown, userId: string): path is string {
  return (
    typeof path === "string" &&
    /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(webp|jpe?g|png)$/.test(path) &&
    path.startsWith(`${userId}/`)
  );
}

/** Paths present in `before` but not in `after`. */
export function removedPaths(before: Iterable<string>, after: Set<string>): string[] {
  const out: string[] = [];
  for (const p of before) if (!after.has(p)) out.push(p);
  return out;
}

/** Rewrite every image path prefix (used when duplicating a module). */
export function rewriteImagePrefix(doc: DocNode, fromPrefix: string, toPrefix: string): DocNode {
  const mapNodes = (nodes: BlockNode[]): BlockNode[] =>
    nodes.map((n) => {
      if (n.type === "image" && n.attrs.path.startsWith(fromPrefix)) {
        return { ...n, attrs: { ...n.attrs, path: toPrefix + n.attrs.path.slice(fromPrefix.length) } };
      }
      if (n.type === "bulletList" || n.type === "orderedList") {
        return { ...n, content: n.content.map((li) => ({ ...li, content: mapNodes(li.content) })) };
      }
      if (n.type === "blockquote") return { ...n, content: mapNodes(n.content) };
      return n;
    });
  return { type: "doc", content: mapNodes(doc.content) };
}

/**
 * Drop image nodes whose path is missing/invalid or belongs to another module
 * (e.g. pictures pasted from other pages that were never uploaded), so a save
 * is not blocked by "Invalid image path". Returns the cleaned doc and a count.
 */
export function stripInvalidImages(doc: DocNode, moduleId: string): { doc: DocNode; removed: number } {
  let removed = 0;
  const mapNodes = (nodes: BlockNode[] | undefined): BlockNode[] => {
    const out: BlockNode[] = [];
    for (const n of nodes ?? []) {
      if (n?.type === "image") {
        if (isModuleImagePath((n.attrs as { path?: unknown } | undefined)?.path, moduleId)) out.push(n);
        else removed++;
      } else if (n?.type === "bulletList" || n?.type === "orderedList") {
        out.push({
          ...n,
          content: (n.content ?? []).map((li) => {
            const inner = mapNodes(li.content);
            return { ...li, content: inner.length > 0 ? inner : [{ type: "paragraph" as const }] };
          }),
        });
      } else if (n?.type === "blockquote") {
        const inner = mapNodes(n.content);
        if (inner.length > 0) out.push({ ...n, content: inner }); // a quote must not be empty
      } else {
        out.push(n);
      }
    }
    return out;
  };
  return { doc: { ...doc, content: mapNodes(doc.content) }, removed };
}

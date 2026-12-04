import type { ReactNode } from "react";
import { normalizeTerm } from "@/lib/content/normalize";
import { isSafeHref, type BlockNode, type DocNode, type InlineNode, type Mark } from "@/lib/content/schema";
import { moduleImageUrl } from "@/lib/images/url";

/**
 * Renders stored TipTap JSON as React elements for whitelisted node types
 * only. Never uses dangerouslySetInnerHTML, so module content cannot inject
 * markup or scripts. Unknown nodes are skipped.
 *
 * Unstyled on purpose: the frontend team owns the look.
 */
export function RichText({ doc, termSet }: { doc: unknown; termSet?: Set<string> }) {
  const d = doc as DocNode | null;
  if (!d || d.type !== "doc" || !Array.isArray(d.content)) return null;
  return <>{renderBlocks(d.content, termSet)}</>;
}

function renderBlocks(nodes: BlockNode[], terms?: Set<string>): ReactNode[] {
  return nodes.map((n, i) => renderBlock(n, i, terms));
}

function renderBlock(n: BlockNode, key: number, terms?: Set<string>): ReactNode {
  switch (n?.type) {
    case "paragraph":
      return <p key={key}>{renderInline(n.content, terms)}</p>;
    case "heading": {
      const content = renderInline(n.content);
      // H1 = section title (rendered as h2; the page title is the h1)
      if (n.attrs?.level === 1) {
        return (
          <h2 key={key} id={n.attrs.sectionId ? `section-${n.attrs.sectionId}` : undefined} data-section-id={n.attrs.sectionId ?? undefined}>
            {content}
          </h2>
        );
      }
      if (n.attrs?.level === 2) return <h3 key={key}>{content}</h3>;
      return <h4 key={key}>{content}</h4>;
    }
    case "bulletList":
      return (
        <ul key={key}>
          {(n.content ?? []).map((li, j) => (
            <li key={j}>{renderBlocks(li.content ?? [], terms)}</li>
          ))}
        </ul>
      );
    case "orderedList":
      return (
        <ol key={key} start={Number.isInteger(n.attrs?.start) ? n.attrs?.start : undefined}>
          {(n.content ?? []).map((li, j) => (
            <li key={j}>{renderBlocks(li.content ?? [], terms)}</li>
          ))}
        </ol>
      );
    case "blockquote":
      return <blockquote key={key}>{renderBlocks(n.content ?? [], terms)}</blockquote>;
    case "horizontalRule":
      return <hr key={key} />;
    case "image": {
      const src = moduleImageUrl(n.attrs?.path);
      if (!src) return null;
      return (
        <figure key={key}>
          {/* eslint-disable-next-line @next/next/no-img-element -- Supabase CDN, no Next image optimizer */}
          <img
            src={src}
            alt={n.attrs.alt ?? ""}
            width={n.attrs.width ?? undefined}
            height={n.attrs.height ?? undefined}
            loading="lazy"
            decoding="async"
          />
          {n.attrs.caption ? <figcaption>{n.attrs.caption}</figcaption> : null}
        </figure>
      );
    }
    default:
      return null;
  }
}

function renderInline(nodes: InlineNode[] | undefined, terms?: Set<string>): ReactNode[] {
  return (nodes ?? []).map((n, i) => {
    if (n.type === "hardBreak") return <br key={i} />;
    if (n.type !== "text" || typeof n.text !== "string") return null;
    return applyMarks(n.text, n.marks ?? [], i, terms);
  });
}

function applyMarks(text: string, marks: Mark[], key: number, terms?: Set<string>): ReactNode {
  let node: ReactNode = text;
  for (const m of marks) {
    switch (m.type) {
      case "bold":
        node = terms && terms.has(normalizeTerm(text)) ? <mark data-term="">{node}</mark> : <strong>{node}</strong>;
        break;
      case "italic":
        node = <em>{node}</em>;
        break;
      case "underline":
        node = <u>{node}</u>;
        break;
      case "link":
        if (isSafeHref(m.attrs?.href)) {
          node = (
            <a href={m.attrs.href} target="_blank" rel="noopener noreferrer nofollow">
              {node}
            </a>
          );
        }
        break;
    }
  }
  return <span key={key}>{node}</span>;
}

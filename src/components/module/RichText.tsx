import { useState, type ReactNode } from "react";
import { ImageOff } from "lucide-react";
import { normalizeTerm } from "@/lib/content/normalize";
import {
  isSafeHref,
  type BlockNode,
  type DocNode,
  type InlineNode,
  type Mark,
} from "@/lib/content/schema";
import { moduleImageUrl } from "@/lib/images/url";

/**
 * Renders stored TipTap JSON as React elements for whitelisted node types
 * only. Never uses dangerouslySetInnerHTML, so module content cannot inject
 * markup or scripts. Unknown nodes are skipped.
 */
export function RichText({
  doc,
  termSet,
  skipLeadingH1 = false,
  variant = "body",
  darkSurface = false,
  onTermSelect,
}: {
  doc: unknown;
  termSet?: Set<string>;
  /** When the reader already renders the section's H1 heading above the body, skip a leading level-1 heading node so it isn't duplicated. */
  skipLeadingH1?: boolean;
  variant?: "body" | "footer";
  /** [5:47] Dark Mode: softened high-legibility text, low-contrast borders & dimmed chip saturation */
  darkSurface?: boolean;
  onTermSelect?: (normalizedTerm: string, rawText: string) => void;
}) {
  const d = doc as DocNode | null;
  if (!d || d.type !== "doc" || !Array.isArray(d.content)) return null;

  const blocks =
    skipLeadingH1 &&
    d.content.length > 0 &&
    d.content[0]?.type === "heading" &&
    d.content[0].attrs?.level === 1
      ? d.content.slice(1)
      : d.content;

  if (blocks.length === 0) return null;

  return (
    <div
      className={
        variant === "footer"
          ? darkSurface
            ? "space-y-2 text-xs leading-relaxed text-[#A8C293] sm:text-sm"
            : "space-y-2 text-xs leading-relaxed text-[#606F49] sm:text-sm"
          : darkSurface
            ? "space-y-4 text-[15px] leading-[1.75] text-[#D7E7C8] sm:text-base sm:leading-[1.8]"
            : "space-y-4 text-[15px] leading-[1.75] text-[#2F3E2B] sm:text-base sm:leading-[1.8]"
      }
    >
      {renderBlocks(blocks, termSet, onTermSelect, darkSurface)}
    </div>
  );
}

function ModuleContentImage({
  src,
  alt,
  width,
  height,
  darkSurface,
}: {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  darkSurface: boolean;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (failedSrc === src) {
    return (
      <div
        role="img"
        aria-label={alt || "Module image unavailable"}
        className={`flex min-h-48 w-full flex-col items-center justify-center gap-2 px-6 py-10 text-center ${
          darkSurface ? "bg-[#142517] text-[#B7CCA6]" : "bg-[#F4F7F1] text-[#4b6043]"
        }`}
      >
        <ImageOff className="h-7 w-7 opacity-70" strokeWidth={1.7} aria-hidden="true" />
        <span className="text-sm font-semibold">Image unavailable</span>
        <span className="max-w-md text-xs leading-relaxed">
          {alt || "This module image could not be loaded from storage."}
        </span>
      </div>
    );
  }

  return (
    /* eslint-disable-next-line @next/next/no-img-element -- Supabase CDN, no Next image optimizer */
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      loading="lazy"
      decoding="async"
      data-sr-zoom="" suppressHydrationWarning
      data-sr-zoom-min="0.96"
      data-sr-zoom-max="1.03"
      onError={() => setFailedSrc(src)}
      className="mx-auto h-auto max-h-[min(72dvh,900px)] w-full object-contain"
    />
  );
}

function renderBlocks(
  nodes: BlockNode[],
  terms?: Set<string>,
  onTermSelect?: (normalizedTerm: string, rawText: string) => void,
  darkSurface = false,
): ReactNode[] {
  return nodes.map((n, i) =>
    renderBlock(n, i, terms, onTermSelect, darkSurface),
  );
}

function renderBlock(
  n: BlockNode,
  key: number,
  terms?: Set<string>,
  onTermSelect?: (normalizedTerm: string, rawText: string) => void,
  darkSurface = false,
): ReactNode {
  switch (n?.type) {
    case "paragraph":
      return (
        <p key={key} className="break-words">
          {renderInline(n.content, terms, onTermSelect, darkSurface)}
        </p>
      );
    case "heading": {
      const content = renderInline(n.content, terms, onTermSelect, darkSurface);
      const headingColor = darkSurface ? "text-[#F1F8EB]" : "text-[#0F2E12]";
      if (n.attrs?.level === 1) {
        return (
          <h2
            key={key}
            id={n.attrs.sectionId ? `section-${n.attrs.sectionId}` : undefined}
            data-section-id={n.attrs.sectionId ?? undefined}
            className={`mt-2 text-xl font-bold sm:text-2xl ${headingColor}`}
          >
            {content}
          </h2>
        );
      }
      if (n.attrs?.level === 2) {
        return (
          <h3
            key={key}
            className={`pt-2 text-lg font-bold sm:text-xl ${headingColor}`}
          >
            {content}
          </h3>
        );
      }
      return (
        <h4
          key={key}
          className={`pt-1 text-base font-semibold sm:text-lg ${headingColor}`}
        >
          {content}
        </h4>
      );
    }
    case "bulletList":
      return (
        <ul
          key={key}
          className={`list-disc space-y-2 pl-5 ${
            darkSurface ? "marker:text-[#8BD97C]" : "marker:text-[#3F7A2E]"
          }`}
        >
          {(n.content ?? []).map((li, j) => (
            <li key={j} className="pl-1">
              {renderBlocks(li.content ?? [], terms, onTermSelect, darkSurface)}
            </li>
          ))}
        </ul>
      );
    case "orderedList":
      return (
        <ol
          key={key}
          start={Number.isInteger(n.attrs?.start) ? n.attrs?.start : undefined}
          className={`list-decimal space-y-2 pl-5 marker:font-semibold ${
            darkSurface ? "marker:text-[#9BE086]" : "marker:text-[#245A1F]"
          }`}
        >
          {(n.content ?? []).map((li, j) => (
            <li key={j} className="pl-1">
              {renderBlocks(li.content ?? [], terms, onTermSelect, darkSurface)}
            </li>
          ))}
        </ol>
      );
    case "blockquote":
      return (
        <blockquote
          key={key}
          className={`rounded-2xl border px-4 py-3.5 text-sm italic sm:px-5 ${
            darkSurface
              ? "border-white/10 bg-[#1B311F] text-[#CFE1B9]"
              : "border-[#ddead1] bg-[#F4F7F1] text-[#245A1F]"
          }`}
        >
          {renderBlocks(n.content ?? [], terms, onTermSelect, darkSurface)}
        </blockquote>
      );
    case "horizontalRule":
      return (
        <hr
          key={key}
          className={`my-6 ${darkSurface ? "border-white/10" : "border-[#EEF3E9]"}`}
        />
      );
    case "image": {
      const src = moduleImageUrl(n.attrs?.path);
      if (!src) return null;
      return (
        <figure
          key={key}
          className={`my-5 overflow-hidden rounded-2xl border ${
            darkSurface
              ? "border-white/10 bg-[#1A2E1D]"
              : "border-[#ddead1] bg-[#F8FAF6]"
          }`}
        >
          <div className="overflow-hidden">
            <ModuleContentImage
              src={src}
              alt={n.attrs.alt ?? ""}
              width={n.attrs.width ?? undefined}
              height={n.attrs.height ?? undefined}
              darkSurface={darkSurface}
            />
          </div>
          {n.attrs.caption ? (
            <figcaption
              className={`border-t px-4 py-2.5 text-xs ${
                darkSurface
                  ? "border-white/10 text-[#A8C293]"
                  : "border-[#EEF3E9] text-[#606F49]"
              }`}
            >
              {n.attrs.caption}
            </figcaption>
          ) : null}
        </figure>
      );
    }
    default:
      return null;
  }
}

function renderInline(
  nodes: InlineNode[] | undefined,
  terms?: Set<string>,
  onTermSelect?: (normalizedTerm: string, rawText: string) => void,
  darkSurface = false,
): ReactNode[] {
  return (nodes ?? []).map((n, i) => {
    if (n.type === "hardBreak") return <br key={i} />;
    if (n.type !== "text" || typeof n.text !== "string") return null;
    return applyMarks(n.text, n.marks ?? [], i, terms, onTermSelect, darkSurface);
  });
}

function applyMarks(
  text: string,
  marks: Mark[],
  key: number,
  terms?: Set<string>,
  onTermSelect?: (normalizedTerm: string, rawText: string) => void,
  darkSurface = false,
): ReactNode {
  let node: ReactNode = text;
  for (const m of marks) {
    switch (m.type) {
      case "bold": {
        const normalized = normalizeTerm(text);
        if (terms && terms.has(normalized)) {
          node = onTermSelect ? (
            // An inline span (not a <button>): a button is an atomic box, so a long
            // term jumped to its own line. This wraps across lines like normal words,
            // and box-decoration-break keeps the highlight on every line fragment.
            <span
              role="button"
              tabIndex={0}
              data-term=""
              data-term-surface={darkSurface ? "dark" : "light"}
              onClick={() => onTermSelect(normalized, text)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onTermSelect(normalized, text);
                }
              }}
              className={`inline rounded-md px-1.5 py-0.5 font-bold transition-colors duration-150 [box-decoration-break:clone] [-webkit-box-decoration-break:clone] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6E9A47] cursor-pointer ${
                darkSurface
                  ? "bg-[#234727] text-[#E6F5DE] hover:bg-[#2E5C33]"
                  : "bg-[#E2F0DA] text-[#0F2E12] hover:bg-[#CFE4C3]"
              }`}
            >
              {node}
            </span>
          ) : (
            <mark
              data-term=""
              data-term-surface={darkSurface ? "dark" : "light"}
              className={`rounded-md px-1.5 py-0.5 font-bold [box-decoration-break:clone] [-webkit-box-decoration-break:clone] ${
                darkSurface
                  ? "bg-[#234727] text-[#E6F5DE]"
                  : "bg-[#E2F0DA] text-[#0F2E12]"
              }`}
            >
              {node}
            </mark>
          );
        } else {
          node = (
            <strong
              className={`font-bold ${
                darkSurface ? "text-[#F1F8EB]" : "text-[#0F2E12]"
              }`}
            >
              {node}
            </strong>
          );
        }
        break;
      }
      case "italic":
        node = <em className="italic">{node}</em>;
        break;
      case "underline":
        node = (
          <u className="underline decoration-[#6E9A47] underline-offset-2">
            {node}
          </u>
        );
        break;
      case "link":
        if (isSafeHref(m.attrs?.href)) {
          node = (
            <a
              href={m.attrs.href}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className={`cursor-pointer font-semibold underline decoration-[#87ab69] underline-offset-2 ${
                darkSurface
                  ? "text-[#9BE086] hover:text-white"
                  : "text-[#245A1F] hover:text-[#3F7A2E]"
              }`}
            >
              {node}
            </a>
          );
        }
        break;
    }
  }
  return <span key={key}>{node}</span>;
}

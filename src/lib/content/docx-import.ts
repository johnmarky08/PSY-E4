// Browser-only: Word (.docx) → HTML (mammoth) → TipTap JSON → sanitized document.
import mammoth from "mammoth";
import { generateJSON } from "@tiptap/html";
import { moduleExtensions } from "@/components/editor/extensions";
import { compressAndUpload } from "@/lib/images/compress";
import { createClient } from "@/lib/supabase/client";
import { extractBoldTerms } from "./extract-terms";
import { formatMammothWarning } from "./import-warnings";
import { sanitizeDoc, type BlockNode, type DocNode } from "./schema";
import { splitSections } from "./split-sections";

export const MAX_DOCX_BYTES = 30 * 1024 * 1024;

export type DocxImportResult = {
  moduleId: string;
  title: string;
  doc: DocNode;
  /** Raw Word HTML from Mammoth (preserving tables, original spacing & inline images) for Original Format iframe projection */
  originalHtml: string;
  stats: { sections: number; images: number; terms: number };
  warnings: string[];
};

/** If the file has no Heading 1, promote Heading 2s so they start sections. */
function promoteHeadings(doc: DocNode): DocNode {
  const hasH1 = doc.content.some((n) => n.type === "heading" && n.attrs.level === 1);
  if (hasH1) return doc;
  const hasH2 = doc.content.some((n) => n.type === "heading" && n.attrs.level === 2);
  if (!hasH2) return doc;
  return {
    type: "doc",
    content: doc.content.map((n): BlockNode =>
      n.type === "heading" ? { ...n, attrs: { level: n.attrs.level === 2 ? 1 : 2, sectionId: null } } : n,
    ),
  };
}

/** Drop marks/nodes the module whitelist doesn't allow (e.g. links) before validation. */
function stripUnsupported(json: unknown): unknown {
  if (Array.isArray(json)) return json.map(stripUnsupported);
  if (!json || typeof json !== "object") return json;
  const n = json as Record<string, unknown>;
  const out: Record<string, unknown> = { ...n };
  if (Array.isArray(n.marks)) {
    out.marks = (n.marks as { type: string }[]).filter((m) => ["bold", "italic", "underline"].includes(m.type));
    if ((out.marks as unknown[]).length === 0) delete out.marks;
  }
  if (Array.isArray(n.content)) out.content = (n.content as unknown[]).map(stripUnsupported);
  return out;
}

/**
 * Convert a .docx file. Images are compressed and uploaded under the
 * pre-generated `moduleId`, which createModule() then uses as the row id.
 */
export async function importDocx(file: File): Promise<DocxImportResult> {
  if (!/\.docx$/i.test(file.name)) throw new Error("Please choose a .docx file.");
  if (file.size > MAX_DOCX_BYTES) throw new Error("Word files must be 30 MB or smaller.");

  const moduleId = crypto.randomUUID();
  const warnings: string[] = [];
  let images = 0;
  let missingAlt = 0;
  let failedImages = 0;
  const uploadedImagePaths: string[] = [];

  try {
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.convertToHtml(
      { arrayBuffer },
      {
        convertImage: mammoth.images.imgElement(async (image) => {
          const base64 = await image.read("base64");
          const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
          const blob = new Blob([bytes], { type: image.contentType });
          try {
            const uploaded = await compressAndUpload(blob, "module", moduleId);
            images++;
            uploadedImagePaths.push(uploaded.path);
            const alt = (image as unknown as { altText?: string }).altText?.trim();
            if (!alt) missingAlt++;
            return {
              src: uploaded.publicUrl,
              "data-path": uploaded.path,
              alt: alt || "Imported image (add a description)",
              width: String(uploaded.width),
              height: String(uploaded.height),
            } as unknown as { src: string };
          } catch {
            // Keep figures in the retained source view even if image upload fails.
            failedImages++;
            const alt = (image as unknown as { altText?: string }).altText?.trim();
            return {
              src: `data:${image.contentType};base64,${base64}`,
              alt: alt || "Imported document figure",
            } as unknown as { src: string };
          }
        }),
      },
    );

    for (const m of result.messages) warnings.push(formatMammothWarning(m.message));
    if (/<table/i.test(result.value)) {
      warnings.push("Tables appear as reading-order text in the study view; check column relationships before publishing.");
    }
    if (missingAlt) {
      warnings.push(`Add a description for ${missingAlt} imported image${missingAlt === 1 ? "" : "s"} before publishing.`);
    }
    if (failedImages) {
      const imageNoun = failedImages === 1 ? "image" : "images";
      const pronoun = failedImages === 1 ? "it" : "them";
      warnings.push(`${failedImages} source ${imageNoun} could not be added to the study view; review ${pronoun} in the original document.`);
    }

    // Keep a clean copy of the raw Mammoth HTML (including data-URL figures & tables) for Original Format projection,
    // while stripping un-uploaded data URLs before TipTap schema validation when required.
    const originalHtml = result.value.replace(/<img[^>]*src=""[^>]*>/g, "");
    const tiptapHtml = originalHtml.replace(/<img[^>]*src="data:[^"]*"[^>]*>/g, "");
    const json = stripUnsupported(generateJSON(tiptapHtml, moduleExtensions()));
    const doc = promoteHeadings(sanitizeDoc(json, { profile: "module", moduleId }));

    const sections = splitSections(doc);
    const terms = extractBoldTerms(sections);
    return {
      moduleId,
      title: file.name.replace(/\.docx$/i, "").slice(0, 160) || "Untitled module",
      doc,
      originalHtml,
      stats: { sections: sections.length, images, terms: terms.length },
      warnings: Array.from(new Set(warnings)),
    };
  } catch (error) {
    if (uploadedImagePaths.length) {
      try {
        await createClient().storage.from("module-images").remove(uploadedImagePaths);
      } catch {
        // Preserve the conversion error; a failed cleanup is an orphan for admin maintenance.
      }
    }
    throw error;
  }
}

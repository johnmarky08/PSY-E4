"use client";

import { unzipSync } from "fflate";
import type { DocNode, InlineNode } from "@/lib/content/schema";
import {
  buildDocxOriginalFormat,
  buildPptxOriginalFormat,
  type UploadedOriginalFormat,
} from "@/lib/content/original-format";
import { importDocx } from "@/lib/content/docx-import";

export type SupportedDocumentKind = "docx" | "pdf" | "pptx";

export type DocumentImportResult = {
  moduleId: string;
  title: string;
  kind: SupportedDocumentKind;
  doc: DocNode;
  originalFormat: UploadedOriginalFormat;
  projectionHtml: string | null;
  stats: { sections: number; paragraphs: number; characters: number };
  warnings: string[];
};

export const MAX_DOCUMENT_BYTES = 30 * 1024 * 1024;

const ACCEPTED_MIME_TYPES: Record<SupportedDocumentKind, string> = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pdf: "application/pdf",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};
const MAX_PDF_PAGES = 1_000;
const MAX_PPTX_SLIDES = 500;
const MAX_PPTX_SLIDE_XML_BYTES = 20 * 1024 * 1024;

function readKind(file: File): SupportedDocumentKind {
  const extension = file.name.split(".").pop()?.toLowerCase();
  if (extension === "docx" || extension === "pdf" || extension === "pptx") {
    return extension;
  }
  throw new Error("Choose a Word (.docx), PDF (.pdf), or PowerPoint (.pptx) file.");
}

function safeText(value: string): string {
  return value.replace(/\u0000/g, "").trim();
}

function inline(text: string): InlineNode[] {
  const clean = safeText(text);
  return clean ? [{ type: "text", text: clean }] : [];
}

function buildDocument(pages: { title: string; paragraphs: string[] }[]): DocNode {
  const content: DocNode["content"] = [];
  for (const [index, page] of pages.entries()) {
    const heading = page.title.trim() || `Page ${index + 1}`;
    content.push({
      type: "heading",
      attrs: { level: 1, sectionId: crypto.randomUUID() },
      content: inline(heading),
    });
    for (const paragraph of page.paragraphs) {
      const parts = paragraph
        .split(/\n+/)
        .map((part) => safeText(part))
        .filter(Boolean);
      for (const part of parts) {
        // Keep every imported text node comfortably below the editor schema limit.
        for (let start = 0; start < part.length; start += 5000) {
          const contentInline = inline(part.slice(start, start + 5000));
          if (contentInline.length) content.push({ type: "paragraph", content: contentInline });
        }
      }
    }
  }
  return { type: "doc", content };
}

function statsFor(doc: DocNode) {
  let paragraphs = 0;
  let characters = 0;
  for (const node of doc.content) {
    if (node.type === "paragraph") paragraphs += 1;
    for (const item of node.type === "heading" || node.type === "paragraph" ? node.content ?? [] : []) {
      if (item.type === "text") characters += item.text.length;
    }
  }
  return { sections: doc.content.filter((node) => node.type === "heading" && node.attrs.level === 1).length, paragraphs, characters };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function importPdf(file: File): Promise<DocumentImportResult> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "/vendor/pdf.worker.min.mjs",
    window.location.origin,
  ).toString();

  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const pdf = await loadingTask.promise;
  const pages: { title: string; paragraphs: string[] }[] = [];
  let extractedCharacters = 0;

  try {
    if (pdf.numPages > MAX_PDF_PAGES) {
      throw new Error(`PDFs must have ${MAX_PDF_PAGES.toLocaleString()} pages or fewer to import.`);
    }
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const textContent = await page.getTextContent();
      let line = "";
      const lines: string[] = [];
      for (const item of textContent.items) {
        if (!("str" in item)) continue;
        const value = item.str.replace(/\s+/g, " ").trim();
        if (value) line = `${line}${line ? " " : ""}${value}`;
        if (item.hasEOL && line.trim()) {
          lines.push(line.trim());
          line = "";
        }
      }
      if (line.trim()) lines.push(line.trim());

      // PDFs sometimes report text runs as one long line. Break at sentence-like
      // boundaries while keeping the original extracted wording intact.
      const paragraphs = lines.flatMap((text) =>
        text.length > 900
          ? text.split(/(?<=[.!?])\s+(?=[A-Z0-9])/).filter(Boolean)
          : [text],
      );
      extractedCharacters += paragraphs.reduce((sum, text) => sum + text.length, 0);
      if (extractedCharacters > 1_500_000) {
        throw new Error("This PDF contains too much text to import at once (maximum 1.5 million characters).");
      }
      pages.push({ title: `Page ${pageNumber}`, paragraphs });
      page.cleanup();
    }
  } finally {
    await pdf.destroy();
  }

  const hasText = pages.some((page) => page.paragraphs.some((paragraph) => paragraph.trim()));
  if (!hasText) {
    throw new Error(
      "No selectable text was found in this PDF. Scanned/image-only PDFs need OCR before they can be converted to web reading format.",
    );
  }

  const doc = buildDocument(pages);
  const title = file.name.replace(/\.pdf$/i, "").slice(0, 160) || "Untitled module";
  const originalFormat: UploadedOriginalFormat = { fileName: file.name, kind: "pdf" };

  return {
    moduleId: crypto.randomUUID(),
    title,
    kind: "pdf",
    doc,
    originalFormat,
    projectionHtml: null,
    stats: statsFor(doc),
    warnings: [
      "The study view includes selectable PDF text only; use the retained PDF to check page layout and images.",
    ],
  };
}

type PptxSlide = { title: string; paragraphs: string[] };

function parsePptxSlides(bytes: Uint8Array): PptxSlide[] {
  let slideCount = 0;
  let slideXmlBytes = 0;
  const files = unzipSync(bytes, {
    filter: (file) => {
      if (!/^ppt\/slides\/slide\d+\.xml$/.test(file.name)) return false;
      slideCount += 1;
      slideXmlBytes += file.originalSize;
      if (slideCount > MAX_PPTX_SLIDES) {
        throw new Error(`PowerPoint imports are limited to ${MAX_PPTX_SLIDES} slides.`);
      }
      if (slideXmlBytes > MAX_PPTX_SLIDE_XML_BYTES) {
        throw new Error("This PowerPoint contains too much slide data to import safely.");
      }
      return true;
    },
  });
  const slideFiles = Object.entries(files)
    .filter(([name]) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
    .sort(([a], [b]) => {
      const ai = Number(/slide(\d+)\.xml$/.exec(a)?.[1] ?? 0);
      const bi = Number(/slide(\d+)\.xml$/.exec(b)?.[1] ?? 0);
      return ai - bi;
    });
  if (slideFiles.length === 0) throw new Error("This PowerPoint file does not contain readable slides.");

  return slideFiles.map(([, data], slideIndex) => {
    const xml = new DOMParser().parseFromString(new TextDecoder().decode(data), "application/xml");
    if (xml.getElementsByTagName("parsererror").length) {
      throw new Error(`Could not read PowerPoint slide ${slideIndex + 1}.`);
    }
    const paragraphs = Array.from(
      xml.getElementsByTagNameNS("http://schemas.openxmlformats.org/drawingml/2006/main", "p"),
    )
      .map((paragraph) =>
        Array.from(
          paragraph.getElementsByTagNameNS("http://schemas.openxmlformats.org/drawingml/2006/main", "t"),
        )
          .map((text) => text.textContent ?? "")
          .join("")
          .replace(/\s+/g, " ")
          .trim(),
      )
      .filter(Boolean);
    const title = paragraphs[0] ?? `Slide ${slideIndex + 1}`;
    return { title, paragraphs: paragraphs.slice(1) };
  });
}

async function importPptx(file: File): Promise<DocumentImportResult> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const slides = parsePptxSlides(bytes);
  const extractedCharacters = slides.reduce(
    (sum, slide) => sum + slide.title.length + slide.paragraphs.reduce((n, part) => n + part.length, 0),
    0,
  );
  if (extractedCharacters > 1_500_000) {
    throw new Error("This PowerPoint contains too much text to import at once (maximum 1.5 million characters).");
  }

  const doc = buildDocument(slides);
  const slidesHtml = slides
    .map(
      (slide, index) =>
        `<section class="pptx-slide"><p class="slide-number">Slide ${index + 1}</p><h2>${escapeHtml(slide.title)}</h2>${slide.paragraphs
          .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
          .join("\n")}</section>`,
    )
    .join("\n");
  const title = file.name.replace(/\.pptx$/i, "").slice(0, 160) || "Untitled module";
  const originalFormat = buildPptxOriginalFormat({
    title,
    fileName: file.name,
    slidesHtml: `<style>.pptx-slide{max-width:900px;min-height:420px;margin:0 auto 24px;padding:clamp(22px,5vw,56px);background:#fff;border:1px solid #d5e2cb;border-radius:14px;box-shadow:0 12px 30px #0f2e1218}.pptx-slide h2{margin-top:0}.slide-number{font:700 .7rem/1.2 system-ui,sans-serif;color:#527145;text-transform:uppercase;letter-spacing:.12em}</style>${slidesHtml}`,
  });

  return {
    moduleId: crypto.randomUUID(),
    title,
    kind: "pptx",
    doc,
    originalFormat,
    projectionHtml: originalFormat.srcDoc ?? null,
    stats: statsFor(doc),
    warnings: [
      "The study view keeps slide text only; check layouts, charts, images, and animations in the retained PowerPoint.",
    ],
  };
}

export async function importDocument(file: File): Promise<DocumentImportResult> {
  if (file.size === 0) throw new Error("The selected document is empty.");
  if (file.size > MAX_DOCUMENT_BYTES) throw new Error("Documents must be 30 MB or smaller.");
  const kind = readKind(file);
  const expectedMime = ACCEPTED_MIME_TYPES[kind];
  const genericZipMime =
    kind !== "pdf" &&
    ["application/zip", "application/x-zip-compressed"].includes(file.type);
  if (
    file.type &&
    file.type !== expectedMime &&
    file.type !== "application/octet-stream" &&
    !genericZipMime
  ) {
    throw new Error("The file's format does not match its extension.");
  }

  if (kind === "docx") {
    const imported = await importDocx(file);
    const originalFormat = buildDocxOriginalFormat({
      title: imported.title,
      fileName: file.name,
      originalHtml: imported.originalHtml,
    });
    return {
      moduleId: imported.moduleId,
      title: imported.title,
      kind,
      doc: imported.doc,
      originalFormat,
      projectionHtml: originalFormat.srcDoc ?? null,
      stats: {
        sections: imported.stats.sections,
        paragraphs: imported.stats.sections,
        characters: imported.doc.content.reduce((total, node) => {
          if (node.type !== "paragraph" && node.type !== "heading") return total;
          return total + (node.content ?? []).reduce((subtotal, item) => subtotal + (item.type === "text" ? item.text.length : 0), 0);
        }, 0),
      },
      warnings: imported.warnings,
    };
  }

  if (kind === "pdf") return importPdf(file);
  return importPptx(file);
}

export function originalMimeType(kind: SupportedDocumentKind): string {
  return ACCEPTED_MIME_TYPES[kind];
}

import { afterEach, describe, expect, it, vi } from "vitest";
import { zipSync, strToU8 } from "fflate";

const pdfFixture = vi.hoisted(() => ({
  items: [] as { str: string; hasEOL?: boolean }[],
  pageCount: 1,
}));

vi.mock("pdfjs-dist/legacy/build/pdf.mjs", () => ({
  GlobalWorkerOptions: { workerSrc: "" },
  getDocument: () => ({
    promise: Promise.resolve({
      getPage: async () => ({
        getTextContent: async () => ({ items: pdfFixture.items }),
        cleanup: () => undefined,
      }),
      numPages: pdfFixture.pageCount,
      destroy: async () => undefined,
    }),
  }),
}));

vi.mock("@/lib/content/docx-import", () => ({
  importDocx: vi.fn(async () => ({
    moduleId: "00000000-0000-4000-8000-00000000d001",
    title: "Learning and memory",
    doc: {
      type: "doc",
      content: [
        {
          type: "heading",
          attrs: { level: 1, sectionId: "00000000-0000-4000-8000-00000000d002" },
          content: [{ type: "text", text: "Learning and memory" }],
        },
        {
          type: "paragraph",
          content: [{ type: "text", text: "Encoding organizes incoming information." }],
        },
      ],
    },
    originalHtml: "<h1>Learning and memory</h1><p>Encoding organizes incoming information.</p>",
    stats: { sections: 1, images: 0, terms: 0 },
    warnings: [],
  })),
}));

import { importDocument } from "./document-import";

function makePptxFile() {
  const slides = [
    `<?xml version="1.0"?><p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:p><a:r><a:t>Learning and memory</a:t></a:r></a:p><a:p><a:r><a:t>Encoding organizes incoming information.</a:t></a:r></a:p></p:sld>`,
    `<?xml version="1.0"?><p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:p><a:r><a:t>Retrieval practice</a:t></a:r></a:p><a:p><a:r><a:t>Recall strengthens later access.</a:t></a:r></a:p></p:sld>`,
  ];
  const archive = zipSync({
    "ppt/slides/slide1.xml": strToU8(slides[0]),
    "ppt/slides/slide2.xml": strToU8(slides[1]),
    "ppt/media/ignored-image.bin": new Uint8Array([1, 2, 3]),
  });
  return new File([archive], "learning-slides.pptx", {
    type: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  });
}

class TinyXmlDocument {
  constructor(private readonly source: string) {}

  getElementsByTagName(name: string) {
    return name === "parsererror" ? [] : [];
  }

  getElementsByTagNameNS(_namespace: string, name: string) {
    if (name !== "p") return [];
    return Array.from(this.source.matchAll(/<a:p\b[^>]*>([\s\S]*?)<\/a:p>/g), (paragraph) => ({
      getElementsByTagNameNS: (_innerNamespace: string, innerName: string) =>
        innerName === "t"
          ? Array.from(paragraph[1].matchAll(/<a:t\b[^>]*>([\s\S]*?)<\/a:t>/g), (text) => ({
              textContent: text[1]
                .replace(/&amp;/g, "&")
                .replace(/&lt;/g, "<")
                .replace(/&gt;/g, ">"),
            }))
          : [],
    }));
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
  pdfFixture.items = [];
  pdfFixture.pageCount = 1;
});

describe("browser document importer", () => {
  it("extracts slide text from PPTX and builds web and original views", async () => {
    vi.stubGlobal("DOMParser", class {
      parseFromString(source: string) {
        return new TinyXmlDocument(source);
      }
    });

    const imported = await importDocument(makePptxFile());

    expect(imported.kind).toBe("pptx");
    expect(imported.stats.sections).toBe(2);
    expect(imported.doc.content.map((node) => {
      if (node.type !== "heading" && node.type !== "paragraph") return "";
      const first = node.content?.[0];
      return first?.type === "text" ? first.text : "";
    })).toEqual([
      "Learning and memory",
      "Encoding organizes incoming information.",
      "Retrieval practice",
      "Recall strengthens later access.",
    ]);
    expect(imported.originalFormat.srcDoc).toContain("Retrieval practice");
    expect(imported.projectionHtml).toContain("Learning and memory");
    expect(imported.warnings).toContain(
      "The study view keeps slide text only; check layouts, charts, images, and animations in the retained PowerPoint.",
    );
  });

  it("converts DOCX content and preserves an original-format projection", async () => {
    const docx = new File(
      ["mock docx bytes"],
      "learning.docx",
      { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
    );
    const imported = await importDocument(docx);

    expect(imported.kind).toBe("docx");
    expect(imported.stats.sections).toBe(1);
    expect(imported.stats.characters).toBeGreaterThan(30);
    expect(imported.projectionHtml).toContain("Encoding organizes incoming information.");
    expect(imported.originalFormat.srcDoc).toContain("Learning and memory");
  });

  it("extracts selectable PDF text and rejects an image-only PDF", async () => {
    vi.stubGlobal("window", { location: { origin: "https://psy-e4.test" } });
    pdfFixture.items = [
      { str: "Extinction is a learning process.", hasEOL: true },
      { str: "It weakens when a conditioned stimulus is no longer paired.", hasEOL: true },
    ];
    const pdf = new File(["mock pdf bytes"], "extinction.pdf", { type: "application/pdf" });
    const imported = await importDocument(pdf);

    expect(imported.kind).toBe("pdf");
    expect(imported.stats.characters).toBeGreaterThan(40);
    expect(imported.originalFormat.kind).toBe("pdf");
    expect(imported.projectionHtml).toBeNull();

    pdfFixture.items = [];
    await expect(importDocument(pdf)).rejects.toThrow(/No selectable text was found/);
  });

  it("rejects unsupported file extensions and mismatched MIME types", async () => {
    await expect(
      importDocument(new File(["x"], "lecture.doc", { type: "application/msword" })),
    ).rejects.toThrow(/Choose a Word/);
    await expect(
      importDocument(new File(["x"], "lecture.pptx", { type: "application/pdf" })),
    ).rejects.toThrow(/format does not match/);
  });
});

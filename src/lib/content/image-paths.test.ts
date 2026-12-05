import { describe, expect, it } from "vitest";
import { stripInvalidImages } from "./image-paths";
import type { DocNode } from "./schema";

const MOD = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const IMG = "33333333-3333-4333-8333-333333333333";

const img = (path: unknown) =>
  ({ type: "image", attrs: { path, alt: "a", caption: null, width: null, height: null } }) as never;

describe("stripInvalidImages", () => {
  it("keeps this module's images and drops pasted / foreign ones, including nested", () => {
    const doc: DocNode = {
      type: "doc",
      content: [
        img(`${MOD}/${IMG}.webp`),
        img(null),
        img(`${OTHER}/${IMG}.webp`),
        { type: "blockquote", content: [img("https://example.com/cat.jpg")] },
        { type: "bulletList", content: [{ type: "listItem", content: [img(`${MOD}/cover-${IMG}.webp`)] }] },
      ],
    };
    const { doc: out, removed } = stripInvalidImages(doc, MOD);
    expect(removed).toBe(3);
    expect(out.content[0]).toMatchObject({ type: "image" });
    expect(out.content.some((n) => n.type === "blockquote")).toBe(false);
    expect(JSON.stringify(out)).toContain(`${MOD}/cover-${IMG}.webp`);
  });
});

describe("sanitizeDoc output is safe to pass to a Server Action", () => {
  it("rebuilds null-prototype editor attrs as plain objects", async () => {
    const { sanitizeDoc } = await import("./schema");
    // ProseMirror/TipTap attrs are Object.create(null); React's Server Action
    // serializer rejects those, which dropped image paths on save.
    const attrs = Object.assign(Object.create(null), {
      path: `${MOD}/${IMG}.webp`, alt: "a", caption: null, width: 10, height: 5,
    });
    const list = Object.assign(Object.create(null), { start: 3 });
    const out = sanitizeDoc(
      {
        type: "doc",
        content: [
          { type: "image", attrs },
          { type: "orderedList", attrs: list, content: [{ type: "listItem", content: [{ type: "paragraph" }] }] },
        ],
      },
      { profile: "module", moduleId: MOD },
    );
    const img = out.content[0] as { attrs: object };
    const ol = out.content[1] as { attrs: object };
    expect(Object.getPrototypeOf(img.attrs)).toBe(Object.prototype);
    expect(Object.getPrototypeOf(ol.attrs)).toBe(Object.prototype);
    expect(img.attrs).toMatchObject({ path: `${MOD}/${IMG}.webp` });
    expect(ol.attrs).toEqual({ start: 3 });
  });
});

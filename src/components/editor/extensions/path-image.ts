import Image from "@tiptap/extension-image";
import { IMAGE_PATH_RE } from "@/lib/content/schema";
import { moduleImageUrl } from "@/lib/images/url";

const PUBLIC_MARKER = "/storage/v1/object/public/module-images/";

/**
 * Recover the Storage path of an <img>: from data-path, or from a src that
 * points at our own module-images bucket. Anything else (images pasted or
 * dragged in from other sites/documents) has no uploaded path and is rejected.
 */
export function imagePathFromElement(el: HTMLElement): string | null {
  const dataPath = el.getAttribute("data-path");
  if (dataPath && IMAGE_PATH_RE.test(dataPath)) return dataPath;
  const src = el.getAttribute("src") ?? "";
  const i = src.indexOf(PUBLIC_MARKER);
  if (i !== -1) {
    const candidate = decodeURIComponent(src.slice(i + PUBLIC_MARKER.length).split(/[?#]/)[0] ?? "");
    if (IMAGE_PATH_RE.test(candidate)) return candidate;
  }
  return null;
}

/**
 * Image node that stores the Storage *path* (not the URL) plus alt, caption,
 * width and height. The URL is built at render time from the path.
 */
export const PathImage = Image.extend({
  name: "image",
  draggable: true,

  parseHTML() {
    return [
      {
        tag: "img",
        // Foreign images (no uploaded path) are dropped instead of producing
        // an image node that later fails validation with "Invalid image path".
        getAttrs: (el) => (imagePathFromElement(el as HTMLElement) ? null : false),
      },
    ];
  },

  addAttributes() {
    return {
      path: {
        default: null,
        parseHTML: (el) => imagePathFromElement(el),
        renderHTML: (attrs) => (attrs.path ? { "data-path": attrs.path } : {}),
      },
      alt: { default: "", parseHTML: (el) => el.getAttribute("alt") ?? "" },
      caption: { default: null, parseHTML: (el) => el.getAttribute("data-caption") },
      width: { default: null, parseHTML: (el) => Number(el.getAttribute("width")) || null },
      height: { default: null, parseHTML: (el) => Number(el.getAttribute("height")) || null },
    };
  },

  renderHTML({ HTMLAttributes }) {
    const { path, alt, caption, width, height } = HTMLAttributes as Record<string, string | number | null>;
    const src = moduleImageUrl(typeof path === "string" ? path : (HTMLAttributes["data-path"] as string)) ?? "";
    return [
      "img",
      {
        src,
        alt: alt ?? "",
        "data-path": HTMLAttributes["data-path"] ?? path ?? "",
        ...(caption ? { "data-caption": caption } : {}),
        ...(width ? { width } : {}),
        ...(height ? { height } : {}),
        loading: "lazy",
      },
    ];
  },
});

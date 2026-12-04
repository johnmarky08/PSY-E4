import Image from "@tiptap/extension-image";
import { moduleImageUrl } from "@/lib/images/url";

/**
 * Image node that stores the Storage *path* (not the URL) plus alt, caption,
 * width and height. The URL is built at render time from the path.
 */
export const PathImage = Image.extend({
  name: "image",
  draggable: true,

  addAttributes() {
    return {
      path: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-path"),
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

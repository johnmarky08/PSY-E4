import StarterKit from "@tiptap/starter-kit";
import { CharacterCount, Placeholder } from "@tiptap/extensions";
import type { Extensions } from "@tiptap/core";
import { PathImage } from "./path-image";
import { SectionId } from "./section-id";

export const MODULE_CHARACTER_LIMIT = 200_000;

/**
 * The one extension list used by the module editor AND the Word importer
 * (generateJSON), so imported content matches what the editor can produce.
 * Matches the server whitelist in src/lib/content/schema.ts.
 */
export function moduleExtensions(opts: { placeholder?: string; withEditorUi?: boolean } = {}): Extensions {
  const list: Extensions = [
    StarterKit.configure({
      code: false,
      codeBlock: false,
      strike: false,
      link: false,
      heading: { levels: [1, 2, 3] },
    }),
    PathImage,
    SectionId,
  ];
  if (opts.withEditorUi) {
    list.push(
      Placeholder.configure({ placeholder: opts.placeholder ?? "Start writing… Use Heading 1 to start a new section." }),
      CharacterCount.configure({ limit: MODULE_CHARACTER_LIMIT }),
    );
  }
  return list;
}

/** Footer editor: paragraph, bold, italic, link, lists. */
export function footerExtensions(): Extensions {
  return [
    StarterKit.configure({
      code: false,
      codeBlock: false,
      strike: false,
      heading: false,
      blockquote: false,
      horizontalRule: false,
      underline: false,
      link: { openOnClick: false, protocols: ["http", "https", "mailto"], autolink: false },
    }),
  ];
}

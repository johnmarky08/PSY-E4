import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";

/**
 * Gives every Heading 1 a stable `sectionId` (UUID). New H1s get a fresh id,
 * existing ones keep theirs, duplicates (copy/paste) are re-issued, and
 * H2/H3 never carry one. Section ids therefore survive edits, reorders and renames.
 */
export const SectionId = Extension.create({
  name: "sectionId",

  addGlobalAttributes() {
    return [
      {
        types: ["heading"],
        attributes: {
          sectionId: {
            default: null,
            parseHTML: (el) => el.getAttribute("data-section-id"),
            renderHTML: (attrs) => (attrs.sectionId ? { "data-section-id": attrs.sectionId } : {}),
          },
        },
      },
    ];
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey("sectionId"),
        appendTransaction: (transactions, _old, state) => {
          if (!transactions.some((t) => t.docChanged)) return null;
          const seen = new Set<string>();
          const tr = state.tr;
          let changed = false;
          state.doc.descendants((node, pos) => {
            if (node.type.name !== "heading") return;
            const id = node.attrs.sectionId as string | null;
            if (node.attrs.level === 1) {
              if (!id || seen.has(id)) {
                const fresh = crypto.randomUUID();
                tr.setNodeMarkup(pos, undefined, { ...node.attrs, sectionId: fresh });
                seen.add(fresh);
                changed = true;
              } else {
                seen.add(id);
              }
            } else if (id) {
              tr.setNodeMarkup(pos, undefined, { ...node.attrs, sectionId: null });
              changed = true;
            }
          });
          return changed ? tr : null;
        },
      }),
    ];
  },
});

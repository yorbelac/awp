"use client";

/**
 * The writing editor's building blocks (Tiptap).
 *
 * Posts came from WordPress as HTML. Text (paragraphs, headings, quotes, lists, bold…) is edited
 * normally. Everything else (pictures, galleries, videos, column layouts) is kept exactly as it
 * is, in a "kept block" that shows a preview and can be moved or removed but not changed, so an
 * edit can never break a gallery's layout.
 */
import { Extension, Node, NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react";
import Placeholder from "@tiptap/extension-placeholder";
import StarterKit from "@tiptap/starter-kit";
import { Icon } from "@/components/admin/icons";

/** Keeps WordPress's classes on text blocks (e.g. has-text-align-left), so the site styles them as before. */
const KeepClass = Extension.create({
  name: "keepClass",
  addGlobalAttributes() {
    return [
      {
        types: ["paragraph", "heading", "blockquote", "bulletList", "orderedList", "listItem", "horizontalRule"],
        attributes: {
          class: {
            default: null,
            parseHTML: (el) => el.getAttribute("class"),
            renderHTML: (attrs) => (attrs.class ? { class: attrs.class } : {}),
          },
        },
      },
    ];
  },
});

const MARK = "data-kept-block";

const KeptBlock = Node.create({
  name: "keptBlock",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,
  addAttributes() {
    return { html: { default: "", rendered: false } };
  },
  parseHTML() {
    const whole = (el: HTMLElement | string) => ({ html: (el as HTMLElement).outerHTML });
    return [
      { tag: `div[${MARK}]`, priority: 100, getAttrs: (el) => ({ html: decodeURIComponent((el as HTMLElement).getAttribute(MARK) ?? "") }) },
      { tag: "figure", priority: 90, getAttrs: whole },
      { tag: "div", priority: 90, getAttrs: whole },
      { tag: "iframe", priority: 90, getAttrs: whole },
      { tag: "table", priority: 90, getAttrs: whole },
      { tag: "picture", priority: 90, getAttrs: whole },
      { tag: "img", priority: 90, getAttrs: whole },
    ];
  },
  renderHTML({ node }) {
    // Swapped back to the original HTML by toHtml().
    return ["div", { [MARK]: encodeURIComponent(node.attrs.html) }];
  },
  addNodeView() {
    return ReactNodeViewRenderer(KeptView);
  },
});

function kind(html: string) {
  if (/tiled-gallery|wp-block-gallery/.test(html)) return "Gallery";
  if (/wp-block-embed|<iframe/.test(html)) return "Video";
  if (/wp-block-pullquote/.test(html)) return "Pull quote";
  if (/wp-block-columns/.test(html)) return "Columns";
  if (/<img/.test(html)) return "Picture";
  return "Block";
}

function KeptView({ node, deleteNode, selected }: NodeViewProps) {
  const html = node.attrs.html as string;
  return (
    <NodeViewWrapper className="my-4" data-drag-handle>
      <div className={`s-raw relative rounded-2xl border-2 bg-s-bg p-3 ${selected ? "border-s-rose" : "border-s-line"}`}>
        <div className="mb-2 flex items-center justify-between">
          <span className="flex cursor-grab items-center gap-1.5 rounded-full bg-s-card px-3 py-1 text-xs font-extrabold text-s-ink-2" title="Drag to move">
            <Icon name="grip" className="h-3.5 w-3.5" /> {kind(html)} · kept as it is
          </span>
          <button
            type="button"
            onClick={deleteNode}
            className="rounded-full p-1.5 text-s-ink-3 hover:bg-s-rose-soft hover:text-s-rose-deep"
            title="Remove"
            aria-label="Remove"
          >
            <Icon name="x" className="h-4 w-4" />
          </button>
        </div>
        <div className="s-raw-preview pointer-events-none max-h-80 overflow-hidden" dangerouslySetInnerHTML={{ __html: html }} />
      </div>
    </NodeViewWrapper>
  );
}

export const extensions = [
  StarterKit.configure({
    heading: { levels: [2, 3, 4] },
    code: false,
    codeBlock: false,
    link: { openOnClick: false, autolink: true, HTMLAttributes: { rel: null, target: null } },
  }),
  Placeholder.configure({ placeholder: "Start writing…" }),
  KeepClass,
  KeptBlock,
];

/** The editor's HTML with kept blocks put back exactly as they were. */
export function toHtml(editorHtml: string) {
  return editorHtml
    .replace(new RegExp(`<div ${MARK}="([^"]*)"></div>`, "g"), (_, enc: string) => decodeURIComponent(enc))
    .replace(/<p><\/p>/g, "")
    // The editor puts list items' text in a paragraph; WordPress didn't, and the theme spaces them differently.
    .replace(/<li([^>]*)><p>((?:(?!<\/?p[\s>])[\s\S])*?)<\/p><\/li>/g, "<li$1>$2</li>");
}

/** HTML for a picture inserted from the media library, the way WordPress wrote one. */
export function pictureHtml(path: string, alt: string, width: number | null, height: number | null) {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  const size = width && height ? ` width="${width}" height="${height}"` : "";
  return `<figure class="wp-block-image size-large"><img src="/wp-content/uploads/${esc(path)}" alt="${esc(alt)}"${size}/></figure>`;
}

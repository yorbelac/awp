/**
 * Faster image formats. Each image in /wp-content/uploads/ may also exist as <file>.avif and
 * <file>.webp (made by scripts/convert-images.mjs, or when uploaded in /admin; listed in
 * media.variants). Images are served as <picture>, so each browser downloads the smallest format
 * it understands and older ones still get the original JPEG/PNG.
 */
import type { Media } from "./types";

const UPLOADS = /^(?:https?:\/\/[^/"]+)?\/wp-content\/uploads\/(.+)$/;

/** Upload paths (relative to /wp-content/uploads/) that have .avif and .webp copies. */
export function variantPaths(media: Media[]): Set<string> {
  return new Set(media.flatMap((m) => m.variants ?? []));
}

/** The upload path of a URL, if it has faster copies. */
function convertible(url: string, has: Set<string>): boolean {
  const m = url.match(UPLOADS);
  return Boolean(m && has.has(decodeURI(m[1])));
}

/** "a.jpg 300w, b.jpg 600w" with each URL given another extension; null if any URL has no copy. */
function mapSrcset(srcset: string, ext: string, has: Set<string>): string | null {
  const parts = srcset.split(",").map((p) => p.trim()).filter(Boolean);
  const out: string[] = [];
  for (const p of parts) {
    const [url, ...rest] = p.split(/\s+/);
    if (!convertible(url, has)) return null;
    out.push([`${url}.${ext}`, ...rest].join(" "));
  }
  return out.join(", ");
}

const attr = (tag: string, name: string) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];

/** <source> tags for one image (src plus optional srcset/sizes), as HTML. Empty if it has no copies. */
export function sourcesHtml(src: string, srcset: string | undefined, sizes: string | undefined, has: Set<string>): string {
  if (!convertible(src, has)) return "";
  return ["avif", "webp"]
    .map((ext) => {
      const set = (srcset && mapSrcset(srcset, ext, has)) || `${src}.${ext}`;
      return `<source type="image/${ext}" srcset="${set}"${sizes ? ` sizes="${sizes}"` : ""}>`;
    })
    .join("");
}

/** Wraps every <img> in post HTML that has faster copies in a <picture>. */
export function withPictures(html: string, has: Set<string>): string {
  if (has.size === 0 || !html.includes("<img")) return html;
  return html.replace(/<img\b[^>]*>/g, (tag) => {
    const src = attr(tag, "src");
    if (!src) return tag;
    const sources = sourcesHtml(src, attr(tag, "srcset"), attr(tag, "sizes"), has);
    return sources ? `<picture>${sources}${tag}</picture>` : tag;
  });
}

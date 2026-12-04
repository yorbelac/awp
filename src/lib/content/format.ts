/** Small ports of the WordPress/OceanWP helpers the theme relies on. */

/** PHP wp_strip_all_tags(): drop script/style blocks, comments and tags. */
export function stripAllTags(html: string): string {
  return html
    .replace(/<(script|style)[^>]*?>[\s\S]*?<\/\1>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<[^>]*>/g, "")
    .trim();
}

/**
 * PHP wp_trim_words(): the first `count` words of the text, then "&hellip;" if it was cut.
 * The result is HTML (entities from the source pass through unchanged).
 */
export function trimWords(html: string, count: number, more = "&hellip;"): string {
  const words = stripAllTags(html)
    .split(/[\n\r\t ]+/)
    .filter(Boolean);
  if (words.length > count) return words.slice(0, count).join(" ") + more;
  return words.join(" ");
}

/** OceanWP oceanwp_excerpt(): the hand-written excerpt, or the trimmed content. */
export function themeExcerpt(post: { excerpt: string; contentRaw: string }, length: number): string {
  if (post.excerpt) return post.excerpt;
  if (post.contentRaw.indexOf("<!--more-->") > 0) {
    // WordPress shows the content up to the more tag; none of the imported posts use it.
    return post.contentRaw.slice(0, post.contentRaw.indexOf("<!--more-->"));
  }
  return trimWords(post.contentRaw, length);
}

function zonedParts(iso: string, timeZone: string) {
  const d = new Date(iso);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(d)
      .map((p) => [p.type, p.value]),
  );
  return { d, parts };
}

/** "November 27, 2026" (WordPress date format "F j, Y") in the site's timezone. */
export function formatDate(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", { timeZone, month: "long", day: "numeric", year: "numeric" }).format(new Date(iso));
}

/** "2026-11-27T19:33:27-06:00": the local time with its UTC offset, like WordPress's datetime attributes. */
export function isoLocal(iso: string, timeZone: string): string {
  const { d, parts } = zonedParts(iso, timeZone);
  const local = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  const offsetMin = Math.round((local - d.getTime()) / 60000);
  const sign = offsetMin < 0 ? "-" : "+";
  const abs = Math.abs(offsetMin);
  const off = `${sign}${String(Math.floor(abs / 60)).padStart(2, "0")}:${String(abs % 60).padStart(2, "0")}`;
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}${off}`;
}

/** Year and month (1-12) of a timestamp in the site's timezone. */
export function localYearMonth(iso: string, timeZone: string): { year: number; month: number; day: number } {
  const { parts } = zonedParts(iso, timeZone);
  return { year: +parts.year, month: +parts.month, day: +parts.day };
}

export const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** "Protected: " prefix WordPress adds to the titles of password-protected posts. */
export function displayTitleHtml(post: { titleHtml: string; passwordHash: string | null }): string {
  return post.passwordHash ? `Protected: ${post.titleHtml}` : post.titleHtml;
}

/** Escape text for use inside HTML. */
export function esc(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const NAMED: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  hellip: "…",
  ndash: "–",
  mdash: "—",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
};

/** Plain text from WordPress title HTML (for <title>, alt text and the like). */
export function htmlToText(html: string): string {
  return stripAllTags(html).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") return String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
    return NAMED[e.toLowerCase()] ?? m;
  });
}

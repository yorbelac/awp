#!/usr/bin/env node
/**
 * Turns a WordPress backup (made by scripts/wp/pull.sh) into one normalized content file:
 *
 *   node scripts/extract.mjs <backup-dir> [out=.data/site.json]
 *
 * - Content HTML is the HTML WordPress rendered for visitors (json/rendered.json).
 * - Links to the old domain become root-relative ("/post-slug/", "/wp-content/uploads/…"),
 *   including Jetpack CDN (i0.wp.com) image URLs, so the same content works on any domain.
 *   /wp-content/uploads/* is served by the app from wherever MEDIA_ORIGIN points.
 * - Post passwords are stored only as scrypt hashes.
 *
 * The output contains private posts: it lives in .data/ (gitignored). Never commit it.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { randomBytes, scryptSync } from "node:crypto";

const [backup, out = ".data/site.json"] = process.argv.slice(2);
if (!backup) {
  console.error("usage: node scripts/extract.mjs <backup-dir> [out]");
  process.exit(1);
}

const OLD_HOSTS = ["amandawarriorprincess.com", "www.amandawarriorprincess.com"];
const json = (f) => JSON.parse(readFileSync(join(backup, "json", f), "utf8"));

const posts = json("posts.json");
const rendered = json("rendered.json");
const attachments = json("attachments.json");
const comments = json("comments.json");
const categories = json("categories.json");
const tags = json("tags.json");
const menu = json("menu.json");

const renderedById = new Map(rendered.posts.map((p) => [Number(p.ID), p]));
const renderedComments = new Map(rendered.comments.map((c) => [Number(c.comment_ID), c]));
const mediaMeta = new Map(rendered.media.map((m) => [Number(m.ID), m]));

// post ID -> { categories: [slug], tags: [slug], thumbnail }
const terms = new Map();
for (const line of readFileSync(join(backup, "json", "post-terms-thumbs.tsv"), "utf8").split(/\r?\n/)) {
  if (!line.trim()) continue;
  const [id, cats, tgs, thumb] = line.split("\t");
  const list = (v) => (v && v !== "NULL" ? v.split(",") : []);
  terms.set(Number(id), { categories: list(cats), tags: list(tgs), thumbnail: thumb && thumb !== "NULL" ? Number(thumb) : null });
}

const hostAlt = OLD_HOSTS.map((h) => h.replace(/\./g, "\\.")).join("|");
/** Make old-domain URLs root-relative and drop Jetpack CDN wrappers and their query strings. */
export function relink(html) {
  if (!html) return html;
  return (
    html
      // Jetpack Photon CDN: https://i0.wp.com/<host>/wp-content/uploads/x.jpg?strip=info&w=600&ssl=1
      .replace(new RegExp(`https?://i[0-3]\\.wp\\.com/(?:${hostAlt})(/wp-content/uploads/[^"'\\s?]+)(\\?[^"'\\s]*)?`, "g"), "$1")
      .replace(new RegExp(`https?://(?:${hostAlt})(?=[/"'\\s?#]|$)/?`, "g"), "/")
      // query strings left on upload URLs (e.g. ?ssl=1) are CDN noise
      .replace(/(\/wp-content\/uploads\/[^"'\s?]+)\?[^"'\s]*/g, "$1")
  );
}

const iso = (gmt) => (gmt && !gmt.startsWith("0000") ? gmt.replace(" ", "T") + "Z" : null);
const hash = (pw) => {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("base64")}$${scryptSync(pw, salt, 32).toString("base64")}`;
};

/** Sidebar YouTube embeds come out of do_blocks() as bare URLs; turn them into players like WordPress does. */
async function embedYouTube(html) {
  const re = /<div class="wp-block-embed__wrapper">\s*(https?:\/\/(?:www\.)?(?:youtu\.be|youtube\.com)\/[^\s<]+)\s*<\/div>/g;
  let result = html;
  for (const [whole, url] of html.matchAll(re)) {
    const id = url.match(/(?:youtu\.be\/|v=|embed\/)([\w-]{11})/)?.[1];
    if (!id) continue;
    let title = "YouTube video";
    try {
      const r = await fetch(
        `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`,
      );
      if (r.ok) title = (await r.json()).title ?? title;
    } catch {}
    const esc = title.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
    result = result.replace(
      whole,
      `<div class="wp-block-embed__wrapper">\n<p class="responsive-video-wrap clr"><iframe title="${esc}" width="1200" height="675" src="https://www.youtube.com/embed/${id}?feature=oembed" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></p>\n</div>`,
    );
  }
  return result;
}

const site = {
  generatedAt: new Date().toISOString(),
  source: { backup, hosts: OLD_HOSTS },
  settings: {
    title: rendered.settings.blogname,
    tagline: rendered.settings.blogdescription,
    postsPerPage: rendered.settings.posts_per_page,
    timezone: rendered.settings.timezone_string,
    startOfWeek: rendered.settings.start_of_week,
    excerptLength: Number(rendered.settings.blog_excerpt_length) || 30,
    topBar: rendered.settings.top_bar_content,
    footer: rendered.settings.footer_copyright,
    siteIcon: relink(rendered.settings.site_icon),
  },
  authors: rendered.users.map((u) => ({
    id: Number(u.ID),
    name: u.display_name,
    slug: u.slug,
    description: u.description || "",
    avatar: u.avatar,
  })),
  categories: categories.map((c) => ({
    id: c.term_id,
    name: c.name,
    slug: c.slug,
    description: c.description,
    parentId: c.parent || null,
  })),
  tags: tags.map((t) => ({ id: t.term_id, name: t.name, slug: t.slug, description: t.description })),
  media: attachments.map((a) => {
    const m = mediaMeta.get(Number(a.ID)) ?? {};
    const folder = m.file?.includes("/") ? m.file.slice(0, m.file.lastIndexOf("/") + 1) : "";
    return {
      id: Number(a.ID),
      path: m.file ?? null, // relative to /wp-content/uploads/
      mime: a.post_mime_type,
      title: a.post_title,
      caption: a.post_excerpt,
      alt: m.alt || "",
      width: m.width ?? null,
      height: m.height ?? null,
      sizes: Object.fromEntries(
        Object.entries(m.sizes ?? {}).map(([k, s]) => [k, { path: folder + s.file, width: s.width, height: s.height }]),
      ),
      parentId: Number(a.post_parent) || null,
      date: iso(a.post_date_gmt),
    };
  }),
  posts: posts.map((p) => {
    const id = Number(p.ID);
    const r = renderedById.get(id);
    const t = terms.get(id) ?? { categories: [], tags: [], thumbnail: null };
    return {
      id,
      type: p.post_type,
      status: p.post_status, // publish | private | draft
      slug: p.post_name,
      title: p.post_title,
      // get_the_title() adds "Protected: " to password-protected posts; the site adds it back when displaying.
      titleHtml: (r?.title_rendered ?? p.post_title).replace(p.post_password ? /^Protected: / : /^$/, ""),
      date: iso(p.post_date_gmt),
      modified: iso(p.post_modified_gmt),
      authorId: Number(p.post_author),
      excerpt: p.post_excerpt || "",
      commentStatus: p.comment_status,
      passwordHash: p.post_password ? hash(p.post_password) : null,
      contentRaw: p.post_content,
      contentHtml: relink(r?.rendered ?? ""),
      categories: t.categories,
      tags: t.tags,
      featuredMediaId: t.thumbnail,
      menuOrder: Number(p.menu_order) || 0,
    };
  }),
  comments: comments.map((c) => {
    const r = renderedComments.get(Number(c.comment_ID));
    return {
      id: Number(c.comment_ID),
      postId: Number(c.comment_post_ID),
      parentId: Number(c.comment_parent) || null,
      author: c.comment_author,
      authorUrl: relink(c.comment_author_url) || "",
      date: iso(c.comment_date_gmt),
      html: relink(r?.rendered ?? ""),
      avatar: r?.avatar ?? null,
    };
  }),
  menu: menu.sort((a, b) => a.position - b.position).map((m) => ({ label: m.title, url: relink(m.url) || "/" })),
  sidebar: await Promise.all(rendered.sidebar.map(async (w) => ({ id: w.id, html: relink(await embedYouTube(w.rendered)), raw: w.raw }))),
  // Theme excerpts as WordPress produced them, kept only to test our excerpt logic against.
  wpExcerpts: Object.fromEntries(rendered.posts.map((p) => [p.ID, p.excerpt])),
};

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(site, null, 1));
// Only what visitors see counts: contentRaw keeps WordPress's original markup on purpose.
const shown = JSON.stringify([
  site.posts.map((p) => p.contentHtml),
  site.comments,
  site.sidebar.map((w) => w.html),
  site.menu,
  site.settings,
]);
const leftovers = shown.match(new RegExp(`(?:${hostAlt}|i0\\.wp\\.com)`, "g"))?.length ?? 0;
console.log(
  `Wrote ${out}: ${site.posts.length} posts/pages, ${site.media.length} media, ${site.comments.length} comments, ` +
    `${site.categories.length} categories, ${site.tags.length} tags. Old-domain references left: ${leftovers}`,
);

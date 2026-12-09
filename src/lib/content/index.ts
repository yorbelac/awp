/**
 * Read side of the site's content. Every page gets its data from here, through loadSite().
 *
 * Visibility follows WordPress: only "publish" posts and pages are public. Private posts and
 * drafts are never returned. Password-protected posts are listed with no excerpt (WordPress
 * itself hides it; the OceanWP theme leaked it) and their content stays behind the password.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cacheLife, cacheTag } from "next/cache";
import { loadFromDatabase } from "./db";
import { localYearMonth, themeExcerpt } from "./format";
import { variantPaths, withPictures } from "./picture";
import type { Author, Comment, CommentNode, Media, Post, PostQuery, SiteData, Term } from "./types";

export type { Author, Comment, CommentNode, Media, Post, PostQuery, Settings, Term } from "./types";

/**
 * All content, cached until the "content" tag is revalidated (call revalidateTag("content")
 * after changing anything in the database).
 *
 * Reads Postgres when DATABASE_URL is set. Without it, local development falls back to
 * .data/site.json (scripts/extract.mjs); on Vercel a missing DATABASE_URL is an error.
 */
async function loadSite(): Promise<SiteData> {
  "use cache";
  cacheLife("max");
  cacheTag("content");
  const url = process.env.DATABASE_URL;
  let site: SiteData;
  if (url) site = await loadFromDatabase(url);
  else if (process.env.VERCEL) throw new Error("DATABASE_URL is not set: connect the Neon database to this project.");
  else site = JSON.parse(await readFile(join(process.cwd(), ".data", "site.json"), "utf8")) as SiteData;
  // Offer browsers the .avif/.webp copies of images (src/lib/content/picture.ts).
  const has = variantPaths(site.media);
  if (has.size > 0) site.posts = site.posts.map((p) => ({ ...p, contentHtml: withPictures(p.contentHtml, has) }));
  return site;
}

const isPublic = (p: Post) => p.status === "publish";
const byDateDesc = (a: Post, b: Post) => (b.date ?? "").localeCompare(a.date ?? "");

export type PostSummary = Pick<
  Post,
  "id" | "type" | "slug" | "title" | "titleHtml" | "date" | "authorId" | "categories" | "tags" | "featuredMediaId" | "commentStatus"
> & {
  /** Excerpt HTML; empty for password-protected posts. */
  excerptHtml: string;
  isProtected: boolean;
  commentCount: number;
};

function summarize(site: SiteData, p: Post): PostSummary {
  return {
    id: p.id,
    type: p.type,
    slug: p.slug,
    title: p.title,
    titleHtml: p.titleHtml,
    date: p.date,
    authorId: p.authorId,
    categories: p.categories,
    tags: p.tags,
    featuredMediaId: p.featuredMediaId,
    commentStatus: p.commentStatus,
    isProtected: !!p.passwordHash,
    excerptHtml: p.passwordHash ? "" : themeExcerpt(p, site.settings.excerptLength),
    commentCount: site.comments.filter((c) => c.postId === p.id).length,
  };
}

export async function getSettings() {
  return (await loadSite()).settings;
}

export async function getMenu() {
  return (await loadSite()).menu;
}

export async function getSidebar() {
  return (await loadSite()).sidebar;
}

export async function getAuthors(): Promise<Author[]> {
  return (await loadSite()).authors;
}

export async function getAuthorBySlug(slug: string): Promise<Author | null> {
  return (await loadSite()).authors.find((a) => a.slug === slug) ?? null;
}

export async function getCategories(): Promise<Term[]> {
  return (await loadSite()).categories;
}

export async function getTags(): Promise<Term[]> {
  return (await loadSite()).tags;
}

/** WordPress category URLs include parents: /category/tzol-kin/muluc/ */
export async function getCategoryPath(slug: string): Promise<string[]> {
  const cats = await getCategories();
  const path: string[] = [];
  let c = cats.find((x) => x.slug === slug);
  while (c) {
    path.unshift(c.slug);
    c = c.parentId ? cats.find((x) => x.id === c!.parentId) : undefined;
  }
  return path;
}

export async function getMedia(id: number | null): Promise<Media | null> {
  if (!id) return null;
  return (await loadSite()).media.find((m) => m.id === id) ?? null;
}

/** WordPress get_search_stopwords(): words left out of searches. */
const STOPWORDS = new Set(
  "about,an,are,as,at,be,by,com,for,from,how,in,is,it,of,on,or,that,the,this,to,was,what,when,where,who,will,with,www".split(","),
);

/**
 * WordPress WP_Query::parse_search(): quoted phrases stay together; stopwords and stray letters
 * are dropped. `count` is the number of words before dropping, which WordPress uses for ordering.
 */
function searchTerms(s: string): { terms: string[]; count: number } {
  const matches = s.match(/".*?("|$)|((?<=[\t ",+])|^)[^\t ",+]+/g) ?? [];
  if (matches.length === 0) return { terms: [s.toLowerCase()], count: 0 };
  const terms: string[] = [];
  for (let t of matches) {
    t = /^".+"$/.test(t) ? t.slice(1, -1).trim() : t.replace(/^["',+\s]+|["',+\s]+$/g, "");
    if (!t || (t.length === 1 && /^[a-z-]$/i.test(t))) continue;
    if (STOPWORDS.has(t.toLowerCase())) continue;
    terms.push(t.toLowerCase());
  }
  // Only short words or stopwords, or 10+ words: search for the whole string as one phrase.
  if (terms.length === 0 || terms.length > 9) return { terms: [s.toLowerCase()], count: matches.length };
  return { terms, count: matches.length };
}

/** WordPress search: every term in the title, excerpt or content. */
function matchesSearch(p: Post, terms: string[]) {
  const t = p.title.toLowerCase();
  const e = p.excerpt.toLowerCase();
  const c = p.contentRaw.toLowerCase();
  return terms.every((x) => t.includes(x) || e.includes(x) || c.includes(x));
}

/** WordPress WP_Query::parse_search_order(): lower ranks sort first, then newest first. */
function searchRank(p: Post, phrase: string, terms: string[], count: number) {
  const t = p.title.toLowerCase();
  if (count <= 1) return t.includes(terms[0]) ? 0 : 1;
  const sentence = /(?:\s|^)-/.test(phrase) ? null : phrase;
  if (sentence && t.includes(sentence)) return 1;
  if (terms.length < 7) {
    if (terms.every((x) => t.includes(x))) return 2;
    if (terms.length > 1 && terms.some((x) => t.includes(x))) return 3;
  }
  if (sentence && p.excerpt.toLowerCase().includes(sentence)) return 4;
  if (sentence && p.contentRaw.toLowerCase().includes(sentence)) return 5;
  return 6;
}

export async function listPosts(query: PostQuery, page: number) {
  const site = await loadSite();
  const tz = site.settings.timezone;
  let posts = site.posts.filter(isPublic);

  if (query.search !== undefined) {
    // Search covers posts and pages, like WordPress, and (for visitors) skips password-protected ones.
    const phrase = query.search.trim().toLowerCase();
    const { terms, count } = searchTerms(query.search.trim());
    posts = posts.filter((p) => !p.passwordHash && matchesSearch(p, terms));
    posts.sort((a, b) => searchRank(a, phrase, terms, count) - searchRank(b, phrase, terms, count) || byDateDesc(a, b));
  } else {
    posts = posts.filter((p) => p.type === "post");
    if (query.category) {
      // A category archive includes its child categories.
      const cats = site.categories;
      const root = cats.find((c) => c.slug === query.category);
      const ids = new Set(root ? [root.id] : []);
      let grew = true;
      while (grew) {
        grew = false;
        for (const c of cats) if (c.parentId && ids.has(c.parentId) && !ids.has(c.id)) (ids.add(c.id), (grew = true));
      }
      const slugs = new Set(cats.filter((c) => ids.has(c.id)).map((c) => c.slug));
      posts = posts.filter((p) => p.categories.some((s) => slugs.has(s)));
    }
    if (query.tag) posts = posts.filter((p) => p.tags.includes(query.tag!));
    if (query.author) {
      const a = site.authors.find((x) => x.slug === query.author);
      posts = a ? posts.filter((p) => p.authorId === a.id) : [];
    }
    if (query.year) {
      posts = posts.filter((p) => {
        if (!p.date) return false;
        const d = localYearMonth(p.date, tz);
        return d.year === query.year && (!query.month || d.month === query.month) && (!query.day || d.day === query.day);
      });
    }
    posts.sort(byDateDesc);
  }

  // The theme shows 8 search results per page (ocean_search_post_per_page).
  const perPage = query.search !== undefined ? 8 : site.settings.postsPerPage;
  const total = posts.length;
  return {
    posts: posts.slice((page - 1) * perPage, page * perPage).map((p) => summarize(site, p)),
    total,
    pages: Math.max(1, Math.ceil(total / perPage)),
  };
}

/** Slugs compare in decoded, lowercase form: "%e2%9c%a8-x" and "✨-x" are the same post. */
export function normalizeSlug(slug: string) {
  try {
    return decodeURIComponent(slug).toLowerCase();
  } catch {
    return slug.toLowerCase();
  }
}

/** A public post or page by its slug (as it appears in the URL, encoded or not). */
export async function getEntry(slug: string): Promise<Post | null> {
  const site = await loadSite();
  const want = normalizeSlug(slug);
  return site.posts.find((p) => isPublic(p) && normalizeSlug(p.slug) === want) ?? null;
}

/** A public, unprotected post suitable for featuring on the homepage. */
export async function getFeaturedPost(slug: string): Promise<PostSummary | null> {
  const [site, post] = await Promise.all([loadSite(), getEntry(slug)]);
  return post?.type === "post" && !post.passwordHash ? summarize(site, post) : null;
}

/** All public slugs (decoded), for prerendering. */
export async function getEntrySlugs(): Promise<string[]> {
  return (await loadSite()).posts.filter(isPublic).map((p) => normalizeSlug(p.slug));
}

/**
 * Older and newer public posts for the links under a post. Like the theme (WordPress
 * get_adjacent_post with in_same_term on tags), only posts sharing a tag count; a post with
 * no tags gets no links.
 */
export async function getAdjacent(post: Post) {
  const site = await loadSite();
  const list = site.posts
    .filter((p) => isPublic(p) && p.type === "post" && (p.id === post.id || p.tags.some((t) => post.tags.includes(t))))
    .sort(byDateDesc);
  const i = list.findIndex((p) => p.id === post.id);
  const pick = (p?: Post) => (p ? { slug: p.slug, titleHtml: p.titleHtml, isProtected: !!p.passwordHash } : null);
  return { previous: pick(list[i + 1]), next: pick(list[i - 1]) };
}

/**
 * "You might also like": up to 3 public posts sharing a category. The theme picks them at random
 * on every visit; this picks a stable shuffle per post so the page can be cached.
 */
export async function getRelated(post: Post, count = 3) {
  const site = await loadSite();
  const candidates = site.posts.filter(
    (p) => isPublic(p) && p.type === "post" && p.id !== post.id && p.categories.some((c) => post.categories.includes(c)),
  );
  let seed = post.id;
  const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  return candidates
    .map((p) => ({ p, k: rand() }))
    .sort((a, b) => a.k - b.k)
    .slice(0, count)
    .map(({ p }) => ({ slug: p.slug, titleHtml: p.titleHtml, date: p.date, isProtected: !!p.passwordHash }));
}

export async function getComments(postId: number): Promise<CommentNode[]> {
  const site = await loadSite();
  const list = site.comments.filter((c) => c.postId === postId).sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
  const nodes = new Map<number, CommentNode>(list.map((c: Comment) => [c.id, { ...c, children: [] }]));
  const roots: CommentNode[] = [];
  for (const n of nodes.values()) {
    const parent = n.parentId ? nodes.get(n.parentId) : undefined;
    if (parent) parent.children.push(n);
    else roots.push(n);
  }
  return roots;
}

export async function countComments(postId: number) {
  return (await loadSite()).comments.filter((c) => c.postId === postId).length;
}

/** Which days of a month have public posts, and the nearest months before/after that have any. */
export async function getCalendar(year: number, month: number) {
  const site = await loadSite();
  const tz = site.settings.timezone;
  const dated = site.posts.filter((p) => isPublic(p) && p.type === "post" && p.date).map((p) => ({ p, ...localYearMonth(p.date!, tz) }));
  const key = (y: number, m: number) => y * 12 + (m - 1);
  const here = key(year, month);
  const days = new Map<number, string[]>();
  for (const d of dated) if (d.year === year && d.month === month) days.set(d.day, [...(days.get(d.day) ?? []), d.p.title]);
  const before = dated.filter((d) => key(d.year, d.month) < here).sort((a, b) => key(b.year, b.month) - key(a.year, a.month))[0];
  const after = dated.filter((d) => key(d.year, d.month) > here).sort((a, b) => key(a.year, a.month) - key(b.year, b.month))[0];
  return {
    days: Object.fromEntries(days),
    previous: before ? { year: before.year, month: before.month } : null,
    next: after ? { year: after.year, month: after.month } : null,
  };
}

/** Comment count text used by the theme's post meta. */
export function commentsLabel(n: number) {
  return n === 0 ? "0 Comments" : n === 1 ? "1 Comment" : `${n} Comments`;
}

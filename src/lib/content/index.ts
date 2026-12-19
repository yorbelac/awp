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
import { cache } from "react";
import { loadFromDatabase, loadPostHtml, loadSearchText } from "./db";
import { localYearMonth, themeExcerpt } from "./format";
import { variantPaths, withPictures } from "./picture";
import type { Author, Comment, CommentNode, Media, Post, PostEntry, PostQuery, SiteData, SiteIndex, SiteSource, Term } from "./types";

export type { Author, Comment, CommentNode, Media, Post, PostEntry, PostQuery, Settings, Term } from "./types";

/** The database address, or null to read .data/site.json (local development only). */
function databaseUrl(): string | null {
  const url = process.env.DATABASE_URL;
  if (!url && process.env.VERCEL) throw new Error("DATABASE_URL is not set: connect the Neon database to this project.");
  return url || null;
}

async function localSite(): Promise<SiteData> {
  const site = JSON.parse(await readFile(join(process.cwd(), ".data", "site.json"), "utf8")) as SiteData;
  return { ...site, posts: site.posts.filter(isPublic) };
}

/*
 * The three cached reads below are the only way public pages reach the database. They use
 * "use cache: remote" because plain "use cache" lives in one server's memory: on Vercel that's
 * usually empty, so every page render downloaded the content again (December 2026: it used up
 * Neon's 5 GB in 16 days). The remote cache is shared by all servers. Keep entries small (Vercel's
 * limit is 2 MB each, and reads are counted per 8 KB), and don't give anything on public pages a
 * short cacheLife: the whole page then expires with it.
 *
 * Entries last until the "content" tag is updated: updateTag("content") in Server Actions, or
 * scripts/refresh-live.mjs after changing the database directly.
 */

/** The site index: settings, terms, media, and every public post without its text. */
const loadSite = cache(async (): Promise<SiteIndex> => {
  return siteIndex();
});

async function siteIndex(): Promise<SiteIndex> {
  "use cache: remote";
  cacheLife("max");
  cacheTag("content");
  const url = databaseUrl();
  const source: SiteSource = url ? await loadFromDatabase(url) : await localSite();
  const { settings, authors, categories, tags, media, comments, menu, sidebar } = source;
  return {
    settings,
    authors,
    categories,
    tags,
    media,
    comments,
    menu,
    sidebar,
    posts: source.posts.map((p) => ({
      id: p.id,
      type: p.type,
      status: p.status,
      slug: p.slug,
      title: p.title,
      titleHtml: p.titleHtml,
      date: p.date,
      modified: p.modified,
      authorId: p.authorId,
      excerpt: p.excerpt,
      commentStatus: p.commentStatus,
      passwordHash: p.passwordHash,
      categories: p.categories,
      tags: p.tags,
      featuredMediaId: p.featuredMediaId,
      menuOrder: p.menuOrder,
      excerptHtml: p.passwordHash ? "" : themeExcerpt(p, settings.excerptLength),
    })),
  };
}

/** One post's HTML, offering browsers the .avif/.webp copies of its images (picture.ts). */
async function postHtml(id: number): Promise<string> {
  "use cache: remote";
  cacheLife("max");
  cacheTag("content");
  const url = databaseUrl();
  const html = url ? await loadPostHtml(url, id) : ((await localSite()).posts.find((p) => p.id === id)?.contentHtml ?? "");
  return withPictures(html, variantPaths((await siteIndex()).media));
}

/** Post text for search, lowercase, by post id. */
async function searchText(): Promise<Record<number, string>> {
  "use cache: remote";
  cacheLife("max");
  cacheTag("content");
  const url = databaseUrl();
  const rows = url
    ? await loadSearchText(url)
    : (await localSite()).posts.filter((p) => !p.passwordHash).map((p) => ({ id: p.id, text: p.contentRaw }));
  return Object.fromEntries(rows.map((r) => [r.id, r.text.toLowerCase()]));
}

const isPublic = (p: Pick<Post, "status">) => p.status === "publish";
const byDateDesc = (a: PostEntry, b: PostEntry) => (b.date ?? "").localeCompare(a.date ?? "");

export type PostSummary = Pick<
  PostEntry,
  | "id"
  | "type"
  | "slug"
  | "title"
  | "titleHtml"
  | "date"
  | "authorId"
  | "categories"
  | "tags"
  | "featuredMediaId"
  | "commentStatus"
  | "excerptHtml"
> & {
  isProtected: boolean;
  commentCount: number;
};

function summarize(site: SiteIndex, p: PostEntry): PostSummary {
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
    excerptHtml: p.excerptHtml,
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
function matchesSearch(p: PostEntry, text: string, terms: string[]) {
  const t = p.title.toLowerCase();
  const e = p.excerpt.toLowerCase();
  return terms.every((x) => t.includes(x) || e.includes(x) || text.includes(x));
}

/** WordPress WP_Query::parse_search_order(): lower ranks sort first, then newest first. */
function searchRank(p: PostEntry, text: string, phrase: string, terms: string[], count: number) {
  const t = p.title.toLowerCase();
  if (count <= 1) return t.includes(terms[0]) ? 0 : 1;
  const sentence = /(?:\s|^)-/.test(phrase) ? null : phrase;
  if (sentence && t.includes(sentence)) return 1;
  if (terms.length < 7) {
    if (terms.every((x) => t.includes(x))) return 2;
    if (terms.length > 1 && terms.some((x) => t.includes(x))) return 3;
  }
  if (sentence && p.excerpt.toLowerCase().includes(sentence)) return 4;
  if (sentence && text.includes(sentence)) return 5;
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
    const text = await searchText();
    const rank = (p: PostEntry) => searchRank(p, text[p.id] ?? "", phrase, terms, count);
    posts = posts.filter((p) => !p.passwordHash && matchesSearch(p, text[p.id] ?? "", terms));
    posts.sort((a, b) => rank(a) - rank(b) || byDateDesc(a, b));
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

/** A public post or page by its slug (as it appears in the URL, encoded or not), without its text. */
export async function getEntry(slug: string): Promise<PostEntry | null> {
  const site = await loadSite();
  const want = normalizeSlug(slug);
  return site.posts.find((p) => isPublic(p) && normalizeSlug(p.slug) === want) ?? null;
}

/** The HTML of a public post or page. For protected posts, check the password before showing it. */
export async function getPostHtml(id: number): Promise<string> {
  return postHtml(id);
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
export async function getAdjacent(post: PostEntry) {
  const site = await loadSite();
  const list = site.posts
    .filter((p) => isPublic(p) && p.type === "post" && (p.id === post.id || p.tags.some((t) => post.tags.includes(t))))
    .sort(byDateDesc);
  const i = list.findIndex((p) => p.id === post.id);
  const pick = (p?: PostEntry) => (p ? { slug: p.slug, titleHtml: p.titleHtml, isProtected: !!p.passwordHash } : null);
  return { previous: pick(list[i + 1]), next: pick(list[i - 1]) };
}

/**
 * "You might also like": up to 3 public posts sharing a category. The theme picks them at random
 * on every visit; this picks a stable shuffle per post so the page can be cached.
 */
export async function getRelated(post: PostEntry, count = 3) {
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

/** Days with public posts, by month ("2026-04" → [3, 17]), for the sidebar calendar. */
export async function getPostDays(): Promise<Record<string, number[]>> {
  const site = await loadSite();
  const months: Record<string, number[]> = {};
  for (const p of site.posts) {
    if (p.type !== "post" || !p.date) continue;
    const { year, month, day } = localYearMonth(p.date, site.settings.timezone);
    const days = (months[`${year}-${String(month).padStart(2, "0")}`] ??= []);
    if (!days.includes(day)) days.push(day);
  }
  return months;
}

/** Comment count text used by the theme's post meta. */
export function commentsLabel(n: number) {
  return n === 0 ? "0 Comments" : n === 1 ? "1 Comment" : `${n} Comments`;
}

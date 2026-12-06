/**
 * What the control room (/admin) reads from the database. Unlike the site (src/lib/content),
 * which only ever sees published content and caches it, this reads everything, fresh, including
 * drafts, hidden posts and the trash. Only call it from pages that checked requireAdmin().
 */
import "server-only";
import { neon } from "@neondatabase/serverless";

/** WordPress stored some titles with HTML codes (&amp; for &). The editor works with plain text. */
export function plain(text: string | null): string {
  if (!text) return "";
  const named: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: " " };
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) =>
    code[0] === "#"
      ? String.fromCodePoint(code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : Number(code.slice(1)))
      : (named[code.toLowerCase()] ?? whole),
  );
}

export function db() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set.");
  return neon(url);
}

const iso = (d: unknown): string | null => (d ? new Date(d as string).toISOString() : null);

/* ---------------------------------------------------------------------------------------------- */

export type PostRow = {
  id: number;
  type: "post" | "page";
  status: "publish" | "draft" | "private";
  slug: string;
  title: string;
  date: string | null;
  modified: string | null;
  locked: boolean;
  trashed: boolean;
  words: number;
};

/** Text of the HTML, roughly, for counting words: tags and entities become spaces. */
const WORDS = `coalesce(array_length(regexp_split_to_array(nullif(trim(regexp_replace(regexp_replace(
  content_html, '<[^>]+>', ' ', 'g'), '&[#a-zA-Z0-9]+;', ' ', 'g')), ''), '\\s+'), 1), 0)`;

export async function listPostRows(type: "post" | "page"): Promise<PostRow[]> {
  const rows = await db().query(
    `select id, type, status, slug, title, date, modified, password_hash is not null as locked,
            trashed_at is not null as trashed, ${WORDS} as words
     from posts where type = $1 order by date desc nulls first, id desc`,
    [type],
  );
  return rows.map((r) => ({
    id: Number(r.id),
    type: r.type,
    status: r.status,
    slug: r.slug,
    title: plain(r.title),
    date: iso(r.date),
    modified: iso(r.modified),
    locked: r.locked,
    trashed: r.trashed,
    words: Number(r.words),
  }));
}

export type PostFull = PostRow & {
  contentHtml: string;
  excerpt: string;
  featuredMediaId: number | null;
  featuredPath: string | null;
  terms: string[];
  /** The new-post email to subscribers: null if it hasn't gone out (see src/lib/post-emails.ts). */
  emailStatus: "sending" | "sent" | "failed" | "skipped" | "wordpress" | null;
};

export async function getPostFull(id: number): Promise<PostFull | null> {
  const sql = db();
  const rows = await sql.query(
    `select p.id, p.type, p.status, p.slug, p.title, p.date, p.modified, p.password_hash is not null as locked,
            p.trashed_at is not null as trashed, ${WORDS.replaceAll("content_html", "p.content_html")} as words,
            p.content_html, p.excerpt, p.featured_media_id, m.path as featured_path,
            (select status from post_emails where post_id = p.id) as email_status,
            coalesce((select json_agg(t.name order by pt.position) from post_terms pt join terms t on t.id = pt.term_id
                      where pt.post_id = p.id), '[]') as terms
     from posts p left join media m on m.id = p.featured_media_id where p.id = $1`,
    [id],
  );
  const r = rows[0];
  if (!r) return null;
  return {
    id: Number(r.id),
    type: r.type,
    status: r.status,
    slug: r.slug,
    title: plain(r.title),
    date: iso(r.date),
    modified: iso(r.modified),
    locked: r.locked,
    trashed: r.trashed,
    words: Number(r.words),
    contentHtml: r.content_html,
    excerpt: r.excerpt,
    featuredMediaId: r.featured_media_id ? Number(r.featured_media_id) : null,
    featuredPath: r.featured_path,
    terms: r.terms,
    emailStatus: r.email_status ?? null,
  };
}

/** Every category and tag name. In the control room they are all simply "tags". */
export async function allTermNames(): Promise<string[]> {
  const rows = await db()`select distinct name from terms order by name`;
  return rows.map((r) => r.name as string);
}

export type RevisionRow = { id: number; savedAt: string; title: string; words: number };

export async function listRevisions(postId: number): Promise<RevisionRow[]> {
  const rows = await db().query(
    `select id, saved_at, snapshot->>'title' as title,
       coalesce(array_length(regexp_split_to_array(nullif(trim(regexp_replace(snapshot->>'contentHtml', '<[^>]+>', ' ', 'g')), ''), '\\s+'), 1), 0) as words
     from revisions where post_id = $1 order by saved_at desc limit 50`,
    [postId],
  );
  return rows.map((r) => ({ id: Number(r.id), savedAt: iso(r.saved_at)!, title: plain(r.title), words: Number(r.words) }));
}

/* ---------------------------------------------------------------------------------------------- */

export type MediaRow = {
  id: number;
  path: string | null;
  mime: string;
  title: string;
  alt: string;
  caption: string;
  width: number | null;
  height: number | null;
  /** A small copy for thumbnails, if WordPress or the upload made one. */
  thumb: string | null;
  variants: string[];
  date: string | null;
  trashed: boolean;
};

export async function listMedia(): Promise<MediaRow[]> {
  const rows = await db()`select id, path, mime, title, alt, caption, width, height, sizes, variants, date,
                                 trashed_at is not null as trashed
                          from media order by date desc nulls last, id desc`;
  return rows.map((r) => {
    const sizes = (r.sizes ?? {}) as Record<string, { path: string }>;
    const thumb = (sizes.medium ?? sizes.medium_large ?? sizes.thumbnail ?? sizes.large)?.path ?? null;
    return {
      id: Number(r.id),
      path: r.path,
      mime: r.mime,
      title: plain(r.title),
      alt: r.alt,
      caption: r.caption,
      width: r.width,
      height: r.height,
      thumb,
      variants: r.variants ?? [],
      date: iso(r.date),
      trashed: r.trashed,
    };
  });
}

/* ---------------------------------------------------------------------------------------------- */

export type CommentRow = {
  id: number;
  postId: number;
  postTitle: string;
  postSlug: string;
  author: string;
  avatar: string | null;
  date: string | null;
  html: string;
  status: "approved" | "hidden";
  trashed: boolean;
  /** Who it answers, if it is a reply. */
  replyTo: string | null;
};

export async function listComments(): Promise<CommentRow[]> {
  const rows = await db()`select c.id, c.post_id, p.title, p.slug, c.author, c.avatar, c.date, c.html, c.status,
                                 c.trashed_at is not null as trashed,
                                 case when c.parent_id is null then null else coalesce(nullif(pc.author, ''), 'someone') end as reply_to
                          from comments c join posts p on p.id = c.post_id left join comments pc on pc.id = c.parent_id order by c.date desc nulls last`;
  return rows.map((r) => ({
    id: Number(r.id),
    postId: Number(r.post_id),
    postTitle: plain(r.title),
    postSlug: r.slug,
    author: r.author,
    avatar: r.avatar,
    date: iso(r.date),
    html: r.html,
    status: r.status,
    trashed: r.trashed,
    replyTo: r.reply_to,
  }));
}

/* ---------------------------------------------------------------------------------------------- */

export type MiloSettings = {
  headerColor: string;
  accentColor: string;
  headerText: string;
  greeting: string;
  buttonText: string;
  model: string;
  instructions: string;
  enabled: boolean;
};

export const MILO_DEFAULTS: MiloSettings = {
  headerColor: "#34495e",
  accentColor: "#f472b6",
  headerText: "Talk with Amanda!",
  greeting: "Hi! I'm Milo. How may I help you today?",
  buttonText: "Let's Chat!",
  model: "gpt-4o-mini",
  instructions: "",
  enabled: false,
};

export async function getMiloSettings(): Promise<MiloSettings> {
  const rows = await db()`select value from settings where key = 'milo'`;
  return { ...MILO_DEFAULTS, ...((rows[0]?.value as Partial<MiloSettings>) ?? {}) };
}

export type Conversation = {
  id: string;
  started: string;
  last: string;
  count: number;
  preview: string;
  wpUserId: number;
  archived: boolean;
  trashed: boolean;
  starred: boolean;
};

export async function listConversations(): Promise<Conversation[]> {
  const rows = await db()`
    select conversation_id, min(time) as started, max(time) as last, count(*)::int as n,
           (array_agg(message order by time) filter (where role = 'user'))[1] as preview,
           max(wp_user_id) as wp_user_id, bool_and(archived) as archived, bool_and(trashed_at is not null) as trashed,
           bool_or(s.conversation_id is not null) as starred
    from milo_messages left join milo_starred s using (conversation_id)
    group by conversation_id order by max(time) desc`;
  return rows.map((r) => ({
    id: r.conversation_id,
    started: iso(r.started)!,
    last: iso(r.last)!,
    count: r.n,
    preview: r.preview ?? "",
    wpUserId: Number(r.wp_user_id),
    archived: r.archived,
    trashed: r.trashed,
    starred: r.starred,
  }));
}

export type ChatMessage = { id: number; time: string; role: "user" | "assistant"; message: string };

export async function getConversation(id: string): Promise<ChatMessage[]> {
  const rows = await db()`select id, time, role, message from milo_messages where conversation_id = ${id} order by time, id`;
  return rows.map((r) => ({ id: Number(r.id), time: iso(r.time)!, role: r.role, message: r.message }));
}

/* ---------------------------------------------------------------------------------------------- */

export type SubscriberRow = {
  id: number;
  email: string;
  name: string;
  /** "pending": signed up on the site, hasn't clicked the link in the confirmation email yet. */
  status: "pending" | "active" | "unsubscribed";
  source: string;
  since: string;
  trashed: boolean;
};

export async function listSubscribers(): Promise<SubscriberRow[]> {
  const rows = await db()`select id, email, name, status, source, subscribed_at, trashed_at is not null as trashed
                          from subscribers order by subscribed_at desc`;
  return rows.map((r) => ({
    id: Number(r.id),
    email: r.email,
    name: r.name,
    status: r.status,
    source: r.source,
    since: iso(r.subscribed_at)!,
    trashed: r.trashed,
    starred: r.starred,
  }));
}

/* ---------------------------------------------------------------------------------------------- */

export type SiteSettings = {
  title: string;
  status: string;
  statusUpdatedAt: string | null;
  siteIcon: string | null;
};

export async function getSiteSettings(): Promise<SiteSettings> {
  const rows = await db()`select key, value from settings where key in ('title', 'tagline', 'statusUpdatedAt', 'siteIcon')`;
  const s = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return { title: s.title ?? "", status: s.tagline ?? "", statusUpdatedAt: s.statusUpdatedAt ?? null, siteIcon: s.siteIcon ?? null };
}

export type Profile = { id: number; name: string; avatar: string };

/** The owner, shown in the control room: the author with the most posts. */
export async function getProfile(): Promise<Profile | null> {
  const rows = await db()`select a.id, a.name, a.avatar from authors a
                          left join posts p on p.author_id = a.id
                          group by a.id order by count(p.id) desc, a.id limit 1`;
  const r = rows[0];
  return r ? { id: Number(r.id), name: r.name, avatar: r.avatar } : null;
}

export type MenuItem = { label: string; url: string };

export async function getMenuItems(): Promise<MenuItem[]> {
  const rows = await db()`select label, url from menu_items order by position`;
  return rows.map((r) => ({ label: r.label, url: r.url }));
}

/** Pages that can go in the menu: Home and every published page. */
export async function menuChoices(): Promise<MenuItem[]> {
  const rows = await db()`select title, slug from posts where type = 'page' and status = 'publish' and trashed_at is null order by title`;
  return [{ label: "Home", url: "/" }, ...rows.map((r) => ({ label: r.title, url: `/${r.slug}/` }))];
}

/* ---------------------------------------------------------------------------------------------- */

export type Counts = { pages: number; posts: number; media: number; milo: number; comments: number; subscribers: number };

export async function getCounts(): Promise<Counts> {
  const [r] = await db()`select
    (select count(*) + 1 from posts where type = 'page' and trashed_at is null)::int as pages,
    (select count(*) from posts where type = 'post' and trashed_at is null)::int as posts,
    (select count(*) from media where trashed_at is null)::int as media,
    (select count(distinct conversation_id) from milo_messages where trashed_at is null and not archived)::int as milo,
    (select count(*) from comments where trashed_at is null)::int as comments,
    (select count(*) from subscribers where trashed_at is null and status = 'active')::int as subscribers`;
  return r as Counts;
}

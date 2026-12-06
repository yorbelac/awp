"use server";

/**
 * Every change the control room makes. Each action checks the owner is signed in first, and
 * anything visitors can see is followed by updateTag("content"), so the live site shows it at
 * once. Deleting moves things to the Trash; only "Delete forever" (from the Trash) removes them.
 */
import { del } from "@vercel/blob";
import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { assertAdmin } from "@/lib/admin/auth";
import { db, getConversation, getMiloSettings, listMedia, type ChatMessage, type MediaRow, type MenuItem, type MiloSettings } from "@/lib/admin/data";
import { IMAGE_TYPES, processImage } from "@/lib/admin/images";
import { hashPassword } from "@/lib/post-password";
import { emailNewPost, type EmailOutcome } from "@/lib/post-emails";

export type Result = { ok: boolean; message?: string };

const fail = (message: string): Result => ({ ok: false, message });
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** What to add to "Saved" when a post going live was emailed to subscribers. */
function emailNote(outcomes: EmailOutcome[]): string {
  const sent = outcomes.reduce((n, o) => n + (o && "sent" in o ? o.sent : 0), 0);
  if (outcomes.some((o) => o && "error" in o)) return ", but the email to subscribers didn't go out. Save again to retry.";
  return outcomes.some((o) => o && "sent" in o) ? ` and emailed to ${plural(sent, "subscriber")}` : "";
}

/* ----------------------------------------------------------------------------------------------
 * Posts and pages
 * -------------------------------------------------------------------------------------------- */

/** The title as the theme shows it: HTML-safe, with curly apostrophes and quotes. */
function titleHtml(title: string) {
  return title
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/(\w)'(\w)/g, "$1&#8217;$2")
    .replace(/"([^"]*)"/g, "&#8220;$1&#8221;")
    .replace(/'/g, "&#8217;");
}

function slugify(s: string) {
  return (
    s
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/['’]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "untitled"
  );
}

/** A slug no other post or page uses (adds -2, -3… if needed). */
async function uniqueSlug(wanted: string, exceptId: number | null) {
  const base = slugify(wanted);
  const rows = await db()`select slug from posts where (slug = ${base} or slug like ${base + "-%"}) and id <> ${exceptId ?? -1}
                          and trashed_at is null`;
  const taken = new Set(rows.map((r) => r.slug as string));
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
}

/** Saves the post as it is now into revisions, so it can be brought back later. Keeps the last 50. */
async function saveRevision(postId: number) {
  const sql = db();
  await sql`insert into revisions (post_id, snapshot)
    select id, json_build_object('title', title, 'titleHtml', title_html, 'slug', slug, 'status', status, 'date', date,
      'excerpt', excerpt, 'contentHtml', content_html, 'contentRaw', content_raw, 'passwordHash', password_hash,
      'featuredMediaId', featured_media_id,
      'terms', coalesce((select json_agg(term_id order by position) from post_terms where post_id = posts.id), '[]'))
    from posts where id = ${postId}`;
  await sql`delete from revisions where post_id = ${postId} and id not in
            (select id from revisions where post_id = ${postId} order by saved_at desc limit 50)`;
}

/** Sets a post's tags from names. Names that match a category or tag keep it; new names become tags. */
async function setTerms(postId: number, names: string[]) {
  const sql = db();
  const clean = [...new Map(names.map((n) => n.trim()).filter(Boolean).map((n) => [n.toLowerCase(), n])).values()];
  const ids: number[] = [];
  for (const name of clean) {
    const found = await sql`select id from terms where lower(name) = lower(${name}) order by taxonomy limit 1`;
    if (found[0]) ids.push(Number(found[0].id));
    else {
      let slug = slugify(name);
      const clash = await sql`select 1 from terms where taxonomy = 'tag' and slug = ${slug}`;
      if (clash.length) slug = `${slug}-${Date.now().toString(36)}`;
      const made = await sql`insert into terms (taxonomy, name, slug) values ('tag', ${name}, ${slug}) returning id`;
      ids.push(Number(made[0].id));
    }
  }
  await sql.transaction([
    sql`delete from post_terms where post_id = ${postId}`,
    ...ids.map((id, i) => sql`insert into post_terms (post_id, term_id, position) values (${postId}, ${id}, ${i})`),
  ]);
}

export type PostInput = {
  id: number;
  title: string;
  contentHtml: string;
  status: "publish" | "draft" | "private";
  /** undefined: leave as it is. "": remove the password. Anything else: the new password. */
  password?: string;
  date: string | null;
  slug: string;
  terms: string[];
  featuredMediaId: number | null;
};

export async function savePost(input: PostInput): Promise<Result & { slug?: string }> {
  await assertAdmin();
  const sql = db();
  const [current] = await sql`select id, status, date, slug from posts where id = ${input.id}`;
  if (!current) return fail("That post doesn't exist any more.");

  await saveRevision(input.id);
  // A new post keeps its placeholder address (new-post) only until it has a title.
  const placeholder = /^new-(post|page)(-\d+)?$/.test(current.slug) && input.slug === current.slug && input.title.trim() !== "";
  const slug = await uniqueSlug(placeholder ? input.title : input.slug || input.title, input.id);
  // A post that goes live without a date is dated now.
  const date = input.date ?? (input.status === "publish" ? new Date().toISOString() : null);
  const title = input.title.trim() || "Untitled";
  // The editor writes plain HTML; it replaces both the shown and the stored-original content.
  await sql`update posts set title = ${title}, title_html = ${titleHtml(title)}, slug = ${slug}, status = ${input.status},
              date = ${date}, modified = now(), content_html = ${input.contentHtml}, content_raw = ${input.contentHtml},
              featured_media_id = ${input.featuredMediaId}
            where id = ${input.id}`;
  if (input.password !== undefined) {
    await sql`update posts set password_hash = ${input.password ? hashPassword(input.password) : null} where id = ${input.id}`;
  }
  await setTerms(input.id, input.terms);
  updateTag("content");
  // Going live for the first time sends the new-post email.
  const emailed = input.status === "publish" ? await emailNewPost(input.id) : null;
  return { ok: true, message: `Saved${emailNote([emailed])}`, slug };
}

export async function createPost(type: "post" | "page") {
  await assertAdmin();
  const sql = db();
  const [author] = await sql`select author_id from posts group by author_id order by count(*) desc limit 1`;
  const slug = await uniqueSlug(type === "post" ? "new-post" : "new-page", null);
  const [row] = await sql`insert into posts (type, status, slug, title, title_html, author_id, modified)
                          values (${type}, 'draft', ${slug}, '', '', ${author?.author_id ?? 2}, now()) returning id`;
  updateTag("content"); // so the post list beside the editor shows it straight away
  redirect(`/admin/posts/${row.id}/`);
}

export type PostBulk = "publish" | "draft" | "private" | "lock" | "unlock" | "trash" | "restore" | "destroy" | "duplicate";

export async function bulkPosts(ids: number[], action: PostBulk, password?: string): Promise<Result> {
  await assertAdmin();
  const sql = db();
  if (ids.length === 0) return fail("Nothing selected.");
  const n = ids.length;
  switch (action) {
    case "publish":
    case "draft":
    case "private":
      await sql`update posts set status = ${action}, modified = now(),
                  date = case when ${action} = 'publish' and date is null then now() else date end
                where id = any(${ids})`;
      break;
    case "lock":
      if (!password) return fail("Type a password first.");
      for (const id of ids) await sql`update posts set password_hash = ${hashPassword(password)} where id = ${id}`;
      break;
    case "unlock":
      await sql`update posts set password_hash = null where id = any(${ids})`;
      break;
    case "trash":
      await sql`update posts set trashed_at = now() where id = any(${ids})`;
      break;
    case "restore":
      await sql`update posts set trashed_at = null where id = any(${ids})`;
      break;
    case "destroy":
      // Only from the Trash.
      await sql`delete from posts where id = any(${ids}) and trashed_at is not null`;
      break;
    case "duplicate":
      for (const id of ids) {
        const [p] = await sql`select slug, title from posts where id = ${id}`;
        if (!p) continue;
        const slug = await uniqueSlug(`${p.slug}-copy`, null);
        const title = `${p.title} (copy)`;
        const [copy] = await sql`insert into posts (type, status, slug, title, title_html, date, modified, author_id, excerpt,
            comment_status, password_hash, content_raw, content_html, featured_media_id, menu_order)
          select type, 'draft', ${slug}, ${title}, ${titleHtml(title)}, null, now(), author_id, excerpt, comment_status,
            password_hash, content_raw, content_html, featured_media_id, menu_order from posts where id = ${id} returning id`;
        await sql`insert into post_terms (post_id, term_id, position) select ${copy.id}, term_id, position from post_terms where post_id = ${id}`;
      }
      break;
  }
  updateTag("content");
  const done: Record<PostBulk, string> = {
    publish: "is live",
    draft: "moved to drafts",
    private: "hidden",
    lock: "locked with the password",
    unlock: "unlocked",
    trash: "moved to the Trash",
    restore: "restored",
    destroy: "deleted for good",
    duplicate: "duplicated as drafts",
  };
  const emailed = [];
  if (action === "publish") for (const id of ids) emailed.push(await emailNewPost(id));
  return { ok: true, message: `${plural(n, "item")} ${done[action]}${emailNote(emailed)}` };
}

export async function restoreRevision(revisionId: number): Promise<Result> {
  await assertAdmin();
  const sql = db();
  const [rev] = await sql`select post_id, snapshot from revisions where id = ${revisionId}`;
  if (!rev) return fail("That version is gone.");
  const s = rev.snapshot;
  await saveRevision(Number(rev.post_id));
  await sql`update posts set title = ${s.title}, title_html = ${s.titleHtml}, slug = ${s.slug}, status = ${s.status}, date = ${s.date},
              excerpt = ${s.excerpt}, content_html = ${s.contentHtml}, content_raw = ${s.contentRaw}, password_hash = ${s.passwordHash},
              featured_media_id = ${s.featuredMediaId ?? null}, modified = now()
            where id = ${rev.post_id}`;
  const terms: number[] = s.terms ?? [];
  await sql.transaction([
    sql`delete from post_terms where post_id = ${rev.post_id}`,
    ...terms.map((t, i) => sql`insert into post_terms (post_id, term_id, position) values (${rev.post_id}, ${t}, ${i})`),
  ]);
  updateTag("content");
  return { ok: true, message: "That version is back" };
}

/* ----------------------------------------------------------------------------------------------
 * Media
 * -------------------------------------------------------------------------------------------- */

const mediaUrl = (path: string) => `${process.env.MEDIA_ORIGIN}/wp-content/uploads/${path}`;

/** Called after the browser uploaded a file straight to the media store (see api/media-upload). */
export async function registerUpload(file: { pathname: string; contentType: string; name: string }): Promise<Result & { media?: MediaRow }> {
  await assertAdmin();
  if (!/^wp-content\/uploads\/\d{4}\/\d{2}\/[^/]+$/.test(file.pathname)) return fail("That upload went to the wrong place.");
  const path = file.pathname.replace(/^wp-content\/uploads\//, "");
  const title = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
  let row = { path, mime: file.contentType, width: null as number | null, height: null as number | null, sizes: {}, variants: [] as string[] };

  if (IMAGE_TYPES.includes(file.contentType)) {
    const res = await fetch(mediaUrl(path));
    if (!res.ok) return fail("The picture uploaded, but couldn't be read back. Try again.");
    try {
      row = await processImage(path, Buffer.from(await res.arrayBuffer()), file.contentType);
    } catch {
      // Not a picture sharp understands: keep the file as it is.
    }
  }
  const sql = db();
  const [made] = await sql`insert into media (path, mime, title, width, height, sizes, variants, date)
    values (${row.path}, ${row.mime}, ${title}, ${row.width}, ${row.height}, ${JSON.stringify(row.sizes)}::jsonb,
            ${JSON.stringify(row.variants)}::jsonb, now()) returning id`;
  updateTag("content");
  const media = (await listMedia()).find((m) => m.id === Number(made.id));
  return { ok: true, message: `${title} uploaded`, media };
}

export async function updateMedia(id: number, fields: { title: string; alt: string; caption: string }): Promise<Result> {
  await assertAdmin();
  await db()`update media set title = ${fields.title}, alt = ${fields.alt}, caption = ${fields.caption} where id = ${id}`;
  updateTag("content");
  return { ok: true, message: "Saved" };
}

/** Pictures for the picture chooser (editor, site icon, profile picture). */
export async function pickerImages(): Promise<MediaRow[]> {
  await assertAdmin();
  return (await listMedia()).filter((m) => !m.trashed && m.mime.startsWith("image/") && m.path);
}

export async function bulkMedia(ids: number[], action: "trash" | "restore" | "destroy"): Promise<Result> {
  await assertAdmin();
  const sql = db();
  if (action === "trash") await sql`update media set trashed_at = now() where id = any(${ids})`;
  if (action === "restore") await sql`update media set trashed_at = null where id = any(${ids})`;
  if (action === "destroy") {
    const rows = await sql`select id, path, sizes, variants from media where id = any(${ids}) and trashed_at is not null`;
    const kept: string[] = [];
    let gone = 0;
    for (const m of rows) {
      if (!m.path) continue;
      // Never delete a file a post still shows.
      const stem = String(m.path).replace(/\.[^./]+$/, "");
      const [use] = await sql`select count(*)::int as n from posts where content_html like ${"%" + stem + "%"} or featured_media_id = ${m.id}`;
      if (use.n > 0) {
        kept.push(String(m.path).split("/").pop()!);
        continue;
      }
      const files = [m.path, ...Object.values((m.sizes ?? {}) as Record<string, { path: string }>).map((s) => s.path)];
      const variants: string[] = m.variants ?? [];
      const all = [...files, ...variants.flatMap((v) => [`${v}.avif`, `${v}.webp`])].map((p) => `wp-content/uploads/${p}`);
      await del(all);
      await sql`delete from media where id = ${m.id}`;
      gone++;
    }
    updateTag("content");
    if (kept.length) return { ok: gone > 0, message: `${plural(gone, "file")} deleted. Still used in a post, so kept: ${kept.join(", ")}` };
    return { ok: true, message: `${plural(gone, "file")} deleted for good` };
  }
  updateTag("content");
  return { ok: true, message: `${plural(ids.length, "file")} ${action === "trash" ? "moved to the Trash" : "restored"}` };
}

/* ----------------------------------------------------------------------------------------------
 * Comments
 * -------------------------------------------------------------------------------------------- */

export async function bulkComments(ids: number[], action: "show" | "hide" | "trash" | "restore" | "destroy"): Promise<Result> {
  await assertAdmin();
  const sql = db();
  if (action === "show") await sql`update comments set status = 'approved' where id = any(${ids})`;
  if (action === "hide") await sql`update comments set status = 'hidden' where id = any(${ids})`;
  if (action === "trash") await sql`update comments set trashed_at = now() where id = any(${ids})`;
  if (action === "restore") await sql`update comments set trashed_at = null where id = any(${ids})`;
  if (action === "destroy") await sql`delete from comments where id = any(${ids}) and trashed_at is not null`;
  updateTag("content");
  const done = { show: "shown on the site", hide: "hidden from the site", trash: "moved to the Trash", restore: "restored", destroy: "deleted for good" };
  return { ok: true, message: `${plural(ids.length, "comment")} ${done[action]}` };
}

/* ----------------------------------------------------------------------------------------------
 * Milo
 * -------------------------------------------------------------------------------------------- */

export async function saveMiloSettings(s: MiloSettings): Promise<Result> {
  await assertAdmin();
  const hex = /^#[0-9a-f]{6}$/i;
  if (!hex.test(s.headerColor) || !hex.test(s.accentColor)) return fail("Pick the colours from the colour boxes.");
  if (typeof s.enabled !== "boolean") return fail("Something went wrong. Please reload the page.");
  const current = await getMiloSettings();
  const value = { ...current, ...s };
  await db()`insert into settings (key, value) values ('milo', ${JSON.stringify(value)}::jsonb)
             on conflict (key) do update set value = excluded.value`;
  updateTag("milo"); // the chat window on the site
  refresh();
  return { ok: true, message: "Milo's settings are saved" };
}

export async function loadConversation(id: string): Promise<ChatMessage[]> {
  await assertAdmin();
  return getConversation(id);
}

export async function bulkConversations(
  ids: string[],
  action: "archive" | "unarchive" | "trash" | "restore" | "destroy" | "star" | "unstar",
): Promise<Result> {
  await assertAdmin();
  const sql = db();
  if (action === "archive") await sql`update milo_messages set archived = true where conversation_id = any(${ids})`;
  if (action === "unarchive") await sql`update milo_messages set archived = false where conversation_id = any(${ids})`;
  if (action === "trash") await sql`update milo_messages set trashed_at = now() where conversation_id = any(${ids})`;
  if (action === "restore") await sql`update milo_messages set trashed_at = null where conversation_id = any(${ids})`;
  if (action === "destroy") {
    await sql`delete from milo_messages where conversation_id = any(${ids}) and trashed_at is not null`;
    await sql`delete from milo_starred s where conversation_id = any(${ids})
              and not exists (select 1 from milo_messages m where m.conversation_id = s.conversation_id)`;
  }
  if (action === "star") await sql`insert into milo_starred (conversation_id) select unnest(${ids}::text[]) on conflict do nothing`;
  if (action === "unstar") await sql`delete from milo_starred where conversation_id = any(${ids})`;
  refresh();
  const done = {
    archive: "archived",
    unarchive: "back in the inbox",
    trash: "moved to the Trash",
    restore: "restored",
    destroy: "deleted for good",
    star: "starred",
    unstar: "unstarred",
  };
  return { ok: true, message: `${plural(ids.length, "chat")} ${done[action]}` };
}

/* ----------------------------------------------------------------------------------------------
 * Subscribers
 * -------------------------------------------------------------------------------------------- */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function addSubscriber(email: string, name: string): Promise<Result> {
  await assertAdmin();
  const e = email.trim().toLowerCase();
  if (!EMAIL.test(e)) return fail("That doesn't look like an email address.");
  const rows = await db()`insert into subscribers (email, name, source) values (${e}, ${name.trim()}, 'admin')
                          on conflict (email) do nothing returning id`;
  refresh();
  return rows.length ? { ok: true, message: `${e} added` } : fail(`${e} is already on the list.`);
}

export async function importSubscribers(rows: { email: string; name?: string; since?: string }[]): Promise<Result> {
  await assertAdmin();
  const sql = db();
  // A date with no time ("2025-03-01") is read as midday UTC, so it stays the same day in the site's time zone.
  const when = (s?: string) => {
    const v = (s ?? "").trim();
    const t = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v}T12:00:00Z` : v);
    return isNaN(t) ? null : new Date(t).toISOString();
  };
  const good = rows
    .map((r) => ({ email: r.email.trim().toLowerCase(), name: (r.name ?? "").trim(), since: when(r.since) }))
    .filter((r) => EMAIL.test(r.email));
  const skipped = rows.length - good.length;
  if (good.length === 0) return fail("No email addresses found in that file.");
  let added = 0;
  for (let i = 0; i < good.length; i += 200) {
    const chunk = good.slice(i, i + 200);
    const res = await sql.transaction(
      chunk.map(
        (r) => sql`insert into subscribers (email, name, source, subscribed_at) values (${r.email}, ${r.name}, 'jetpack', coalesce(${r.since}::timestamptz, now()))
                   on conflict (email) do nothing returning id`,
      ),
    );
    added += res.filter((x) => (x as unknown[]).length > 0).length;
  }
  refresh();
  const notes = [
    good.length > added && `${good.length - added} already on the list`,
    skipped > 0 && `${skipped} skipped: not an email address`,
  ].filter(Boolean);
  return { ok: true, message: `${plural(added, "subscriber")} added${notes.length ? ` (${notes.join("; ")})` : ""}` };
}

export async function bulkSubscribers(ids: number[], action: "unsubscribe" | "resubscribe" | "trash" | "restore" | "destroy"): Promise<Result> {
  await assertAdmin();
  const sql = db();
  if (action === "unsubscribe") await sql`update subscribers set status = 'unsubscribed' where id = any(${ids})`;
  if (action === "resubscribe") await sql`update subscribers set status = 'active' where id = any(${ids})`;
  if (action === "trash") await sql`update subscribers set trashed_at = now() where id = any(${ids})`;
  if (action === "restore") await sql`update subscribers set trashed_at = null where id = any(${ids})`;
  if (action === "destroy") await sql`delete from subscribers where id = any(${ids}) and trashed_at is not null`;
  refresh();
  const done = { unsubscribe: "unsubscribed", resubscribe: "subscribed again", trash: "moved to the Trash", restore: "restored", destroy: "deleted for good" };
  return { ok: true, message: `${plural(ids.length, "subscriber")} ${done[action]}` };
}

/* ----------------------------------------------------------------------------------------------
 * Settings
 * -------------------------------------------------------------------------------------------- */

async function setSetting(key: string, value: unknown) {
  await db()`insert into settings (key, value) values (${key}, ${JSON.stringify(value)}::jsonb)
             on conflict (key) do update set value = excluded.value`;
}

export async function saveTitle(title: string): Promise<Result> {
  await assertAdmin();
  if (!title.trim()) return fail("The site needs a title.");
  await setSetting("title", title.trim());
  updateTag("content");
  return { ok: true, message: "Title saved" };
}

/** The status (WordPress's "tagline"). */
export async function postStatus(text: string): Promise<Result> {
  await assertAdmin();
  await setSetting("tagline", text.trim());
  await setSetting("statusUpdatedAt", new Date().toISOString());
  updateTag("content");
  return { ok: true, message: text.trim() ? "Status posted" : "Status cleared" };
}

export async function saveSiteIcon(path: string | null): Promise<Result> {
  await assertAdmin();
  await setSetting("siteIcon", path ? `/wp-content/uploads/${path}` : null);
  updateTag("content");
  return { ok: true, message: "Site icon saved" };
}

export async function saveProfile(authorId: number, name: string, avatarPath: string | null): Promise<Result> {
  await assertAdmin();
  if (!name.trim()) return fail("Your name can't be empty.");
  const avatar = avatarPath === null ? undefined : `/wp-content/uploads/${avatarPath}`;
  if (avatar === undefined) await db()`update authors set name = ${name.trim()} where id = ${authorId}`;
  else await db()`update authors set name = ${name.trim()}, avatar = ${avatar} where id = ${authorId}`;
  updateTag("content");
  return { ok: true, message: "Profile saved" };
}

export async function saveMenu(items: MenuItem[]): Promise<Result> {
  await assertAdmin();
  const sql = db();
  const clean = items.filter((i) => i.label.trim() && i.url.startsWith("/"));
  await sql.transaction([
    sql`delete from menu_items`,
    ...clean.map((i, k) => sql`insert into menu_items (position, label, url) values (${k}, ${i.label.trim()}, ${i.url})`),
  ]);
  updateTag("content");
  return { ok: true, message: "Menu saved" };
}

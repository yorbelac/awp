#!/usr/bin/env node
/**
 * Load the site's content (.data/site.json, made by scripts/extract.mjs) into Postgres.
 *
 *   node --env-file=.env.local scripts/import-content.mjs            # empty database only
 *   node --env-file=.env.local scripts/import-content.mjs --replace  # wipe content, import again
 *
 * Creates the tables if needed (scripts/db/schema.sql), then imports everything in one
 * transaction: if anything fails, nothing changes. Without --replace it stops when the database
 * already has posts, so running it again can't overwrite edits made since the first import.
 *
 * Needs DATABASE_URL (the Neon integration puts it in .env.local through `vercel env pull`).
 */
import { neon } from "@neondatabase/serverless";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const replace = process.argv.includes("--replace");
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. Run `vercel env pull .env.local` first.");
  process.exit(1);
}
const sql = neon(url);
const root = process.cwd();
const site = JSON.parse(await readFile(join(root, ".data", "site.json"), "utf8"));

// 1. Tables.
const schema = (await readFile(join(root, "scripts", "db", "schema.sql"), "utf8"))
  .split("\n")
  .filter((l) => !l.trim().startsWith("--"))
  .join("\n");
for (const stmt of schema.split(/;\s*(?:\n|$)/).map((s) => s.trim()).filter(Boolean)) await sql.query(stmt);

// 2. Refuse to overwrite content unless asked.
const [{ n }] = await sql`select count(*)::int as n from posts`;
if (n > 0 && !replace) {
  console.error(`The database already has ${n} posts. Re-run with --replace to wipe and import again.`);
  process.exit(1);
}

// 3. Everything in one transaction.
const q = [];
for (const t of ["post_terms", "comments", "posts", "media", "terms", "authors", "settings", "menu_items", "sidebar_widgets"]) {
  q.push(sql.query(`delete from ${t}`));
}

for (const [key, value] of Object.entries(site.settings)) {
  q.push(sql`insert into settings (key, value) values (${key}, ${JSON.stringify(value)}::jsonb)`);
}

for (const a of site.authors) {
  q.push(sql`insert into authors (id, name, slug, description, avatar)
             values (${a.id}, ${a.name}, ${a.slug}, ${a.description ?? ""}, ${a.avatar ?? ""})`);
}

const termId = { category: new Map(), tag: new Map() };
for (const [taxonomy, list] of [["category", site.categories], ["tag", site.tags]]) {
  for (const t of list) {
    termId[taxonomy].set(t.slug, t.id);
    q.push(sql`insert into terms (id, taxonomy, name, slug, description, parent_id)
               values (${t.id}, ${taxonomy}, ${t.name}, ${t.slug}, ${t.description ?? ""}, ${t.parentId || null})`);
  }
}

const mediaIds = new Set();
for (const m of site.media) {
  mediaIds.add(m.id);
  q.push(sql`insert into media (id, path, mime, title, caption, alt, width, height, sizes, parent_id, date)
             values (${m.id}, ${m.path}, ${m.mime ?? ""}, ${m.title ?? ""}, ${m.caption ?? ""}, ${m.alt ?? ""},
                     ${m.width}, ${m.height}, ${JSON.stringify(m.sizes ?? {})}::jsonb, ${m.parentId || null}, ${m.date})`);
}

let missingTerms = 0;
for (const p of site.posts) {
  const featured = p.featuredMediaId && mediaIds.has(p.featuredMediaId) ? p.featuredMediaId : null;
  q.push(sql`insert into posts (id, type, status, slug, title, title_html, date, modified, author_id, excerpt,
                                comment_status, password_hash, content_raw, content_html, featured_media_id, menu_order)
             values (${p.id}, ${p.type}, ${p.status}, ${p.slug}, ${p.title}, ${p.titleHtml}, ${p.date}, ${p.modified},
                     ${p.authorId}, ${p.excerpt ?? ""}, ${p.commentStatus}, ${p.passwordHash}, ${p.contentRaw},
                     ${p.contentHtml}, ${featured}, ${p.menuOrder ?? 0})`);
  const terms = [...p.categories.map((s) => termId.category.get(s)), ...p.tags.map((s) => termId.tag.get(s))];
  terms.forEach((id, position) => {
    if (id == null) return missingTerms++;
    q.push(sql`insert into post_terms (post_id, term_id, position) values (${p.id}, ${id}, ${position})`);
  });
}

for (const c of site.comments) {
  q.push(sql`insert into comments (id, post_id, parent_id, author, author_url, date, html, avatar)
             values (${c.id}, ${c.postId}, ${c.parentId || null}, ${c.author}, ${c.authorUrl ?? ""}, ${c.date},
                     ${c.html}, ${c.avatar})`);
}

site.menu.forEach((m, i) => q.push(sql`insert into menu_items (position, label, url) values (${i}, ${m.label}, ${m.url})`));
site.sidebar.forEach((w, i) =>
  q.push(sql`insert into sidebar_widgets (position, widget_id, html, raw) values (${i}, ${w.id}, ${w.html}, ${w.raw ?? ""})`),
);

// New rows continue after the imported ids.
for (const t of ["authors", "terms", "media", "posts", "comments"]) {
  q.push(sql.query(`select setval(pg_get_serial_sequence('${t}', 'id'), coalesce((select max(id) from ${t}), 0) + 1, false)`));
}

await sql.transaction(q);

// 4. Check.
const counts = await sql`
  select (select count(*) from posts)::int as posts, (select count(*) from posts where status = 'publish')::int as public,
         (select count(*) from media)::int as media, (select count(*) from comments)::int as comments,
         (select count(*) from terms)::int as terms, (select count(*) from post_terms)::int as post_terms,
         (select count(*) from authors)::int as authors`;
console.log("Imported:", counts[0]);
if (missingTerms) console.warn(`${missingTerms} post terms referred to unknown categories or tags and were skipped.`);

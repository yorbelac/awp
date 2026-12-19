/**
 * Reads the site's public content from Postgres (tables: scripts/db/schema.sql). Only what visitors
 * can see is selected: every byte counts against Neon's monthly transfer allowance, so drafts and
 * private posts stay in the database, and post HTML is read one post at a time (loadPostHtml).
 * Call these only through the cached functions in index.ts.
 */
import { neon } from "@neondatabase/serverless";
import type { SiteSource } from "./types";

// Timestamps come back as the same ISO strings the rest of the code expects: 2025-02-17T21:20:14Z
const iso = (col: string) => `to_char(${col} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')`;

const QUERY = `
select json_build_object(
  -- Milo's settings hold its private instructions: they never go into the site's content.
  'settings', (select coalesce(json_object_agg(key, value), '{}') from settings where key <> 'milo'),
  'authors', (select coalesce(json_agg(json_build_object(
      'id', id, 'name', name, 'slug', slug, 'description', description, 'avatar', avatar) order by id), '[]') from authors),
  'categories', (select coalesce(json_agg(json_build_object(
      'id', id, 'name', name, 'slug', slug, 'description', description, 'parentId', parent_id) order by lower(name), id), '[]')
    from terms where taxonomy = 'category'),
  'tags', (select coalesce(json_agg(json_build_object(
      'id', id, 'name', name, 'slug', slug, 'description', description) order by lower(name), id), '[]')
    from terms where taxonomy = 'tag'),
  'media', (select coalesce(json_agg(json_build_object(
      'id', id, 'path', path, 'mime', mime, 'title', title, 'caption', caption, 'alt', alt, 'width', width, 'height', height,
      'sizes', sizes, 'parentId', parent_id, 'date', ${iso("date")}, 'variants', variants) order by id), '[]') from media),
  'posts', (select coalesce(json_agg(json_build_object(
      'id', p.id, 'type', p.type, 'status', p.status, 'slug', p.slug, 'title', p.title, 'titleHtml', p.title_html,
      'date', ${iso("p.date")}, 'modified', ${iso("p.modified")}, 'authorId', p.author_id, 'excerpt', p.excerpt,
      'commentStatus', p.comment_status, 'passwordHash', p.password_hash, 'contentRaw', p.content_raw,
      'featuredMediaId', p.featured_media_id, 'menuOrder', p.menu_order,
      'categories', (select coalesce(json_agg(t.slug order by pt.position), '[]') from post_terms pt
                      join terms t on t.id = pt.term_id where pt.post_id = p.id and t.taxonomy = 'category'),
      'tags', (select coalesce(json_agg(t.slug order by pt.position), '[]') from post_terms pt
                join terms t on t.id = pt.term_id where pt.post_id = p.id and t.taxonomy = 'tag')
    ) order by p.date desc nulls last, p.id), '[]') from posts p
    where p.trashed_at is null and p.status = 'publish'),
  'comments', (select coalesce(json_agg(json_build_object(
      'id', id, 'postId', post_id, 'parentId', parent_id, 'author', author, 'authorUrl', author_url,
      'date', ${iso("date")}, 'html', html, 'avatar', avatar) order by date, id), '[]') from comments
    where status = 'approved' and trashed_at is null),
  'menu', (select coalesce(json_agg(json_build_object('label', label, 'url', url) order by position), '[]') from menu_items),
  'sidebar', (select coalesce(json_agg(json_build_object('id', widget_id, 'html', html) order by position), '[]')
    from sidebar_widgets)
) as site`;

export async function loadFromDatabase(url: string): Promise<SiteSource> {
  const sql = neon(url);
  const rows = (await sql.query(QUERY)) as { site: SiteSource }[];
  return rows[0].site;
}

/** One public post's HTML. */
export async function loadPostHtml(url: string, id: number): Promise<string> {
  const rows = await neon(url)`
    select content_html from posts where id = ${id} and status = 'publish' and trashed_at is null`;
  return (rows[0]?.content_html as string | undefined) ?? "";
}

/** Block markup of every post visitors can search (not password-protected ones). */
export async function loadSearchText(url: string): Promise<{ id: number; text: string }[]> {
  const rows = await neon(url)`
    select id, content_raw as text from posts
    where status = 'publish' and trashed_at is null and password_hash is null`;
  return rows.map((r) => ({ id: Number(r.id), text: r.text as string }));
}

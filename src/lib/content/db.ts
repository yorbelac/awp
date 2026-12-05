/**
 * Reads the whole site's content from Postgres (tables: scripts/db/schema.sql) in one query,
 * shaped exactly like SiteData. The site is small (dozens of posts), so loading it whole and
 * caching it beats one query per page.
 */
import { neon } from "@neondatabase/serverless";
import type { SiteData } from "./types";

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
      'contentHtml', p.content_html, 'featuredMediaId', p.featured_media_id, 'menuOrder', p.menu_order,
      'categories', (select coalesce(json_agg(t.slug order by pt.position), '[]') from post_terms pt
                      join terms t on t.id = pt.term_id where pt.post_id = p.id and t.taxonomy = 'category'),
      'tags', (select coalesce(json_agg(t.slug order by pt.position), '[]') from post_terms pt
                join terms t on t.id = pt.term_id where pt.post_id = p.id and t.taxonomy = 'tag')
    ) order by p.date desc nulls last, p.id), '[]') from posts p where p.trashed_at is null),
  'comments', (select coalesce(json_agg(json_build_object(
      'id', id, 'postId', post_id, 'parentId', parent_id, 'author', author, 'authorUrl', author_url,
      'date', ${iso("date")}, 'html', html, 'avatar', avatar) order by date, id), '[]') from comments
    where status = 'approved' and trashed_at is null),
  'menu', (select coalesce(json_agg(json_build_object('label', label, 'url', url) order by position), '[]') from menu_items),
  'sidebar', (select coalesce(json_agg(json_build_object('id', widget_id, 'html', html) order by position), '[]')
    from sidebar_widgets)
) as site`;

export async function loadFromDatabase(url: string): Promise<SiteData> {
  const sql = neon(url);
  const rows = (await sql.query(QUERY)) as { site: SiteData }[];
  return rows[0].site;
}

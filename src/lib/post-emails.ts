/**
 * The new-post email: when a post goes live, every active subscriber gets one email with its
 * title, picture and opening words, a link to read it, and their own unsubscribe link. As Jetpack
 * did, pages, hidden posts and password-protected posts are never emailed.
 *
 * Each post is emailed once (table post_emails), and only if it's dated within the last week. If
 * sending fails, saving the post again retries, for 3 days; after that, it's left alone so an old
 * post doesn't arrive out of the blue.
 */
import "server-only";
import { neon } from "@neondatabase/serverless";
import { plain } from "@/lib/admin/data";
import { formatDate, stripAllTags, themeExcerpt } from "@/lib/content/format";
import { button, emailReady, esc, FONT, layout, publicSiteUrl, sender, sendEach, type Email } from "@/lib/email";

const EXCERPT_WORDS = 55;

function db() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set.");
  return neon(url);
}

export const unsubscribeUrl = (site: string, token: string) => `${site}/unsubscribe/?t=${token}`;

export type EmailOutcome = { sent: number } | { error: string } | null;

/**
 * Emails the post to subscribers if it has just gone live and hasn't been emailed yet.
 * Returns null when there was nothing to do.
 */
export async function emailNewPost(postId: number): Promise<EmailOutcome> {
  // Without a key nothing is claimed, so a post that went live where email wasn't set up (this
  // computer without RESEND_API_KEY, say) is still emailed the next time it's saved with it.
  if (!emailReady()) return null;
  const sql = db();
  // Claims the post, so two saves at once can't both send it. Posts dated over a week ago are
  // left alone: an old post shouldn't arrive in inboxes as if it were new.
  const claimed = await sql`
    insert into post_emails (post_id, status)
      select id, 'sending' from posts
      where id = ${postId} and type = 'post' and status = 'publish' and password_hash is null and trashed_at is null
        and coalesce(date, now()) > now() - interval '7 days'
    on conflict (post_id) do update set status = 'sending', error = null, at = now()
      where post_emails.status = 'failed' and post_emails.at > now() - interval '3 days'
    returning post_id`;
  if (claimed.length === 0) return null;

  try {
    const sent = await send(sql, postId);
    await sql`update post_emails set status = 'sent', recipients = ${sent}, at = now() where post_id = ${postId}`;
    return { sent };
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    console.error(`Emailing post ${postId} failed:`, error);
    await sql`update post_emails set status = 'failed', error = ${error.slice(0, 500)}, at = now() where post_id = ${postId}`;
    return { error };
  }
}

async function send(sql: ReturnType<typeof db>, postId: number): Promise<number> {
  const [[post], people, settings] = await Promise.all([
    sql`select p.slug, p.title, p.title_html, p.date, p.excerpt, p.content_html, m.path, m.sizes
        from posts p left join media m on m.id = p.featured_media_id where p.id = ${postId}`,
    sql`select email, token from subscribers where status = 'active' and trashed_at is null order by id`,
    sql`select key, value from settings where key in ('title', 'timezone')`,
  ]);
  if (people.length === 0) return 0;

  const setting = Object.fromEntries(settings.map((r) => [r.key, r.value]));
  const siteTitle: string = setting.title || "Amanda Warrior Princess";
  const site = publicSiteUrl();
  const link = `${site}/${post.slug}/`;
  const title = plain(post.title) || "A new post";
  const date = post.date ? formatDate(new Date(post.date).toISOString(), setting.timezone || "America/Chicago") : "";
  const excerpt = plain(stripAllTags(themeExcerpt({ excerpt: post.excerpt ?? "", contentRaw: post.content_html ?? "" }, EXCERPT_WORDS)))
    .replace(/\s+/g, " ")
    .trim();
  const image = post.path ? imageUrl(site, post.path, post.sizes) : null;

  const emails: Email[] = people.map((p) => {
    const unsubscribe = unsubscribeUrl(site, p.token);
    return {
      to: p.email,
      subject: title,
      html: html({ siteTitle, site, title, date, excerpt, image, link, unsubscribe }),
      text: [title, date, "", excerpt, "", `Read more: ${link}`, "", "--", `You subscribed to new posts on ${siteTitle}.`, `Unsubscribe: ${unsubscribe}`].join("\n"),
      headers: {
        // The "Unsubscribe" button email apps show next to the sender, in one click.
        "List-Unsubscribe": `<${site}/api/unsubscribe/?t=${p.token}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    };
  });
  return sendEach(sender(siteTitle), emails, `post-${postId}`);
}

/** A copy about 600 pixels wide if WordPress made one, else the original. */
function imageUrl(site: string, path: string, sizes: Record<string, { path?: string; width?: number }> | null): string {
  const pick = ["large", "medium_large", "1536x1536"].map((k) => sizes?.[k]).find((s) => s?.path && (s.width ?? 0) >= 600);
  const origin = process.env.MEDIA_ORIGIN || site;
  return `${origin}/wp-content/uploads/${pick?.path ?? path}`;
}

function html(p: {
  siteTitle: string;
  site: string;
  title: string;
  date: string;
  excerpt: string;
  image: string | null;
  link: string;
  unsubscribe: string;
}): string {
  return layout({
    siteTitle: p.siteTitle,
    site: p.site,
    title: p.title,
    preview: p.excerpt,
    body: `${p.image ? `<tr><td><a href="${esc(p.link)}"><img src="${esc(p.image)}" width="600" alt="" style="display:block;width:100%;max-width:600px;height:auto;border:0;"></a></td></tr>` : ""}
  <tr><td style="padding:28px 32px 0;font-family:${FONT};">
    <h1 style="margin:0 0 8px;font-size:28px;line-height:1.25;font-weight:normal;color:#222;"><a href="${esc(p.link)}" style="color:#222;text-decoration:none;">${esc(p.title)}</a></h1>
    ${p.date ? `<p style="margin:0 0 20px;font-size:14px;color:#7a6f69;">${esc(p.date)}</p>` : ""}
    <p style="margin:0 0 28px;font-size:17px;line-height:1.6;color:#333;">${esc(p.excerpt)}</p>
  </td></tr>
  <tr><td style="padding:0 32px 36px;">${button(p.link, "Read more")}</td></tr>`,
    footer: `You're getting this because you subscribed to new posts on ${esc(p.siteTitle)}.<br>
  <a href="${esc(p.unsubscribe)}" style="color:#8c8580;">Unsubscribe</a>`,
  });
}

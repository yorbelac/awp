import Link from "next/link";
import { Picture } from "./picture";
import { cookies } from "next/headers";
import { Suspense, type ReactNode } from "react";
import { unlockPost } from "@/app/(site)/actions";
import {
  countComments,
  getAdjacent,
  getComments,
  getMedia,
  getPostHtml,
  getRelated,
  getSettings,
  getTags,
  type CommentNode,
  type PostEntry,
} from "@/lib/content";
import { displayTitleHtml, formatDate, isoLocal } from "@/lib/content/format";
import { isUnlocked, postpassCookie } from "@/lib/post-password";
import { href, PostMeta } from "./entries";
import { Fa, Line } from "./icons";
import { SubscribeBox, SubscribeModal } from "./subscribe";

function PasswordForm({ post }: { post: PostEntry }) {
  return (
    <form action={unlockPost} className="post-password-form">
      <input type="hidden" name="slug" value={post.slug} />
      <p>This content is password-protected. To view it, please enter the password below.</p>
      <p>
        <label htmlFor={`pwbox-${post.id}`}>
          Password: <input name="post_password" id={`pwbox-${post.id}`} type="password" spellCheck={false} required size={20} />
        </label>{" "}
        <input type="submit" name="Submit" value="Enter" />
      </p>
    </form>
  );
}

async function Unlocked({ post, children, locked }: { post: PostEntry; children: ReactNode; locked: ReactNode }) {
  const jar = await cookies();
  return isUnlocked(post.id, post.passwordHash!, jar.get(postpassCookie(post.id))?.value) ? children : locked;
}

/** Shows `children` only once the visitor has entered the post's password. Unprotected posts render straight through. */
function PasswordGate({ post, children, locked }: { post: PostEntry; children: ReactNode; locked: ReactNode }) {
  if (!post.passwordHash) return children;
  return (
    <Suspense fallback={locked}>
      <Unlocked post={post} locked={locked}>
        {children}
      </Unlocked>
    </Suspense>
  );
}

async function PostText({ id, className }: { id: number; className: string }) {
  return <div className={className} dangerouslySetInnerHTML={{ __html: await getPostHtml(id) }} />;
}

async function CommentList({ nodes, depth, tz }: { nodes: CommentNode[]; depth: number; tz: string }) {
  return nodes.map((c, i) => (
    <li key={c.id} id={`comment-${c.id}`} className="comment-container">
      <article className={`comment ${i % 2 ? "odd alt" : "even"} depth-${depth} comment-body`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img alt="" src={c.avatar ?? ""} className="avatar avatar-150 photo" height={150} width={150} decoding="async" loading="lazy" />
        <div className="comment-content">
          <div className="comment-author">
            <span className="comment-link">
              {c.authorUrl ? (
                <a href={c.authorUrl} className="url" rel="ugc">
                  {c.author}
                </a>
              ) : (
                c.author
              )}{" "}
            </span>
            <span className="comment-meta commentmetadata">{c.date && <span className="comment-date">{formatDate(c.date, tz)}</span>}</span>
          </div>
          <div className="clr" />
          <div className="comment-entry">
            <div className="comment-content" dangerouslySetInnerHTML={{ __html: c.html }} />
          </div>
        </div>
      </article>
      {c.children.length > 0 && (
        <ol className="children">
          <CommentList nodes={c.children} depth={depth + 1} tz={tz} />
        </ol>
      )}
    </li>
  ));
}

/** Existing comments, read-only (no reply links, no form), as the theme shows a post with comments closed. */
async function Comments({ post }: { post: PostEntry }) {
  const [tree, count, settings] = await Promise.all([getComments(post.id), countComments(post.id), getSettings()]);
  if (count === 0) return null;
  const title = count === 1 ? "This Post Has One Comment" : `This Post Has ${count} Comments`;
  return (
    <section id="comments" className="comments-area clr has-comments" aria-label="Comments">
      <h3 className="theme-heading comments-title">
        <span className="text">{title}</span>
      </h3>
      <ol className="comment-list">
        <CommentList nodes={tree} depth={1} tz={settings.timezone} />
      </ol>
      <p className="no-comments">Comments are closed.</p>
    </section>
  );
}

async function PostNav({ post }: { post: PostEntry }) {
  const { previous, next } = await getAdjacent(post);
  if (!previous && !next) return null;
  const t = (p: { titleHtml: string; isProtected: boolean }) =>
    displayTitleHtml({ titleHtml: p.titleHtml, passwordHash: p.isProtected ? "y" : null });
  return (
    <nav className="navigation post-navigation" aria-label="Read more articles">
      <h2 className="screen-reader-text">Read more articles</h2>
      <div className="nav-links">
        {previous && (
          <div className="nav-previous">
            <Link href={href(previous.slug)} rel="prev">
              <span className="title">
                <Fa name="long-arrow-left" /> Previous Post
              </span>
              <span className="post-title" dangerouslySetInnerHTML={{ __html: t(previous) }} />
            </Link>
          </div>
        )}
        {next && (
          <div className="nav-next">
            <Link href={href(next.slug)} rel="next">
              <span className="title">
                <Fa name="long-arrow-right" /> Next Post
              </span>
              <span className="post-title" dangerouslySetInnerHTML={{ __html: t(next) }} />
            </Link>
          </div>
        )}
      </div>
    </nav>
  );
}

async function Related({ post }: { post: PostEntry }) {
  const [related, settings] = await Promise.all([getRelated(post), getSettings()]);
  if (!related.length) return null;
  return (
    <section id="related-posts" className="clr" aria-label="Related posts">
      <h3 className="theme-heading related-posts-title">
        <span className="text">You Might Also Like</span>
      </h3>
      <div className="oceanwp-row clr">
        {related.map((r, i) => (
          <article key={r.slug} className={`related-post clr col span_1_of_3 col-${i + 1} entry`}>
            <h3 className="related-post-title">
              <Link
                href={href(r.slug)}
                rel="bookmark"
                dangerouslySetInnerHTML={{ __html: displayTitleHtml({ titleHtml: r.titleHtml, passwordHash: r.isProtected ? "y" : null }) }}
              />
            </h3>
            {r.date && (
              <time className="published" dateTime={isoLocal(r.date, settings.timezone)}>
                <Line name="clock" />
                {formatDate(r.date, settings.timezone)}
              </time>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

/** A single blog post, laid out like the theme's single post template. */
export async function SinglePost({ post }: { post: PostEntry }) {
  const [media, tags, commentCount, settings] = await Promise.all([
    getMedia(post.featuredMediaId),
    getTags(),
    countComments(post.id),
    getSettings(),
  ]);
  const postTags = tags.filter((t) => post.tags.includes(t.slug)); // by name, as WordPress lists them
  return (
    <article id={`post-${post.id}`}>
      {media?.path && (
        <div className="thumbnail">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <Picture media={media} path={media.path}>
<img
            fetchPriority="high"
            width={media.width ?? undefined}
            height={media.height ?? undefined}
            src={`/wp-content/uploads/${media.path}`}
            className="attachment-full size-full wp-post-image"
            alt={media.alt || `You are currently viewing ${post.title}`}
            decoding="async"
          />
</Picture>
        </div>
      )}
      <header className="entry-header clr">
        <h2 className="single-post-title entry-title" dangerouslySetInnerHTML={{ __html: displayTitleHtml(post) }} />
      </header>
      <PostMeta
        variant="ospm"
        post={{
          slug: post.slug,
          authorId: post.authorId,
          date: post.date,
          categories: post.categories,
          commentCount,
          commentStatus: post.commentStatus,
          isProtected: !!post.passwordHash,
        }}
      />
      <PasswordGate
        post={post}
        locked={
          <div className="entry-content clr">
            <PasswordForm post={post} />
          </div>
        }
      >
        <PostText id={post.id} className="entry-content clr" />
      </PasswordGate>
      {/* Jetpack added these to every post on the WordPress site. */}
      <div className="entry-content clr">
        <SubscribeBox siteTitle={settings.title} />
      </div>
      <SubscribeModal siteTitle={settings.title} />
      {postTags.length > 0 && (
        <div className="post-tags clr">
          <span className="owp-tag-texts">Tags</span>:{" "}
          {postTags.map((t, i) => (
            <span key={t.slug}>
              {i > 0 && ", "}
              <Link href={`/tag/${t.slug}/`} rel="tag">
                {t.name}
              </Link>
            </span>
          ))}
        </div>
      )}
      <PostNav post={post} />
      <Related post={post} />
      <PasswordGate post={post} locked={null}>
        <Comments post={post} />
      </PasswordGate>
    </article>
  );
}

/** A WordPress page (no title on this site: the theme's page header is turned off). */
export async function SinglePage({ post }: { post: PostEntry }) {
  return (
    <article className="single-page-article clr">
      <PasswordGate
        post={post}
        locked={
          <div className="entry clr">
            <PasswordForm post={post} />
          </div>
        }
      >
        <PostText id={post.id} className="entry clr" />
      </PasswordGate>
      <PasswordGate post={post} locked={null}>
        <Comments post={post} />
      </PasswordGate>
    </article>
  );
}

import Link from "next/link";
import { Picture } from "./picture";
import { Fragment } from "react";
import { commentsLabel, getAuthors, getCategories, getCategoryPath, getMedia, getSettings, type PostSummary } from "@/lib/content";
import { displayTitleHtml, formatDate, isoLocal } from "@/lib/content/format";
import { Fa, Line } from "./icons";

/** WordPress slugs are already URL-safe (non-ASCII ones are stored percent-encoded). */
export const href = (slug: string) => `/${slug}/`;

/** "Post author / published / category / comments" line under a title. */
export async function PostMeta({
  post,
  variant,
}: {
  post: Pick<PostSummary, "slug" | "authorId" | "date" | "categories" | "commentCount" | "commentStatus" | "isProtected">;
  variant: "obem" | "ospm";
}) {
  const [settings, authors, categories] = await Promise.all([getSettings(), getAuthors(), getCategories()]);
  const author = authors.find((a) => a.id === post.authorId);
  // Listed by name, as WordPress does (the term lists are already sorted by name).
  const cats = categories.filter((c) => post.categories.includes(c.slug));
  const catPaths = await Promise.all(cats.map((c) => getCategoryPath(c.slug)));
  const showComments = !post.isProtected && (post.commentStatus === "open" || post.commentCount > 0);

  return (
    <ul className={`meta ${variant}-default clr`} aria-label={variant === "obem" ? "Post details:" : undefined}>
      {author && (
        <li className="meta-author">
          <span className="screen-reader-text">Post author:</span>
          <Line name="user" />
          <Link href={`/author/${author.slug}/`} rel="author">
            <span>{author.name}</span>
          </Link>
        </li>
      )}
      {post.date && (
        <li className="meta-date">
          <span className="screen-reader-text">Post published:</span>
          <Line name="clock" />{" "}
          <time className="meta-date published" dateTime={isoLocal(post.date, settings.timezone)}>
            {formatDate(post.date, settings.timezone)}
          </time>
        </li>
      )}
      {cats.length > 0 && (
        <li className="meta-cat">
          <span className="screen-reader-text">Post category:</span>
          <Line name="folder" />
          {/* The theme writes " / " between categories on a single post and "/" in lists. */}
          {cats.map((c, i) => (
            <Fragment key={c.slug}>
              {i > 0 &&
                (variant === "ospm" ? (
                  <>
                    {" "}
                    <span className="owp-sep">/</span>{" "}
                  </>
                ) : (
                  <span className="owp-sep" aria-hidden="true">
                    /
                  </span>
                ))}
              <Link href={`/category/${catPaths[i].join("/")}/`} rel="category tag">
                {c.name}
              </Link>
            </Fragment>
          ))}
        </li>
      )}
      {showComments && (
        <li className="meta-comments">
          <span className="screen-reader-text">Post comments:</span>
          <Line name="bubble" />
          <Link href={`${href(post.slug)}#comments`} className="comments-link">
            {commentsLabel(post.commentCount)}
          </Link>
        </li>
      )}
    </ul>
  );
}

/** One post in the blog list ("large entry" style). */
async function BlogEntry({ post, featured = false }: { post: PostSummary; featured?: boolean }) {
  const media = await getMedia(post.featuredMediaId);
  const title = displayTitleHtml({ titleHtml: post.titleHtml, passwordHash: post.isProtected ? "y" : null });
  const img = media?.path ? { path: media.path, width: media.width, height: media.height } : null;
  return (
    <article
      id={`post-${post.id}`}
      className={`blog-entry clr ${featured ? "featured-story " : ""}${img ? "" : "no-featured-image "}large-entry post-${post.id} post type-post status-publish format-standard${post.isProtected ? " post-password-required" : ""}${img ? " has-post-thumbnail" : ""} hentry entry${img ? " has-media" : ""}`}
    >
      <div className="blog-entry-inner clr">
        {img && (
          <div className="thumbnail">
            <Link href={href(post.slug)} className="thumbnail-link">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <Picture media={media} path={img.path}>
<img
                src={`/wp-content/uploads/${img.path}`}
                width={img.width ?? undefined}
                height={img.height ?? undefined}
                className="attachment-full size-full wp-post-image"
                alt={media?.alt || `Read more about the article ${post.title}`}
                decoding="async"
              />
</Picture>
              <span className="overlay" />
            </Link>
          </div>
        )}
        <header className="blog-entry-header clr">
          {featured && <p className="featured-story-label">Featured story</p>}
          <h2 className="blog-entry-title entry-title">
            <Link href={href(post.slug)} rel="bookmark" dangerouslySetInnerHTML={{ __html: title }} />
          </h2>
        </header>
        <PostMeta post={post} variant="obem" />
        <div className="blog-entry-summary clr">
          {post.isProtected ? (
            <p>There is no excerpt because this is a protected post.</p>
          ) : (
            <p dangerouslySetInnerHTML={{ __html: post.excerptHtml }} />
          )}
        </div>
        <div className="blog-entry-readmore clr">
          <Link href={href(post.slug)}>
            {featured ? "Read the story" : "Continue Reading"}
            <span className="screen-reader-text" dangerouslySetInnerHTML={{ __html: title }} />
            <Fa name="angle-right" />
          </Link>
        </div>
      </div>
    </article>
  );
}

export function BlogEntries({ posts, featured }: { posts: PostSummary[]; featured?: PostSummary | null }) {
  return (
    <div id="blog-entries" className="entries clr tablet-col tablet-2-col mobile-col mobile-1-col">
      {featured && <BlogEntry post={featured} featured />}
      {posts.filter((post) => post.id !== featured?.id).map((post) => (
        <BlogEntry key={post.id} post={post} />
      ))}
    </div>
  );
}

/** One search result: small thumbnail, title, excerpt. */
async function SearchEntry({ post }: { post: PostSummary }) {
  const media = await getMedia(post.featuredMediaId);
  const thumb = media?.sizes.thumbnail;
  const title = displayTitleHtml({ titleHtml: post.titleHtml, passwordHash: post.isProtected ? "y" : null });
  return (
    <article
      id={`post-${post.id}`}
      className={`post-${post.id} ${post.type} type-${post.type} status-publish${thumb ? " has-post-thumbnail" : ""} hentry entry${thumb ? " has-media" : ""}`}
    >
      <div className="search-entry-inner clr">
        {thumb && (
          <div className="thumbnail">
            <Link href={href(post.slug)} className="thumbnail-link">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <Picture media={media} path={thumb.path}>
<img
                width={thumb.width}
                height={thumb.height}
                src={`/wp-content/uploads/${thumb.path}`}
                className="attachment-thumbnail size-thumbnail wp-post-image"
                alt={media?.alt || ""}
                decoding="async"
              />
</Picture>
            </Link>
          </div>
        )}
        <div className="search-entry-content clr">
          <header className="search-entry-header clr">
            <h2 className="search-entry-title entry-title">
              <Link href={href(post.slug)} rel="bookmark" dangerouslySetInnerHTML={{ __html: title }} />
            </h2>
          </header>
          <div className="search-entry-summary clr">
            {post.isProtected ? (
              <p>There is no excerpt because this is a protected post.</p>
            ) : (
              <p dangerouslySetInnerHTML={{ __html: post.excerptHtml }} />
            )}
          </div>
          <div className="search-entry-readmore clr">
            <Link href={href(post.slug)}>Continue Reading</Link>
            <span className="screen-reader-text" dangerouslySetInnerHTML={{ __html: title }} />
          </div>
        </div>
      </div>
    </article>
  );
}

export function SearchEntries({ posts }: { posts: PostSummary[] }) {
  return (
    <>
      {posts.map((p) => (
        <SearchEntry key={p.id} post={p} />
      ))}
    </>
  );
}

/**
 * WordPress paginate_links() as the theme calls it (mid_size 3, end_size 1, list markup).
 * `base` is the archive root ("/", "/category/personal/"); `query` keeps "?s=…" on search pages.
 */
export function Pagination({ current, total, base, query = "" }: { current: number; total: number; base: string; query?: string }) {
  if (total <= 1) return null;
  const url = (n: number) => (n === 1 ? base : `${base}page/${n}/`) + query;
  const items: React.ReactNode[] = [];
  if (current > 1) {
    items.push(
      <li key="prev">
        <Link className="prev page-numbers" href={url(current - 1)}>
          <span className="screen-reader-text">Go to the previous page</span>
          <Fa name="angle-left" />
        </Link>
      </li>,
    );
  }
  let dots = false;
  for (let n = 1; n <= total; n++) {
    if (n === current) {
      items.push(
        <li key={n}>
          <span aria-current="page" className="page-numbers current">
            {n}
          </span>
        </li>,
      );
      dots = true;
    } else if (n <= 1 || (n >= current - 3 && n <= current + 3) || n > total - 1) {
      items.push(
        <li key={n}>
          <Link className="page-numbers" href={url(n)}>
            {n}
          </Link>
        </li>,
      );
      dots = true;
    } else if (dots) {
      items.push(
        <li key={`dots${n}`}>
          <span className="page-numbers dots">&hellip;</span>
        </li>,
      );
      dots = false;
    }
  }
  if (current < total) {
    items.push(
      <li key="next">
        <Link className="next page-numbers" href={url(current + 1)}>
          <span className="screen-reader-text">Go to the next page</span>
          <Fa name="angle-right" />
        </Link>
      </li>,
    );
  }
  return (
    <div className="oceanwp-pagination clr">
      <ul className="page-numbers">{items}</ul>
    </div>
  );
}

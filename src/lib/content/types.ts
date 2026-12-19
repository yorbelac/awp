/** Content model, carried over from WordPress. Shape matches .data/site.json (scripts/extract.mjs). */

export type PostStatus = "publish" | "private" | "draft";

export type Post = {
  id: number;
  type: "post" | "page";
  status: PostStatus;
  slug: string;
  title: string;
  /** Title as WordPress displayed it (curly quotes, entities). Trusted HTML. */
  titleHtml: string;
  /** ISO timestamp (UTC). Null only for drafts that were never dated. */
  date: string | null;
  modified: string | null;
  authorId: number;
  /** Hand-written excerpt, if any. Usually empty: the theme then trims the content. */
  excerpt: string;
  commentStatus: "open" | "closed";
  /** scrypt hash of the post password, or null when the post isn't password-protected. */
  passwordHash: string | null;
  /** Original WordPress block markup, kept for future editing tools. */
  contentRaw: string;
  /** HTML as visitors see it. Trusted: written by the site owner. */
  contentHtml: string;
  categories: string[];
  tags: string[];
  featuredMediaId: number | null;
  menuOrder: number;
};

/** A post without its text, as kept in the site index (loadSite). */
export type PostEntry = Omit<Post, "contentRaw" | "contentHtml"> & {
  /** Excerpt HTML; empty for password-protected posts. */
  excerptHtml: string;
};

export type Term = { id: number; name: string; slug: string; description: string; parentId?: number | null };

export type Author = { id: number; name: string; slug: string; description: string; avatar: string };

export type MediaSize = { path: string; width: number; height: number };

export type Media = {
  id: number;
  /** Relative to /wp-content/uploads/ */
  path: string | null;
  mime: string;
  title: string;
  caption: string;
  alt: string;
  width: number | null;
  height: number | null;
  sizes: Record<string, MediaSize>;
  parentId: number | null;
  date: string | null;
  /** Files (path or a size's path) that also exist as <file>.avif and <file>.webp. */
  variants?: string[];
};

export type Comment = {
  id: number;
  postId: number;
  parentId: number | null;
  author: string;
  authorUrl: string;
  date: string | null;
  html: string;
  avatar: string | null;
};

export type CommentNode = Comment & { children: CommentNode[] };

export type Settings = {
  title: string;
  tagline: string;
  postsPerPage: number;
  timezone: string;
  /** 0 = Sunday, 1 = Monday */
  startOfWeek: number;
  excerptLength: number;
  topBar: string;
  footer: string;
  siteIcon: string | null;
};

export type MenuItem = { label: string; url: string };

export type SidebarWidget = { id: string; html: string };

export type SiteData = {
  settings: Settings;
  authors: Author[];
  categories: Term[];
  tags: Term[];
  media: Media[];
  posts: Post[];
  comments: Comment[];
  menu: MenuItem[];
  sidebar: SidebarWidget[];
  wpExcerpts?: Record<string, string | null>;
};

/** What the database returns for the site index: public posts, without their HTML. */
export type SiteSource = Omit<SiteData, "posts" | "wpExcerpts"> & { posts: Omit<Post, "contentHtml">[] };

/** Everything needed to list and link posts, without the posts' text. */
export type SiteIndex = Omit<SiteSource, "posts"> & { posts: PostEntry[] };

/** A filter for lists of posts: the blog, archives and search. */
export type PostQuery = {
  category?: string;
  tag?: string;
  author?: string;
  year?: number;
  month?: number;
  day?: number;
  search?: string;
};

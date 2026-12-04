import { notFound } from "next/navigation";
import { listPosts, type PostQuery } from "@/lib/content";
import { BlogEntries, Pagination, SearchEntries } from "./entries";
import { SiteFrame } from "./frame";

/** Parses a /page/N/ segment. Page 1 lives at the archive root, so "1" is not a valid page segment. */
export function pageNumber(n: string | undefined): number {
  if (n === undefined) return 1;
  const v = Number(n);
  if (!/^\d+$/.test(n) || v < 2) notFound();
  return v;
}

/**
 * Any list of posts: the blog, category/tag/author/date archives and search results.
 * `base` is the archive's first-page URL, used for page links.
 */
export async function Archive({
  query,
  page,
  base,
  kind,
  calendarMonth,
}: {
  query: PostQuery;
  page: number;
  base: string;
  kind: string;
  calendarMonth?: { year: number; month: number };
}) {
  const { posts, pages } = await listPosts(query, page);
  if (page > pages) notFound();
  const isSearch = query.search !== undefined;
  const qs = isSearch ? `?s=${encodeURIComponent(query.search!)}` : "";

  return (
    <SiteFrame kind={kind} calendarMonth={calendarMonth}>
      {posts.length === 0 ? <NothingFound query={query} /> : isSearch ? <SearchEntries posts={posts} /> : <BlogEntries posts={posts} />}
      <Pagination current={page} total={pages} base={base} query={qs} />
    </SiteFrame>
  );
}

/** The theme's "none" template (partials/none.php). */
function NothingFound({ query }: { query: PostQuery }) {
  const text =
    query.search !== undefined
      ? "Sorry, but nothing matched your search terms. Please try again with different keywords."
      : query.category
        ? "There aren't any posts currently published in this category."
        : query.tag
          ? "There aren't any posts currently published under this tag."
          : "It seems we can’t find what you’re looking for.";
  return (
    <div className="page-content">
      <p>{text}</p>
    </div>
  );
}

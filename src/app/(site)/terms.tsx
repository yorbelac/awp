import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Archive } from "@/components/site/archive";
import { getAuthorBySlug, getCategories, getCategoryPath, getTags } from "@/lib/content";

const paged = (t: string, page: number): Metadata => ({ title: page > 1 ? `${t} – Page ${page}` : t });

/** /category/parent/child/ (+ /page/N/). The path must match the category's real parents, as in WordPress. */
export function splitCategoryPath(path: string[]) {
  const i = path.indexOf("page");
  if (i === -1) return { slugs: path, n: undefined };
  if (i !== path.length - 2) notFound();
  return { slugs: path.slice(0, i), n: path[i + 1] };
}

async function findCategory(slugs: string[]) {
  const slug = slugs.at(-1);
  const cat = slug ? (await getCategories()).find((c) => c.slug === slug) : undefined;
  if (!cat) return null;
  const real = await getCategoryPath(cat.slug);
  return real.join("/") === slugs.join("/") ? cat : null;
}

export async function CategoryArchive({ slugs, page }: { slugs: string[]; page: number }) {
  const cat = await findCategory(slugs);
  if (!cat) notFound();
  return (
    <Archive
      query={{ category: cat.slug }}
      page={page}
      base={`/category/${slugs.join("/")}/`}
      kind={`archive category category-${cat.slug}`}
    />
  );
}

export async function categoryTitle(slugs: string[], page: number) {
  const cat = await findCategory(slugs);
  return cat ? paged(cat.name, page) : {};
}

export async function TagArchive({ slug, page }: { slug: string; page: number }) {
  const tag = (await getTags()).find((t) => t.slug === slug);
  if (!tag) notFound();
  return <Archive query={{ tag: tag.slug }} page={page} base={`/tag/${tag.slug}/`} kind={`archive tag tag-${tag.slug}`} />;
}

export async function tagTitle(slug: string, page: number) {
  const tag = (await getTags()).find((t) => t.slug === slug);
  return tag ? paged(tag.name, page) : {};
}

export async function AuthorArchive({ slug, page }: { slug: string; page: number }) {
  const author = await getAuthorBySlug(slug);
  if (!author) notFound();
  return (
    <Archive query={{ author: author.slug }} page={page} base={`/author/${author.slug}/`} kind={`archive author author-${author.slug}`} />
  );
}

export async function authorTitle(slug: string, page: number) {
  const author = await getAuthorBySlug(slug);
  return author ? paged(author.name, page) : {};
}

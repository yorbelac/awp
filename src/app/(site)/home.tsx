import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Archive } from "@/components/site/archive";

type Search = Promise<Record<string, string | string[] | undefined>>;

const searchTerm = (sp: Record<string, string | string[] | undefined>) => {
  const s = sp.s;
  return typeof s === "string" ? s : Array.isArray(s) ? s[0] : undefined;
};

/**
 * Search results. WordPress serves search at the root (/?s=words, /page/2/?s=words); next.config.ts
 * sends those addresses to /search/, so the front page itself never waits on the query string and
 * can be served ready-made.
 */
export async function SearchResults({ searchParams, page }: { searchParams: Search; page: number }) {
  const s = searchTerm(await searchParams);
  if (s === undefined) notFound();
  return <Archive query={{ search: s }} page={page} base="/" kind="search search-results" />;
}

/** The blog's front page and its older pages. */
export function Blog({ page }: { page: number }) {
  return (
    <Archive
      query={{}}
      page={page}
      base="/"
      kind={page === 1 ? "blog home" : "blog"}
      featuredSlug={page === 1 ? "where-the-lanterns-still-burn" : undefined}
    />
  );
}

const pageSuffix = (page: number) => (page > 1 ? ` – Page ${page}` : "");

export async function searchMetadata(searchParams: Search, page: number): Promise<Metadata> {
  const s = searchTerm(await searchParams);
  if (s === undefined) return { title: "Page not found" };
  return { title: `Search Results for “${s}”${pageSuffix(page)}`, robots: { index: false, follow: true } };
}

export function blogMetadata(page: number): Metadata {
  return page > 1 ? { title: { absolute: `Amanda Warrior Princess${pageSuffix(page)}` } } : {};
}

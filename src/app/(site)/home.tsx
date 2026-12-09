import type { Metadata } from "next";
import { Archive } from "@/components/site/archive";

type Search = Promise<Record<string, string | string[] | undefined>>;

const searchTerm = (sp: Record<string, string | string[] | undefined>) => {
  const s = sp.s;
  return typeof s === "string" ? s : Array.isArray(s) ? s[0] : undefined;
};

/** The blog's front page, or search results when the URL has ?s= (WordPress serves search at the root). */
export async function HomeOrSearch({ searchParams, page }: { searchParams: Search; page: number }) {
  const s = searchTerm(await searchParams);
  if (s !== undefined) {
    return <Archive query={{ search: s }} page={page} base="/" kind="search search-results" />;
  }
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

export async function homeMetadata(searchParams: Search, page: number): Promise<Metadata> {
  const s = searchTerm(await searchParams);
  const suffix = page > 1 ? ` – Page ${page}` : "";
  if (s !== undefined) return { title: `Search Results for “${s}”${suffix}`, robots: { index: false, follow: true } };
  return page > 1 ? { title: { absolute: `Amanda Warrior Princess${suffix}` } } : {};
}

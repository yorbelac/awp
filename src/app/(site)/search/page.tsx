import { Suspense } from "react";
import { SearchResults, searchMetadata } from "../home";

/** Shown at /?s=words (see the rewrites in next.config.ts). */
export function generateMetadata({ searchParams }: PageProps<"/search">) {
  return searchMetadata(searchParams, 1);
}

export default function Search({ searchParams }: PageProps<"/search">) {
  return (
    <Suspense>
      <SearchResults searchParams={searchParams} page={1} />
    </Suspense>
  );
}

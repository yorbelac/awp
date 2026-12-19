import { Suspense } from "react";
import { pageNumber } from "@/components/site/archive";
import { SearchResults, searchMetadata } from "../../../home";

type P = PageProps<"/search/page/[n]">;

/** Shown at /page/N/?s=words (see the rewrites in next.config.ts). */
export async function generateMetadata({ params, searchParams }: P) {
  return searchMetadata(searchParams, pageNumber((await params).n));
}

async function Paged({ params, searchParams }: P) {
  return <SearchResults searchParams={searchParams} page={pageNumber((await params).n)} />;
}

export default function Page(props: P) {
  return (
    <Suspense>
      <Paged {...props} />
    </Suspense>
  );
}

import { Suspense } from "react";
import { pageNumber } from "@/components/site/archive";
import { AuthorArchive, authorTitle } from "../../../../terms";

type P = PageProps<"/author/[slug]/page/[n]">;

export async function generateMetadata({ params }: P) {
  const { slug, n } = await params;
  return authorTitle(slug, pageNumber(n));
}

async function Inner({ params }: Pick<P, "params">) {
  const { slug, n } = await params;
  return <AuthorArchive slug={slug} page={pageNumber(n)} />;
}

export default function Page({ params }: P) {
  return (
    <Suspense>
      <Inner params={params} />
    </Suspense>
  );
}

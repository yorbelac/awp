import { Suspense } from "react";
import { pageNumber } from "@/components/site/archive";
import { TagArchive, tagTitle } from "../../../../terms";

type P = PageProps<"/tag/[slug]/page/[n]">;

export async function generateMetadata({ params }: P) {
  const { slug, n } = await params;
  return tagTitle(slug, pageNumber(n));
}

async function Inner({ params }: Pick<P, "params">) {
  const { slug, n } = await params;
  return <TagArchive slug={slug} page={pageNumber(n)} />;
}

export default function Page({ params }: P) {
  return (
    <Suspense>
      <Inner params={params} />
    </Suspense>
  );
}

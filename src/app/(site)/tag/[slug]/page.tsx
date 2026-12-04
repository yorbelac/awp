import { Suspense } from "react";
import { TagArchive, tagTitle } from "../../terms";

type P = PageProps<"/tag/[slug]">;

export async function generateMetadata({ params }: P) {
  return tagTitle((await params).slug, 1);
}

async function Inner({ params }: Pick<P, "params">) {
  return <TagArchive slug={(await params).slug} page={1} />;
}

export default function Page({ params }: P) {
  return (
    <Suspense>
      <Inner params={params} />
    </Suspense>
  );
}

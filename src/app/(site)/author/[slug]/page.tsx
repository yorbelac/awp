import { Suspense } from "react";
import { AuthorArchive, authorTitle } from "../../terms";

type P = PageProps<"/author/[slug]">;

export async function generateMetadata({ params }: P) {
  return authorTitle((await params).slug, 1);
}

async function Inner({ params }: Pick<P, "params">) {
  return <AuthorArchive slug={(await params).slug} page={1} />;
}

export default function Page({ params }: P) {
  return (
    <Suspense>
      <Inner params={params} />
    </Suspense>
  );
}

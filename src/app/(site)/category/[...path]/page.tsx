import { Suspense } from "react";
import { pageNumber } from "@/components/site/archive";
import { CategoryArchive, categoryTitle, splitCategoryPath } from "../../terms";

type P = PageProps<"/category/[...path]">;

export async function generateMetadata({ params }: P) {
  const { slugs, n } = splitCategoryPath((await params).path);
  return categoryTitle(slugs, pageNumber(n));
}

async function Inner({ params }: Pick<P, "params">) {
  const { slugs, n } = splitCategoryPath((await params).path);
  return <CategoryArchive slugs={slugs} page={pageNumber(n)} />;
}

export default function Page({ params }: P) {
  return (
    <Suspense>
      <Inner params={params} />
    </Suspense>
  );
}

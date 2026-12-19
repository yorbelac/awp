import { Suspense } from "react";
import { pageNumber } from "@/components/site/archive";
import { Blog, blogMetadata } from "../../home";

type P = PageProps<"/page/[n]">;

export async function generateMetadata({ params }: P) {
  return blogMetadata(pageNumber((await params).n));
}

async function Paged({ params }: Pick<P, "params">) {
  return <Blog page={pageNumber((await params).n)} />;
}

export default function Page({ params }: P) {
  return (
    <Suspense>
      <Paged params={params} />
    </Suspense>
  );
}

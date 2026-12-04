import { Suspense } from "react";
import { pageNumber } from "@/components/site/archive";
import { HomeOrSearch, homeMetadata } from "../../home";

export async function generateMetadata({ params, searchParams }: PageProps<"/page/[n]">) {
  return homeMetadata(searchParams, pageNumber((await params).n));
}

async function Paged({ params, searchParams }: PageProps<"/page/[n]">) {
  return <HomeOrSearch searchParams={searchParams} page={pageNumber((await params).n)} />;
}

export default function Page(props: PageProps<"/page/[n]">) {
  return (
    <Suspense>
      <Paged {...props} />
    </Suspense>
  );
}

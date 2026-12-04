import { Suspense } from "react";
import { HomeOrSearch, homeMetadata } from "./home";

export function generateMetadata({ searchParams }: PageProps<"/">) {
  return homeMetadata(searchParams, 1);
}

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <Suspense>
      <HomeOrSearch searchParams={searchParams} page={1} />
    </Suspense>
  );
}

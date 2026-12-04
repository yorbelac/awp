import { Suspense } from "react";
import { pageNumber } from "@/components/site/archive";
import { DateArchive, dateTitle } from "../../../../../dates";

type P = PageProps<"/[slug]/[month]/[day]/page/[n]">;

export async function generateMetadata({ params }: P) {
  const { slug, month, day, n } = await params;
  return dateTitle(slug, month, day, pageNumber(n));
}

async function Inner({ params }: Pick<P, "params">) {
  const { slug, month, day, n } = await params;
  return <DateArchive y={slug} m={month} d={day} page={pageNumber(n)} />;
}

export default function Page({ params }: P) {
  return (
    <Suspense>
      <Inner params={params} />
    </Suspense>
  );
}

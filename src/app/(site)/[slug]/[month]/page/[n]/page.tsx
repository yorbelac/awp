import { Suspense } from "react";
import { pageNumber } from "@/components/site/archive";
import { DateArchive, dateTitle } from "../../../../dates";

type P = PageProps<"/[slug]/[month]/page/[n]">;

export async function generateMetadata({ params }: P) {
  const { slug, month, n } = await params;
  return dateTitle(slug, month, undefined, pageNumber(n));
}

async function Inner({ params }: Pick<P, "params">) {
  const { slug, month, n } = await params;
  return <DateArchive y={slug} m={month} page={pageNumber(n)} />;
}

export default function Page({ params }: P) {
  return (
    <Suspense>
      <Inner params={params} />
    </Suspense>
  );
}

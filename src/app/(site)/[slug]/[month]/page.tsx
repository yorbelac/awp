import { Suspense } from "react";
import { DateArchive, dateTitle } from "../../dates";

type P = PageProps<"/[slug]/[month]">;

export async function generateMetadata({ params }: P) {
  const { slug, month } = await params;
  return dateTitle(slug, month);
}

async function Inner({ params }: Pick<P, "params">) {
  const { slug, month } = await params;
  return <DateArchive y={slug} m={month} page={1} />;
}

export default function Page({ params }: P) {
  return (
    <Suspense>
      <Inner params={params} />
    </Suspense>
  );
}

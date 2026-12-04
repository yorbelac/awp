import { Suspense } from "react";
import { DateArchive, dateTitle } from "../../../dates";

type P = PageProps<"/[slug]/[month]/[day]">;

export async function generateMetadata({ params }: P) {
  const { slug, month, day } = await params;
  return dateTitle(slug, month, day);
}

async function Inner({ params }: Pick<P, "params">) {
  const { slug, month, day } = await params;
  return <DateArchive y={slug} m={month} d={day} page={1} />;
}

export default function Page({ params }: P) {
  return (
    <Suspense>
      <Inner params={params} />
    </Suspense>
  );
}

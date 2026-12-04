import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SiteFrame } from "@/components/site/frame";
import { SinglePage, SinglePost } from "@/components/site/single";
import { getEntry, getEntrySlugs } from "@/lib/content";
import { htmlToText } from "@/lib/content/format";
import { DateArchive, dateTitle } from "../dates";

/** /post-slug/ and /page-slug/ (WordPress "post name" permalinks), and /YYYY/ year archives. */
export async function generateStaticParams() {
  return (await getEntrySlugs()).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  if (/^\d{4}$/.test(slug)) return dateTitle(slug);
  const entry = await getEntry(slug);
  if (!entry) return { title: "Page not found" };
  // WordPress puts "Protected:" on the page heading but not in the browser tab title.
  return { title: htmlToText(entry.titleHtml) };
}

async function Entry({ params }: { params: PageProps<"/[slug]">["params"] }) {
  const { slug } = await params;
  if (/^\d{4}$/.test(slug)) return <DateArchive y={slug} page={1} />;
  const entry = await getEntry(slug);
  if (!entry) notFound();
  if (entry.type === "page") {
    return (
      <SiteFrame kind={`page page-id-${entry.id}`}>
        <SinglePage post={entry} />
      </SiteFrame>
    );
  }
  return (
    <SiteFrame kind={`single single-post postid-${entry.id}`}>
      <SinglePost post={entry} />
    </SiteFrame>
  );
}

export default function Page({ params }: PageProps<"/[slug]">) {
  return (
    <Suspense>
      <Entry params={params} />
    </Suspense>
  );
}

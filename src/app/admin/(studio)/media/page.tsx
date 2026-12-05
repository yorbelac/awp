import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { listMedia } from "@/lib/admin/data";
import { Library, type Kind } from "./library";

export const metadata = { title: "Media" };

const KINDS: Kind[] = ["gallery", "audio", "video", "documents", "other"];

export default function MediaPage({ searchParams }: PageProps<"/admin/media">) {
  return (
    <Suspense>
      <Load searchParams={searchParams} />
    </Suspense>
  );
}

async function Load({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const tab = (await searchParams).tab;
  const kind = KINDS.includes(tab as Kind) ? (tab as Kind) : "gallery";
  return <Library media={await listMedia()} kind={kind} />;
}

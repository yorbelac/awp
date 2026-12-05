import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { allTermNames, getPostFull, listRevisions } from "@/lib/admin/data";
import { Editor } from "../editor";

export default function EditPostPage({ params }: PageProps<"/admin/posts/[id]">) {
  return (
    <Suspense>
      <Load params={params} />
    </Suspense>
  );
}

async function Load({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [post, terms, revisions] = await Promise.all([getPostFull(id), allTermNames(), listRevisions(id)]);
  if (!post) notFound();
  return <Editor key={id} post={post} allTerms={terms} revisions={revisions} />;
}

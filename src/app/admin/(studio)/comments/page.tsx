import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { listComments } from "@/lib/admin/data";
import { CommentList } from "./list";

export const metadata = { title: "Comments" };

export default function CommentsPage() {
  return (
    <Suspense>
      <Load />
    </Suspense>
  );
}

async function Load() {
  await requireAdmin();
  return <CommentList comments={await listComments()} />;
}

import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { listPostRows } from "@/lib/admin/data";
import { PostsShell } from "./list";

export const metadata = { title: "Posts" };

/** The list of posts stays on screen; choosing one opens the editor beside it. */
export default function PostsLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense>
      <WithList>{children}</WithList>
    </Suspense>
  );
}

async function WithList({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return <PostsShell posts={await listPostRows("post")}>{children}</PostsShell>;
}

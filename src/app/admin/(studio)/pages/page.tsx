import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { listPostRows } from "@/lib/admin/data";
import { PagesGrid } from "./grid";

export const metadata = { title: "Pages" };

export default function PagesPage() {
  return (
    <Suspense>
      <Load />
    </Suspense>
  );
}

async function Load() {
  await requireAdmin();
  return <PagesGrid pages={await listPostRows("page")} />;
}

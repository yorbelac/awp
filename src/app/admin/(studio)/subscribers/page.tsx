import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { listSubscribers } from "@/lib/admin/data";
import { SubscriberList } from "./list";

export const metadata = { title: "Subscribers" };

export default function SubscribersPage() {
  return (
    <Suspense>
      <Load />
    </Suspense>
  );
}

async function Load() {
  await requireAdmin();
  return <SubscriberList subscribers={await listSubscribers()} />;
}

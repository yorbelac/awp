import { SubscriptionPage } from "@/components/site/subscription";

export const metadata = { title: "Unsubscribe", robots: { index: false } };

/** The Unsubscribe link at the bottom of every new-post email. */
export default function Unsubscribe({ searchParams }: PageProps<"/unsubscribe">) {
  return <SubscriptionPage page="unsubscribe" searchParams={searchParams} />;
}

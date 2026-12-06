import { SubscriptionPage } from "@/components/site/subscription";

export const metadata = { title: "Confirm your subscription", robots: { index: false } };

/** The link in the email sent when someone subscribes. */
export default function Confirm({ searchParams }: PageProps<"/confirm">) {
  return <SubscriptionPage page="confirm" searchParams={searchParams} />;
}

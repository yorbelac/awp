import { Suspense } from "react";
import { setSubscription } from "@/app/(site)/actions";
import { SiteFrame } from "@/components/site/frame";
import { subscriberByToken } from "@/lib/subscribers";

type Page = "confirm" | "unsubscribe";

/**
 * Where the links in the emails lead: /confirm/ (the confirmation email) and /unsubscribe/
 * (every new-post email). ?t= is the subscriber's token. Nothing changes until they press the
 * button: email scanners open links, and mustn't subscribe or unsubscribe anyone.
 */
export function SubscriptionPage({ page, searchParams }: { page: Page; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <SiteFrame kind="page" sidebar={false}>
      <article className="entry clr">
        <Suspense>
          <Choice page={page} searchParams={searchParams} />
        </Suspense>
      </article>
    </SiteFrame>
  );
}

async function Choice({ page, searchParams }: { page: Page; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const t = (await searchParams).t;
  const token = typeof t === "string" ? t : "";
  const who = token ? await subscriberByToken(token) : null;

  if (!who) {
    return (
      <>
        <h2>This link doesn&rsquo;t work</h2>
        <p>It may be incomplete. Please use the link in the email exactly as it came.</p>
      </>
    );
  }

  const email = <strong>{who.email}</strong>;
  const form = (label: string, subscribe: boolean) => (
    <form action={setSubscription}>
      <input type="hidden" name="t" value={token} />
      <input type="hidden" name="page" value={page} />
      {subscribe && <input type="hidden" name="subscribe" value="1" />}
      <button type="submit" className="button">
        {label}
      </button>
    </form>
  );

  if (who.status === "active") {
    return page === "confirm" ? (
      <>
        <h2>You&rsquo;re subscribed!</h2>
        <p>New posts will come to {email}.</p>
      </>
    ) : (
      <>
        <h2>Unsubscribe?</h2>
        <p>{email} will stop getting new posts by email.</p>
        {form("Unsubscribe", false)}
      </>
    );
  }

  if (who.status === "pending" && page === "confirm") {
    return (
      <>
        <h2>Confirm your subscription</h2>
        <p>New posts will come to {email}.</p>
        {form("Confirm", true)}
      </>
    );
  }

  return (
    <>
      <h2>You&rsquo;re not subscribed</h2>
      <p>{email} doesn&rsquo;t get new posts by email.</p>
      <p>Changed your mind?</p>
      {form("Subscribe", true)}
    </>
  );
}

/**
 * Visitors signing up for new posts by email (the subscribe box under each post and the
 * pop-up), into the same `subscribers` table the control room lists.
 *
 * Signing up sends a confirmation email (double opt-in, as Jetpack did): the address stays
 * 'pending' and gets no posts until its owner clicks the link, so nobody can sign up someone
 * else. Until email is set up (no RESEND_API_KEY), sign-ups are added straight away instead.
 *
 * New posts are emailed by src/lib/post-emails.ts. Every email carries the subscriber's own
 * link (their token) to /confirm/ or /unsubscribe/.
 */
import "server-only";
import { neon } from "@neondatabase/serverless";
import { button, emailReady, esc, FONT, layout, publicSiteUrl, sender, sendEach } from "@/lib/email";

const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[a-z]{2,}$/i;
const TOKEN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Confirmation emails the whole site sends in an hour, at most: stops a robot using the box to spam people. */
const CONFIRMS_PER_HOUR = 100;

function db() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set.");
  return neon(url);
}

export function cleanEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  return email.length <= 254 && EMAIL.test(email) ? email : null;
}

/**
 * Signs the address up. "pending": a confirmation email is on its way (or was sent within the
 * last hour). "active": added straight away, because email isn't set up yet.
 *
 * Whatever the address's state, the answer is the same "check your inbox" for anyone who isn't
 * newly added, so the box doesn't tell strangers who is subscribed. An address the owner put in
 * the trash stays there and gets nothing.
 */
export async function addSiteSubscriber(email: string): Promise<"pending" | "active"> {
  const sql = db();

  if (!emailReady()) {
    await sql`
      insert into subscribers (email, source) values (${email}, 'site')
      on conflict (email) do update set status = 'active', subscribed_at = now()
        where subscribers.status = 'unsubscribed' and subscribers.trashed_at is null`;
    return "active";
  }

  // New, or unsubscribed earlier: waits for confirmation. Already pending: may get the email again.
  await sql`
    insert into subscribers (email, source, status) values (${email}, 'site', 'pending')
    on conflict (email) do update set status = 'pending', subscribed_at = now()
      where subscribers.status = 'unsubscribed' and subscribers.trashed_at is null`;

  // Claims the right to send, at most once an hour per address and CONFIRMS_PER_HOUR in all.
  const [row] = await sql`
    update subscribers set confirm_sent_at = now()
    where email = ${email} and status = 'pending' and trashed_at is null
      and (confirm_sent_at is null or confirm_sent_at < now() - interval '1 hour')
      and (select count(*) from subscribers where confirm_sent_at > now() - interval '1 hour') < ${CONFIRMS_PER_HOUR}
    returning id, token, (select value from settings where key = 'title') as title`;
  if (!row) return "pending";

  try {
    await sendConfirmation(email, row.token, row.title || "Amanda Warrior Princess");
  } catch (e) {
    // Lets them try again straight away.
    await sql`update subscribers set confirm_sent_at = null where id = ${row.id}`;
    throw e;
  }
  return "pending";
}

async function sendConfirmation(email: string, token: string, siteTitle: string) {
  const site = publicSiteUrl();
  const link = `${site}/confirm/?t=${token}`;
  const subject = `Confirm your subscription to ${siteTitle}`;
  const html = layout({
    siteTitle,
    site,
    title: subject,
    preview: "One click and new posts will come to your inbox.",
    body: `<tr><td style="padding:28px 32px 0;font-family:${FONT};">
    <h1 style="margin:0 0 16px;font-size:26px;line-height:1.25;font-weight:normal;color:#222;">Confirm your subscription</h1>
    <p style="margin:0 0 28px;font-size:17px;line-height:1.6;color:#333;">Thanks for signing up for new posts from ${esc(siteTitle)}. Click the button to confirm, and they'll come to ${esc(email)}.</p>
  </td></tr>
  <tr><td style="padding:0 32px 36px;">${button(link, "Confirm subscription")}</td></tr>`,
    footer: `If you didn't sign up, ignore this email: you won't hear from us again.`,
  });
  const text = [
    "Confirm your subscription",
    "",
    `Thanks for signing up for new posts from ${siteTitle}. Open this link to confirm, and they'll come to ${email}:`,
    link,
    "",
    "If you didn't sign up, ignore this email: you won't hear from us again.",
  ].join("\n");
  // The key changes every hour, matching the one-an-hour limit, so a resend isn't swallowed.
  const hour = Math.floor(Date.now() / 3_600_000);
  await sendEach(sender(siteTitle), [{ to: email, subject, html, text }], `confirm-${token}-${hour}`);
}

export type Subscription = { email: string; status: "pending" | "active" | "unsubscribed" };

/** The subscriber a confirm or unsubscribe link belongs to, or null. */
export async function subscriberByToken(token: string): Promise<Subscription | null> {
  if (!TOKEN.test(token)) return null;
  const [row] = await db()`select email, status from subscribers where token = ${token} and trashed_at is null`;
  return row ? { email: row.email, status: row.status } : null;
}

/**
 * Confirms (or subscribes again) or unsubscribes the owner of a link. Having the link proves the
 * address is theirs: it only ever goes to that inbox. False if the link is unknown.
 */
export async function setSubscribedByToken(token: string, active: boolean): Promise<boolean> {
  if (!TOKEN.test(token)) return false;
  const rows = await db()`update subscribers set status = ${active ? "active" : "unsubscribed"}
                          where token = ${token} and trashed_at is null returning id`;
  return rows.length > 0;
}

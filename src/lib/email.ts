/**
 * Sending email, through Resend (resend.com). Needs RESEND_API_KEY, and the domain verified in
 * Resend (its DNS records). The sender is EMAIL_FROM (an address on that domain), shown with the
 * site's title as the name; replies go to EMAIL_REPLY_TO if it's set.
 */
import "server-only";
import { createHash } from "node:crypto";

export const DEFAULT_FROM = "posts@amandawarriorprincess.com";

export type Email = {
  to: string;
  subject: string;
  html: string;
  text: string;
  headers?: Record<string, string>;
};

export const emailReady = () => !!process.env.RESEND_API_KEY;

/**
 * The public address of the website, for links in emails. SITE_URL if it's set; otherwise the
 * project's production address on Vercel.
 */
export function publicSiteUrl(): string {
  const url = process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  if (!url) throw new Error("SITE_URL is not set.");
  return url.replace(/\/+$/, "");
}

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const FONT = "Georgia, 'Times New Roman', serif";

/** A button-style link that works in email apps. */
export const button = (href: string, label: string) =>
  `<a href="${esc(href)}" style="display:inline-block;background:#222;color:#ffffff;font-family:${FONT};font-size:16px;text-decoration:none;padding:12px 28px;">${esc(label)}</a>`;

/**
 * Every email's frame: the site's name on top, a white card, and small print underneath.
 * `body` and `footer` are HTML; `preview` is the line email apps show after the subject.
 */
export function layout(p: { siteTitle: string; site: string; title: string; preview: string; body: string; footer: string }): string {
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(p.title)}</title></head>
<body style="margin:0;padding:0;background:#f4f1ee;">
<div style="display:none;max-height:0;overflow:hidden;">${esc(p.preview.slice(0, 140))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f1ee;">
<tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;">
  <tr><td style="padding:24px 32px 8px;font-family:${FONT};font-size:15px;color:#7a6f69;text-align:center;">
    <a href="${esc(p.site)}/" style="color:#7a6f69;text-decoration:none;">${esc(p.siteTitle)}</a>
  </td></tr>
  ${p.body}
</table>
<p style="max-width:600px;margin:16px auto 0;font-family:Arial, sans-serif;font-size:12px;line-height:1.5;color:#8c8580;text-align:center;">
  ${p.footer}
</p>
</td></tr></table>
</body></html>`;
}

/** "Amanda Warrior Princess <posts@amandawarriorprincess.com>" */
export function sender(siteTitle: string): string {
  const name = siteTitle.replace(/["\\<>]/g, "").trim();
  const address = process.env.EMAIL_FROM?.trim() || DEFAULT_FROM;
  return name ? `"${name}" <${address}>` : address;
}

/**
 * Sends each email separately (everyone sees only their own address), up to 100 per request.
 * Throws on the first request Resend refuses. A batch Resend already took within the last day is
 * not sent again (same recipients and key), so retrying after a failure doesn't send twice.
 */
export async function sendEach(from: string, emails: Email[], key: string): Promise<number> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error("Email isn't set up (no RESEND_API_KEY).");
  const replyTo = process.env.EMAIL_REPLY_TO?.trim();
  let sent = 0;
  for (let i = 0; i < emails.length; i += 100) {
    const chunk = emails.slice(i, i + 100);
    const who = createHash("sha256").update(chunk.map((e) => e.to).join(",")).digest("hex").slice(0, 16);
    const res = await fetch("https://api.resend.com/emails/batch", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `${key}-${who}`,
      },
      body: JSON.stringify(
        chunk.map((e) => ({
          from,
          to: [e.to],
          subject: e.subject,
          html: e.html,
          text: e.text,
          ...(e.headers && { headers: e.headers }),
          ...(replyTo && { reply_to: replyTo }),
        })),
      ),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      throw new Error(`Resend ${res.status}: ${data?.message ?? data?.name ?? res.statusText}`);
    }
    sent += chunk.length;
  }
  return sent;
}

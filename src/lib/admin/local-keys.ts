/**
 * Gets the site's keys onto the owner's computer without anyone seeing or copying them.
 *
 * The owner presses a button at /admin and gets a short code. Their AI assistant sends the
 * code to /admin/api/local-keys and writes the reply into .env.local. A code works once and
 * expires after 15 minutes. Only a hash of it is stored (table admin_codes).
 *
 * These are the LIVE keys (a deliberate choice: one site, one database, nothing to explain).
 * Only the settings the code reads are sent, never ADMIN_PASSWORD or GITHUB_INVITE_TOKEN, plus
 * SITE_URL and CONTENT_REFRESH_KEY for scripts/refresh-live.mjs.
 */
import "server-only";
import { createHash, randomInt } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import { adminKey } from "./auth";

const CODE_MINUTES = 15;
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I/L
const KEYS = [
  "DATABASE_URL",
  "DATABASE_URL_UNPOOLED",
  "MEDIA_ORIGIN",
  "POST_PASSWORD_SECRET",
  "BLOB_READ_WRITE_TOKEN",
  "OPENAI_API_KEY",
  "RESEND_API_KEY",
  "EMAIL_FROM",
  "EMAIL_REPLY_TO",
];

function db() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set.");
  return neon(url);
}

const hash = (code: string) => createHash("sha256").update(code).digest("hex");
const normalize = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, "");

async function ensureTable(sql: ReturnType<typeof db>) {
  await sql`create table if not exists admin_codes (
    code_hash  text primary key,
    expires_at timestamptz not null,
    used_at    timestamptz
  )`;
}

/** A new code, shown to the owner as XXXXX-XXXXX. */
export async function createCode(): Promise<{ code: string; minutes: number }> {
  const raw = Array.from({ length: 10 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  const sql = db();
  await ensureTable(sql);
  await sql`delete from admin_codes where expires_at < now() - interval '1 day'`;
  await sql`insert into admin_codes (code_hash, expires_at)
            values (${hash(raw)}, now() + make_interval(mins => ${CODE_MINUTES}))`;
  return { code: `${raw.slice(0, 5)}-${raw.slice(5)}`, minutes: CODE_MINUTES };
}

/** Uses up a code. Returns the .env.local file, or null if the code is wrong, used or expired. */
export async function redeemCode(input: string, siteUrl: string): Promise<string | null> {
  const code = normalize(input);
  if (code.length !== 10) return null;
  const sql = db();
  await ensureTable(sql);
  const rows = await sql`update admin_codes set used_at = now()
                         where code_hash = ${hash(code)} and used_at is null and expires_at > now()
                         returning code_hash`;
  if (rows.length === 0) return null;

  const quote = (v: string) => `"${v.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
  const lines = [
    "# Keys for this website, written by the Launchpad (/admin) on " + new Date().toISOString().slice(0, 10) + ".",
    "# These are the LIVE keys: this computer reads and changes the real website's content.",
    "# Never commit this file, share it, or paste it into a chat. Get a fresh copy from /admin.",
  ];
  for (const k of KEYS) {
    const v = process.env[k];
    if (v) lines.push(`${k}=${quote(v)}`);
  }
  // For scripts/refresh-live.mjs: lets this computer tell the live site to show database changes.
  lines.push(`SITE_URL=${quote(siteUrl)}`, `CONTENT_REFRESH_KEY=${quote(adminKey("refresh"))}`);
  return lines.join("\n") + "\n";
}

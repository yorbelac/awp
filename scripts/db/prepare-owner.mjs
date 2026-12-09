import { createHash, randomBytes } from "node:crypto";
import { unlink, writeFile } from "node:fs/promises";
import { neon } from "@neondatabase/serverless";

const digest = (value) => createHash("sha256").update(value).digest("hex");
const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set.");

const sql = neon(url);
const code = randomBytes(32).toString("base64url");
const file = new URL(`../../.env.owner-enrollment-${randomBytes(8).toString("hex")}.local`, import.meta.url);
await writeFile(file, `OWNER_ENROLLMENT_CODE=${code}\n`, { flag: "wx", mode: 0o600 });
try {
  const rows = await sql`
    insert into admin_owner_enrollment (code_hash, expires_at)
    select ${digest(code)}, now() + interval '1 hour'
    where not exists (select 1 from admin_users)
    on conflict (singleton) do update
    set code_hash = excluded.code_hash, expires_at = excluded.expires_at
    returning singleton`;
  if (rows.length !== 1) throw new Error("An owner is already registered.");
  console.log(`Enrollment is ready. The code is stored in ${file.pathname}.`);
} catch (error) {
  await unlink(file);
  throw error;
}

#!/usr/bin/env node
/**
 * Save a copy of everything in the database to backups/<date-time>.json (never committed).
 *
 *   node --env-file=.env.local scripts/backup-db.mjs
 *
 * Every table is saved, including ones added later. Run this before changing the database's
 * structure, deleting anything, or bulk-editing content. Put it back with scripts/restore-db.mjs.
 */
import { neon } from "@neondatabase/serverless";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. The keys go in .env.local (see Settings → Get a code).");
  process.exit(1);
}
const sql = neon(url);

// Short-lived sign-in codes aren't content: leave them out.
const SKIP = new Set(["admin_codes", "admin_sessions", "admin_owner_enrollment"]);

const tables = (
  await sql`select table_name from information_schema.tables
            where table_schema = 'public' and table_type = 'BASE TABLE' order by table_name`
)
  .map((r) => r.table_name)
  .filter((t) => !SKIP.has(t));

const backup = { createdAt: new Date().toISOString(), tables: {} };
let total = 0;
for (const t of tables) {
  const [{ rows }] = await sql.query(`select coalesce(json_agg(x), '[]'::json) as rows from "${t}" x`);
  backup.tables[t] = rows;
  total += rows.length;
}

const dir = join(process.cwd(), "backups");
await mkdir(dir, { recursive: true });
const name = backup.createdAt.replace(/[:.]/g, "-").replace("T", "_").slice(0, 19) + ".json";
const file = join(dir, name);
await writeFile(file, JSON.stringify(backup));
console.log(`Saved ${total} rows from ${tables.length} tables to backups/${name}`);
for (const t of tables) console.log(`  ${t}: ${backup.tables[t].length}`);

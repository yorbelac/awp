#!/usr/bin/env node
/**
 * Put the database back the way a backup (scripts/backup-db.mjs) saved it.
 *
 *   node --env-file=.env.local scripts/restore-db.mjs backups/<file>.json          # shows what would change
 *   node --env-file=.env.local scripts/restore-db.mjs backups/<file>.json --yes    # does it
 *
 * Every table in the backup is emptied and refilled, in one transaction: if anything fails,
 * nothing changes. Tables that aren't in the backup (added since) are left alone. Columns added
 * since the backup get their default values; columns removed since are ignored.
 */
import { neon } from "@neondatabase/serverless";
import { readFile } from "node:fs/promises";

const file = process.argv[2];
const yes = process.argv.includes("--yes");
if (!file || file.startsWith("--")) {
  console.error("Which backup? For example: scripts/restore-db.mjs backups/2026-12-04_18-30-00.json");
  process.exit(1);
}
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. The keys go in .env.local (see the Launchpad at /admin).");
  process.exit(1);
}
const sql = neon(url);
const backup = JSON.parse(await readFile(file, "utf8"));

// Columns the tables have now, and which ones are filled in by the database itself.
const cols = await sql`select table_name, column_name, is_generated, is_identity
                       from information_schema.columns where table_schema = 'public'
                       order by table_name, ordinal_position`;
const current = new Map();
for (const c of cols) {
  if (!current.has(c.table_name)) current.set(c.table_name, []);
  current.get(c.table_name).push(c);
}

const tables = Object.keys(backup.tables).filter((t) => {
  if (current.has(t)) return true;
  console.warn(`Skipping ${t}: it isn't in the database any more.`);
  return false;
});

// Fill parents before children (foreign keys); empty in the reverse order.
const fks = await sql`select distinct tc.table_name as child, ccu.table_name as parent
                      from information_schema.table_constraints tc
                      join information_schema.constraint_column_usage ccu
                        on ccu.constraint_name = tc.constraint_name and ccu.table_schema = tc.table_schema
                      where tc.constraint_type = 'FOREIGN KEY' and tc.table_schema = 'public'`;
const order = [];
const seen = new Set();
const visit = (t, path = new Set()) => {
  if (seen.has(t) || path.has(t)) return;
  path.add(t);
  for (const { parent } of fks.filter((f) => f.child === t && f.parent !== t)) {
    if (tables.includes(parent)) visit(parent, path);
  }
  seen.add(t);
  order.push(t);
};
tables.forEach((t) => visit(t));

console.log(`Backup from ${backup.createdAt}:`);
for (const t of order) {
  const [{ n }] = await sql.query(`select count(*)::int as n from "${t}"`);
  console.log(`  ${t}: ${n} rows now -> ${backup.tables[t].length} rows from the backup`);
}
if (!yes) {
  console.log("\nNothing changed. Add --yes to restore.");
  process.exit(0);
}

const q = [];
for (const t of [...order].reverse()) q.push(sql.query(`delete from "${t}"`));
for (const t of order) {
  const rows = backup.tables[t];
  // Only columns that exist now AND are in the backup: the rest keep their defaults.
  const saved = new Set(rows.flatMap((r) => Object.keys(r)));
  const writable = current.get(t).filter((c) => c.is_generated !== "ALWAYS" && saved.has(c.column_name));
  const names = writable.map((c) => `"${c.column_name}"`).join(", ");
  for (let i = 0; rows.length > 0 && i < rows.length; i += 200) {
    q.push(
      sql.query(
        `insert into "${t}" (${names}) overriding system value
         select ${names} from json_populate_recordset(null::"${t}", $1::json)`,
        [JSON.stringify(rows.slice(i, i + 200))],
      ),
    );
  }
  // New rows should get ids after the restored ones.
  for (const c of current.get(t).filter((c) => c.is_identity === "YES")) {
    q.push(
      sql.query(
        `select setval(pg_get_serial_sequence('"${t}"', '${c.column_name}'),
                       coalesce((select max("${c.column_name}") from "${t}"), 0) + 1, false)`,
      ),
    );
  }
}
await sql.transaction(q);
console.log("\nRestored.");

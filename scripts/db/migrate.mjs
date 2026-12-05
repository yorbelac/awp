#!/usr/bin/env node
/**
 * Brings the database's structure up to date with scripts/db/schema.sql. Safe to run any number
 * of times: every statement there only adds what's missing. Back up first:
 *
 *   node --env-file=.env.local scripts/backup-db.mjs
 *   node --env-file=.env.local scripts/db/migrate.mjs
 */
import { neon } from "@neondatabase/serverless";
import { readFile } from "node:fs/promises";

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. The keys go in .env.local (see the Launchpad at /admin).");
  process.exit(1);
}
const sql = neon(url);
const schema = await readFile(new URL("./schema.sql", import.meta.url), "utf8");
// Statements are separated by semicolons at line ends; comments are dropped first.
const statements = schema
  .replace(/--.*$/gm, "")
  .split(/;\s*$/m)
  .map((s) => s.trim())
  .filter(Boolean);
await sql.transaction(statements.map((s) => sql.query(s)));
console.log(`Applied ${statements.length} statements. The database is up to date.`);

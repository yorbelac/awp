#!/usr/bin/env node
/**
 * Copy the site's media from a WordPress backup into Vercel Blob, keeping the WordPress paths
 * (wp-content/uploads/2025/04/photo.jpg) so old image URLs keep working through the rewrite in
 * next.config.ts.
 *
 * Safe to run again: files already in the store with the same size are skipped.
 *
 *   node --env-file=.env.local scripts/upload-media.mjs <backup>/extracted/wp-content/uploads
 *
 * Needs BLOB_READ_WRITE_TOKEN (vercel env pull puts it in .env.local).
 * Only the year folders (2025/, 2026/…) are copied; plugin caches like elementor/ are not media.
 */
import { list, put } from "@vercel/blob";
import { readdir, readFile, stat } from "node:fs/promises";
import { join, relative, sep } from "node:path";

const root = process.argv[2];
if (!root) {
  console.error("Usage: node --env-file=.env.local scripts/upload-media.mjs <path to wp-content/uploads>");
  process.exit(1);
}
if (!process.env.BLOB_READ_WRITE_TOKEN) {
  console.error("BLOB_READ_WRITE_TOKEN is not set. Run `vercel env pull .env.local` first.");
  process.exit(1);
}

const PREFIX = "wp-content/uploads/";
const CONCURRENCY = 8;

async function* walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (e.isFile()) yield p;
  }
}

// What's already in the store.
const existing = new Map();
let cursor;
do {
  const page = await list({ prefix: PREFIX, cursor, limit: 1000 });
  for (const b of page.blobs) existing.set(b.pathname, b);
  cursor = page.hasMore ? page.cursor : undefined;
} while (cursor);

// What's in the backup.
const files = [];
for (const year of await readdir(root)) {
  if (!/^\d{4}$/.test(year)) continue;
  for await (const p of walk(join(root, year))) {
    const pathname = PREFIX + relative(root, p).split(sep).join("/");
    files.push({ p, pathname, size: (await stat(p)).size });
  }
}

const todo = files.filter((f) => existing.get(f.pathname)?.size !== f.size);
console.log(`${files.length} files in backup, ${existing.size} already in Blob, ${todo.length} to upload.`);

let done = 0;
let bytes = 0;
const failed = [];
async function worker() {
  for (let f = todo.shift(); f; f = todo.shift()) {
    try {
      await put(f.pathname, await readFile(f.p), {
        access: "public",
        addRandomSuffix: false,
        allowOverwrite: true,
        multipart: f.size > 8 * 1024 * 1024,
        // WordPress media never changes at the same path.
        cacheControlMaxAge: 60 * 60 * 24 * 365,
      });
      bytes += f.size;
      if (++done % 50 === 0) console.log(`  ${done} uploaded (${(bytes / 1e6).toFixed(0)} MB)`);
    } catch (err) {
      failed.push(`${f.pathname}: ${err.message}`);
    }
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker));

console.log(`Uploaded ${done} files (${(bytes / 1e6).toFixed(1)} MB).`);
if (failed.length) {
  console.error(`${failed.length} failed:\n  ${failed.join("\n  ")}`);
  process.exit(1);
}

// The store's public origin, for MEDIA_ORIGIN.
const sample = (await list({ prefix: PREFIX, limit: 1 })).blobs[0];
if (sample) console.log(`MEDIA_ORIGIN=${new URL(sample.url).origin}`);

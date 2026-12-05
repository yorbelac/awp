#!/usr/bin/env node
/**
 * Makes .avif and .webp copies of every image in the media library (each file and every resized
 * copy WordPress made of it), uploads them next to the original in Blob
 * (wp-content/uploads/2025/04/photo.jpg → photo.jpg.avif, photo.jpg.webp), and records them in
 * media.variants. The site then serves each browser the smallest format it supports
 * (src/lib/content/picture.ts).
 *
 *   node --env-file=.env.local scripts/convert-images.mjs [local uploads folder]
 *
 * With a local copy of wp-content/uploads (from the WordPress backup) files are read from disk;
 * otherwise they are downloaded from MEDIA_ORIGIN. Re-runs skip files already converted. Run
 * scripts/refresh-live.mjs afterwards so the live site picks the copies up.
 *
 * Uploads made in /admin are converted on upload with the same settings (src/lib/admin/images.ts).
 */
import { neon } from "@neondatabase/serverless";
import { put } from "@vercel/blob";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

const localRoot = process.argv[2];
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
const origin = process.env.MEDIA_ORIGIN;
if (!url || !origin || !process.env.BLOB_READ_WRITE_TOKEN) {
  console.error("DATABASE_URL, MEDIA_ORIGIN and BLOB_READ_WRITE_TOKEN must be set (.env.local).");
  process.exit(1);
}
const sql = neon(url);

// Same settings as src/lib/admin/images.ts.
const FORMATS = {
  avif: (img) => img.avif({ quality: 50, effort: 4 }),
  webp: (img) => img.webp({ quality: 78 }),
};

async function original(path) {
  if (localRoot) {
    try {
      return await readFile(join(localRoot, path));
    } catch {
      // Not in the local copy: fall back to the media store.
    }
  }
  const res = await fetch(`${origin}/wp-content/uploads/${encodeURI(path)}`);
  if (!res.ok) throw new Error(`${res.status} fetching ${path}`);
  return Buffer.from(await res.arrayBuffer());
}

async function convert(path) {
  const input = await original(path);
  for (const [ext, encode] of Object.entries(FORMATS)) {
    // rotate() applies the photo's EXIF orientation, as browsers do for the original JPEG.
    const out = await encode(sharp(input).rotate()).toBuffer();
    await put(`wp-content/uploads/${path}.${ext}`, out, {
      access: "public",
      contentType: `image/${ext}`,
      addRandomSuffix: false,
      allowOverwrite: true,
      cacheControlMaxAge: 31536000,
    });
  }
}

const media = await sql`select id, path, sizes, variants from media
                        where mime in ('image/jpeg', 'image/png') and path is not null order by id`;
let made = 0;
let failed = 0;
for (const [i, m] of media.entries()) {
  const paths = [...new Set([m.path, ...Object.values(m.sizes ?? {}).map((s) => s.path)])];
  const done = new Set(m.variants ?? []);
  const todo = paths.filter((p) => !done.has(p));
  // A few at a time: encoding AVIF is slow, uploads are not.
  for (let k = 0; k < todo.length; k += 4) {
    await Promise.all(
      todo.slice(k, k + 4).map(async (p) => {
        try {
          await convert(p);
          done.add(p);
          made++;
        } catch (e) {
          failed++;
          console.error(`  ${p}: ${e.message}`);
        }
      }),
    );
  }
  if (todo.length) await sql`update media set variants = ${JSON.stringify([...done])}::jsonb where id = ${m.id}`;
  console.log(`[${i + 1}/${media.length}] media ${m.id}: ${done.size}/${paths.length} files have copies`);
}
console.log(`Done: ${made} files converted, ${failed} failed.`);

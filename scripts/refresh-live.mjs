#!/usr/bin/env node
/**
 * After changing content in the database, make the live website show it now:
 *
 *   node --env-file=.env.local scripts/refresh-live.mjs
 *
 * Needs SITE_URL and CONTENT_REFRESH_KEY (both in .env.local from the Launchpad at /admin).
 * Changes to the code don't need this: pushing to main deploys them.
 */
const site = process.env.SITE_URL;
const key = process.env.CONTENT_REFRESH_KEY;
if (!site || !key) {
  console.error("SITE_URL or CONTENT_REFRESH_KEY is missing from .env.local. Get fresh keys from the Launchpad (/admin).");
  process.exit(1);
}
const res = await fetch(new URL("/admin/api/refresh-content/", site), {
  method: "POST",
  headers: { Authorization: `Bearer ${key}` },
});
if (!res.ok) {
  console.error(`The live site refused (${res.status}). The keys may be out of date: get fresh ones from the Launchpad (/admin).`);
  process.exit(1);
}
console.log(`The live site will show the database's current content on the next visit: ${site}`);

/** Compares our port of the theme's excerpts with what WordPress produced. node scripts/check-excerpts.ts */
import { readFileSync } from "node:fs";
import { themeExcerpt } from "../src/lib/content/format.ts";

const s = JSON.parse(readFileSync(".data/site.json", "utf8"));
const bad: unknown[] = [];
for (const p of s.posts) {
  const wp = s.wpExcerpts[p.id];
  const mine = themeExcerpt(p, s.settings.excerptLength);
  if (wp !== mine) bad.push({ id: p.id, wp, mine });
}
console.log(`${s.posts.length - bad.length}/${s.posts.length} excerpts identical to WordPress`);
if (bad.length) {
  console.log(JSON.stringify(bad.slice(0, 3), null, 1));
  process.exit(1);
}

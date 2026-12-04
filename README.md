# Amanda Warrior Princess

The website at amandawarriorprincess.com, moved off WordPress into a Next.js app. It looks and
reads the same as the WordPress site did (OceanWP theme), keeps every post, page, image and URL,
and stores its content in Postgres (Neon) and its media in Vercel Blob.

This is not a WordPress rebuild: there is no wp-admin. Editing tools will be added over time, and
`/admin` will hold the setup guide (Launchpad) for running your own copy.

## How it fits together

| Part | Where |
| --- | --- |
| Pages and layout (the theme, rebuilt) | `src/app/(site)/`, `src/components/site/` |
| Theme styles, copied from WordPress unchanged | `src/styles/wp/` (don't edit; overrides go in `src/styles/site.css`) |
| Reading content | `src/lib/content/` — everything goes through `loadSite()` in `index.ts` |
| Database tables | `scripts/db/schema.sql` |
| Password-protected posts | `src/lib/post-password.ts`, `src/app/(site)/actions.ts` |

- **Content** is loaded whole in one cached query (`src/lib/content/db.ts`); the site is small.
  After changing content in the database, call `revalidateTag("content")` so pages update.
- **Media** keeps its WordPress paths (`/wp-content/uploads/2025/04/photo.jpg`). `next.config.ts`
  forwards those URLs to the Blob store named by `MEDIA_ORIGIN`.
- **Privacy** follows WordPress: only published posts and pages are public. Private posts and
  drafts are stored but never shown. Password-protected posts show a password form; the
  passwords themselves are stored only as hashes.
- **Comments** are kept and shown read-only. Comments are closed.

## Environment variables

Pulled into `.env.local` with `vercel env pull .env.local`.

| Name | What it is |
| --- | --- |
| `DATABASE_URL` | Neon Postgres (set by the Neon integration) |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob (set when the store is connected) |
| `MEDIA_ORIGIN` | The Blob store's public address, e.g. `https://<id>.public.blob.vercel-storage.com` |
| `POST_PASSWORD_SECRET` | Long random string that signs the "unlocked" cookie for protected posts. **Required in production.** |
| `ALLOW_INDEXING` | `true` lets search engines index the site. Unset (the default), every response carries `X-Robots-Tag: noindex, nofollow`. See the launch checklist. |

Without `DATABASE_URL`, local development reads `.data/site.json` instead (see below). On Vercel a
missing `DATABASE_URL` is an error, so a misconfigured deployment can't show an empty site.

## Running it

```bash
npm ci
vercel env pull .env.local
npm run dev          # http://localhost:3000
npm run build        # production build
```

## Moving the content from WordPress (repeatable)

Everything is read-only on the WordPress side.

1. **Back up WordPress** (database, export, uploads, theme) into a folder outside this repo:
   `scripts/wp/pull.sh` — see the comments at its top for the SSH settings it needs.
2. **Extract** the backup into `.data/site.json` (gitignored: it contains private posts):
   `node scripts/extract.mjs <backup folder>`
3. **Media → Blob:** `node --env-file=.env.local scripts/upload-media.mjs <backup>/extracted/wp-content/uploads`
   Copies the year folders only. Re-runs skip files already uploaded. Prints the `MEDIA_ORIGIN` to set.
4. **Content → Postgres:** `node --env-file=.env.local scripts/import-content.mjs`
   Creates the tables and imports in one transaction. It refuses to run on a database that already
   has posts, so edits made since can't be overwritten by accident; `--replace` wipes and re-imports.

`node scripts/check-excerpts.ts` checks the rebuilt excerpts against WordPress's own.

## Launch checklist (after hand-off)

While the site is being built it tells search engines to stay away, so this copy doesn't compete
with the live WordPress site. Once amandawarriorprincess.com points at this site:

- [ ] **Turn search indexing back on:** in Vercel → Project → Settings → Environment Variables, add
      `ALLOW_INDEXING` = `true` for **Production only**, then redeploy. Check with
      `curl -sI https://amandawarriorprincess.com/ | grep -i x-robots-tag` (it should print nothing).

## Never commit

`.data/` (private posts), `.env*` (credentials), and any WordPress backup.

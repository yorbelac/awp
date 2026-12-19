# Amanda Warrior Princess

The website at amandawarriorprincess.com, moved off WordPress into a Next.js app. It looks and
reads the same as the WordPress site did (OceanWP theme), keeps every post, page, image and URL,
and stores its content in Postgres (Neon) and its media in Vercel Blob.

This is not a WordPress rebuild: there is no wp-admin. The owner changes the site by asking an AI
assistant (Claude or Codex) or through the control room at `/admin`.

The owner keeps GitHub access and edits the site on an ongoing basis; the developer makes occasional
support edits. Both push straight to `main`, from different copies (often a cloud workspace for
the owner's assistant), so every session starts with `git pull --ff-only origin main` and ends
with nothing left unpushed. `AGENTS.md` has the full routine for AI assistants.

## How it fits together

| Part | Where |
| --- | --- |
| Pages and layout (the theme, rebuilt) | `src/app/(site)/`, `src/components/site/` |
| Theme styles, copied from WordPress unchanged | `src/styles/wp/` (don't edit; overrides go in `src/styles/site.css`) |
| Reading content | `src/lib/content/` — everything goes through `loadSite()` in `index.ts` |
| Database tables | `scripts/db/schema.sql` |
| Password-protected posts | `src/lib/post-password.ts`, `src/app/(site)/actions.ts` |

- **Content** is read through three cached functions in `src/lib/content/index.ts`: the site index
  (everything except post text), one post's HTML, and the text for search. They use
  `"use cache: remote"` (Vercel's shared cache) so the database is only read after a change or a
  deploy; Neon's free plan allows 5 GB of transfer a month. Don't add a short `cacheLife` to
  anything on public pages: it makes the whole page expire that often. After changing content in
  the database, call `revalidateTag("content")` so pages update.
- **Search** keeps WordPress's addresses (`/?s=words`), which `next.config.ts` sends to
  `src/app/(site)/search/`, so the front page itself is fully prebuilt.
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

## Owner sign-in (`/admin`)

Live since 2026-12-09: one owner account (`admin_users`), sessions in `admin_sessions` (httpOnly
cookie `awp-owner`, 30 days, only a hash stored). Code: `src/lib/admin/auth.ts`,
`src/app/admin/page.tsx`, `src/app/admin/actions.ts`.

Sign-up is closed. It only worked with an enrollment code from
`node --env-file=.env.local scripts/db/prepare-owner.mjs`, which refuses to run once an owner
exists. **There is no password recovery yet**: the owner's assistant is told (in `AGENTS.md`) to
offer an emailed reset link at the owner's next session and test it with them.

| Setting (Vercel, Production) | What it is |
| --- | --- |
| `OPENAI_API_KEY` | The OpenAI key Milo answers with (the one the WordPress plugin used). Without it, Milo stays hidden. |
| `RESEND_API_KEY` | Resend key (permission **Sending access**, domain amandawarriorprincess.com) for the new-post emails. Without it, posts go live without an email. |
| `EMAIL_FROM` | Optional. The address emails come from (on the domain verified in Resend). Defaults to `posts@amandawarriorprincess.com`; the name shown is the site's title. |
| `EMAIL_REPLY_TO` | Optional. Where replies to the emails go. |
| `SITE_URL` | Optional. The site's public address, for links in emails. Defaults to the project's production domain on Vercel. |

**Settings → Get a code** provides a single-use, 15-minute code for
`POST /admin/api/local-keys/`. The response contains live credentials and must stay private.
`POST /admin/api/refresh-content/` refreshes site content using a dedicated refresh key issued when a setup code is redeemed.
Edits made in the control room refresh the site by themselves; the key is only for content changed
directly in the database (`scripts/refresh-live.mjs`). `vercel env pull` gives every other key but
not this one.

Safety scripts for working on live data: `scripts/backup-db.mjs` (every table → `backups/`, never
committed) and `scripts/restore-db.mjs <file> [--yes]` (puts it back in one transaction).

## The control room (`/admin/pages/`, `/admin/posts/`, …)

The owner's own editing screens, behind the owner's personal sign-in (`requireAdmin()` in
pages, `assertAdmin()` in every Server Action). Code: `src/app/admin/(studio)/` (pages and the
Server Actions in `actions.ts`), `src/components/admin/` (shared pieces), `src/lib/admin/data.ts`
(reads), `src/styles/studio.css` (its look, separate from the theme).

| Section | What it does |
| --- | --- |
| Pages | A card per page (Home plus pages the owner made), each with **Copy prompt** for their assistant. |
| Posts | List, then a simple editor (Tiptap). Galleries, videos and layouts from WordPress are "kept blocks": shown and movable, never rewritten. Status, password, date, tags, featured picture. Every save keeps the previous version in `revisions` (last 50; **History** brings one back). |
| Media | Uploads go straight to Blob (`/admin/api/media-upload/`), then `registerUpload` makes AVIF and WebP copies with sharp (`src/lib/admin/images.ts`). |
| Milo | The WordPress chat assistant's conversations (`milo_messages`) and settings (`settings` key `milo`). Milo answers on every page when switched on in Milo → Settings and `OPENAI_API_KEY` is set (`src/lib/milo.ts`, `src/app/api/milo/`). |
| Comments, Subscribers | Show/hide comments; the email list (`subscribers`), with CSV import and download. Visitors sign up with the subscribe box under each post and the pop-up (`src/components/site/subscribe.tsx`). When a post first goes live, every active subscriber gets an email (title, picture, opening words, a Read more link) through Resend, once per post (`post_emails`; `src/lib/post-emails.ts`). Each email has the subscriber's own link to `/unsubscribe/`, plus one-click unsubscribe (`POST /api/unsubscribe/`). Signing up on the site sends a confirmation email first (`/confirm/`); until it's clicked the address is "Waiting to confirm" and gets nothing. Without `RESEND_API_KEY`, sign-ups are added straight away (`src/lib/subscribers.ts`). Pages, hidden and password-protected posts aren't emailed. |
| Settings | Name and picture, site title and icon, the **status** (stored as the tagline), the menu. |

Deleting anything moves it to the Trash (`trashed_at`); only **Delete forever** in the Trash
removes it. Media still used in a post is never deleted from storage. Every change calls
`updateTag("content")`, so the site shows it at once.

**Faster pictures:** each image has `<file>.avif` and `<file>.webp` next to it (listed in
`media.variants`); `src/lib/content/picture.ts` wraps images in `<picture>` so browsers take the
smallest format they support. One-off scripts used when this was added (already run, kept for
reference): `scripts/db/migrate.mjs` (applies `schema.sql`), `scripts/import-milo.mjs` (chats from
the WordPress dump), `scripts/convert-images.mjs` (made copies of every existing image).

**Careful:** Milo's instructions (Milo → Settings) were copied from WordPress and include the
passwords of protected posts, so Milo can tell them to visitors. Whoever turns Milo back on
should check that is still wanted.

## Launch checklist (after hand-off)

While the site is being built it tells search engines to stay away, so this copy doesn't compete
with the live WordPress site. Once amandawarriorprincess.com points at this site:

- [ ] **Remove `GITHUB_INVITE_TOKEN`** from Vercel once the owner's account has access, and delete
      the token on GitHub.
- [x] **Turn search indexing back on** (done 2026-12-08): in Vercel → Project → Settings → Environment Variables, add
      `ALLOW_INDEXING` = `true` for **Production only**, then redeploy. Check with
      `curl -sI https://amandawarriorprincess.com/ | grep -i x-robots-tag` (it should print nothing).

## Never commit

`.data/` and `backups/` (private posts), `.env*` (credentials), and any WordPress backup.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# This website: how to work on it

This is the website at amandawarriorprincess.com, moved off WordPress into Next.js. `README.md` explains how it fits
together: read it before changing anything.

## Who you're working with

If you're talking with the site's owner, they are **not a programmer**. Explain things in plain English, keep jargon
out, and when you need them to do something, say exactly what to click. If they seem unsure what they're looking at,
ask for a screenshot (Windows: Win + Shift + S, then Ctrl + V in the chat; Mac: ⌘ + Control + Shift + 4, then ⌘ + V).

Nobody else is available to answer questions. Solve problems yourself. If something truly can't be done, write it
under **Problems** in `launchpad/progress.md` (date, what failed with the exact error, what you tried), commit and
push it: the developer reads this repository. Never put a password, key or personal email address in that file.

## First job after setup: real sign-in for the owner

The Launchpad at `/admin` is opened by one shared password (`ADMIN_PASSWORD` in Vercel) that the developer chose
and sent in a message. It was meant for setup only. Once `launchpad/progress.md` shows setup finished (item 10),
**before any other change**, replace it with a real sign-in that belongs to the owner. Insist on this, kindly: if
the owner asks for something else first, explain in one sentence that their site is still protected by a password
someone else knows, and do this first.

- **An account for the owner:** their email address and a password **they set themselves**, typed into the sign-up
  page in their own browser. Never ask them to tell you the password, and never put it in a chat, a file or a
  commit.
- **An admin role:** store users in the database with a role (`admin` for the owner). Everything under `/admin`, and
  any editing page added later, checks for a signed-in admin, not the shared password.
- **Done properly:** passwords stored only as a slow hash (scrypt, as in `src/lib/post-password.ts`), sessions in an
  httpOnly cookie, sign-in attempts slowed down after failures, and a way back in if they forget the password (an
  emailed reset link needs a sending service and the real domain: until then, say how a reset would work and write
  it under Problems in `launchpad/progress.md`).
- **Then retire the shared password:** once the owner has signed in with their own account, remove the code that
  accepts `ADMIN_PASSWORD`, and write under Problems that the developer should delete `ADMIN_PASSWORD` (and
  `GITHUB_INVITE_TOKEN`) from Vercel. Record in `launchpad/progress.md` that the owner's own sign-in is live.

## This computer uses the live website's data

`.env.local` holds the **live** keys (from the Launchpad at `/admin`). There is one database and one media store: what
you read and change locally is the real website's content. So:

- **Before you change the database's structure, delete anything, or edit many rows at once,** make a backup:
  `node --env-file=.env.local scripts/backup-db.mjs` (it saves to `backups/`, which is never committed). If something
  goes wrong, put it back with `node --env-file=.env.local scripts/restore-db.mjs backups/<file>.json` (it shows what
  it would do; add `--yes` to do it).
- **Before any change that touches the live website** (a push, or a write to the database), tell the owner in one
  plain sentence what visitors will see change, and wait for a yes.
- **Never delete content** (posts, pages, comments, media) without a backup and the owner's clear yes.
- **Privacy:** only posts with status `publish` are public. Private posts and drafts must stay private, and
  password-protected posts stay behind their password.
- **After changing content in the database from this computer,** run
  `node --env-file=.env.local scripts/refresh-live.mjs` so the live site shows it right away (it caches content
  otherwise). Editing pages you build into the site itself should call `updateTag("content")` (from `next/cache`) in
  their Server Action after saving, so their changes show immediately without this script.
- If the keys stop working (errors about the database or a refused refresh), get fresh ones: ask the owner to open
  the Launchpad (`/admin`), click **Get a code** and tell you the code, then follow the Launchpad playbook's Phase 4
  step 3 (`curl … /admin/api/local-keys/ -o .env.local`).
- Never print, show or commit `.env.local`, `backups/` or `.data/`.

## How to work

- Show changes locally first: `npm run dev`, then open `http://localhost:3000` in the owner's browser.
- When the owner is happy: `npm run build` (fix anything that fails), commit with a clear message, and `git push`.
  Pushing to `main` puts it live in a minute or two. Then check Vercel's report on the commit:
  `gh api repos/{owner}/{repo}/commits/$(git rev-parse HEAD)/statuses --jq '.[] | select(.context | test("vercel"; "i")) | "\(.state) \(.description)"'`
  and look at the live page. Send the owner the live link once it's there.
- For bigger or riskier changes, work on a branch and push it: Vercel builds a preview for it. Merge to `main` when
  the owner approves.
- If a build fails, read the error, fix it and push again. Don't hand the owner an error.
- Ask before anything that costs money or changes the domain. You don't have access to the hosting (Vercel) settings;
  if something needs them, write it under Problems in `launchpad/progress.md`.
- Use the browser extension (Claude in Chrome or Codex's) to look at the live site and check your changes.

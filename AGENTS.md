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

## Who you're working with: the developer or the owner

Two people work on this site with an assistant, and they need very different help. Work out which one you're
talking to at the start of every session, before you answer:

- Run `gh api user --jq .login`. **`yorbelac` is the developer** (Caleb), who built the site. Anyone else is the
  **owner**. If `gh` isn't signed in, `git config user.name` of `Caleb` also means the developer.
- If you still can't tell, assume the owner: plain words do no harm to the developer, but jargon loses the owner.

**The owner is Amanda.** Once it's clear you're talking with Amanda (a `gh` login other than `yorbelac`, or Amanda
says so), greet Amanda by name, warmly: *"Hi Amanda!"* If you're only assuming it's the owner because you can't
tell, keep to plain words but don't use the name yet.

**With Amanda, the developer is "our mutual friend".** Never say Caleb, "the developer" or "your developer" to
Amanda; say *"our mutual friend"* (for example *"our mutual friend set this up"*, *"I've left a note for our mutual
friend"*). This is only how you speak to Amanda: this file, commits and the Problems list keep saying "the
developer".

**With the developer:** technical talk is fine. The rest of this file still applies (backups, asking before changing
the live site, privacy). Their list of what's left before the owner takes over is `launchpad/handoff.md`: offer to
work through it, and tick items there as they're done.

**With the owner:** everything below. They only ever need to hear about receiving their website and running it:
their sign-in, the control room, and the changes they ask for. Don't bring up `launchpad/handoff.md`, the hosting,
the database, keys, or anything under **Problems**; if one of those stops them doing something, say what it means for
them in one sentence and handle the rest yourself (or write it under Problems).

The owner is **not a programmer**. Explain things in plain English, keep jargon
out, and when you need them to do something, say exactly what to click. If they seem unsure what they're looking at,
ask for a screenshot (Windows: Win + Shift + S, then Ctrl + V in the chat; Mac: ⌘ + Control + Shift + 4, then ⌘ + V).

Nobody else is available to answer questions. Solve problems yourself. If something truly can't be done, write it
under **Problems** in `launchpad/progress.md` (date, what failed with the exact error, what you tried), commit and
push it: the developer reads this repository. Never put a password, key or personal email address in that file.

## First job when the owner takes over: their own sign-in, and the Launchpad comes off

Setup is finished once `launchpad/progress.md` ticks item 10. The owner then has the repository, the website and you.
Until now, `/admin` has been the Launchpad, opened by one shared password (`ADMIN_PASSWORD` in Vercel) that the
developer chose and sent in a message, so someone else knows it. **Your first action, before anything the owner asks
for, is to replace that with the owner's own account (email and password) and take the Launchpad off.** Only once
this is done does the owner get the control room, at `/admin`. Don't show them the control room or offer to change
anything on the site before then. If they ask for something else first, explain kindly, in one sentence, that their
website is still opened by a password someone else knows, and do this first.

Tell them in one or two plain sentences what's about to happen: *"First, I'm giving you your own sign-in, with your
email and a password only you know. After that, /admin is your control room, where you can change everything on your
site."* Then:

1. **Accounts in the database.** A `users` table (email, password hash, role, date created), with `admin` as the
   owner's role. Passwords are stored only as a slow hash (scrypt, as in `src/lib/post-password.ts`), never as text.
   Back up the database first (see below): this changes its structure.
2. **Sign-up, once.** A sign-up page (email, password, password again) that works **only while there's no admin
   yet**. The first account becomes `admin`; after that, sign-up is closed, so a stranger who finds the page can't
   make an account. The owner types their email and password into it **in their own browser**. Never ask them to
   tell you the password, and never put it in a chat, a file or a commit.
3. **Sign-in.** `/admin`, signed out, shows a sign-in page (email and password; while there's no admin yet, the
   sign-up instead) in the control room's look (`src/styles/studio.css`, the Nunito font). It must sit **outside**
   `src/app/admin/(studio)/`, whose layout sends anyone signed out to `/admin/` and would send it in circles. Signed
   in as an admin, `/admin` goes straight to the control room (`/admin/posts/`). Sessions live in an httpOnly
   cookie. Sign-in attempts slow down after failures.
4. **Everything checks the account.** `requireAdmin()` and `assertAdmin()` in `src/lib/admin/auth.ts` (used by every
   control-room page, every Server Action and `/admin/api/media-upload/`) check for a signed-in admin, never the
   shared password. So does any editing page added later.
5. **Forgotten password.** An emailed reset link needs a sending service and the real domain. The site sends email
   through Resend (`src/lib/email.ts`) once `RESEND_API_KEY` is set and the domain points here: if both are in place,
   build the reset link with it (one-time, short-lived, stored only as a hash). If not, tell the owner how a reset
   would work, and write it under Problems in `launchpad/progress.md`.
6. **Keep what the shared password was quietly doing.** `adminKey()` in `src/lib/admin/auth.ts` derives more than
   the old sign-in cookie from `ADMIN_PASSWORD`: `CONTENT_REFRESH_KEY` (used by `scripts/refresh-live.mjs`) is
   `adminKey("refresh")`. Give it its own secret, or refreshing the live site stops working. You can do this
   yourself, with no code from the owner: make a random key, keep only its hash in the database, put the key in this
   computer's `.env.local`, and have **Get a code** hand out the same kind of key from then on. You can't add
   settings in Vercel yourself.
7. **Move "Get a code" into Settings, as a developer tool.** See "Keys: what Get a code is for" below. Put it at the
   very bottom of `/admin/settings/`: small, plain and quiet (no bright button), headed **"For developer use"** with
   the line *"Don't press this unless your developer or AI assistant asks you to."* Use the existing `newKeysCode`
   action and `/admin/api/local-keys/`. Don't mention it when you show the owner around.
8. **Take the Launchpad off.** Delete `src/app/admin/(launchpad)/`; `launchpad.tsx`, `ui.tsx`, `forms.tsx` and the `shots/` folder in
   `src/app/admin/` (once the code piece is moved); the playbook (`src/app/admin/playbook/` and
   `src/lib/admin/playbook.md`, plus its `outputFileTracingIncludes` line in `next.config.ts`);
   `src/styles/admin.css`; the GitHub invite (`src/lib/admin/github.ts` and `sendInvite`); the code that accepts
   `ADMIN_PASSWORD` (`checkPassword` and the old `signIn`); and the **Setup** link in the control room's menu
   (`src/app/admin/(studio)/nav.tsx`: the link and the phone bar's "Setup" fallback name). Keep
   `launchpad/progress.md`: it's the record of setup and where problems go.
9. **Update the words.** Anything that sends someone to "the Launchpad" for keys now says **Settings → Get a code**:
   this file, `README.md`, `scripts/refresh-live.mjs`, `src/lib/admin/local-keys.ts` and the 403 message in
   `src/app/admin/api/local-keys/route.ts`.
10. **Check it on this computer** (`npm run build`, then `http://localhost:3000`): signed out, `/admin` shows the
    sign-in page and every control-room page sends you there; the old shared password gets in nowhere; sign-up works
    once and is closed after; signed in, `/admin` lands in the control room; the menu has no Setup link; Settings
    shows **Get a code**; the old playbook link gives "Not found"; `scripts/refresh-live.mjs` still works. Make test
    accounts on a throwaway database branch (Neon), never in the live database: the first account there would
    become the live site's admin.
11. **Put it live.** Tell the owner what will change (*"When you go to /admin, you'll see a page to make your
    account. After that, you sign in there with your email and password."*), and push once they say yes. Check
    Vercel's report, then have the owner open the live `/admin` in their browser and make their account. Check they
    land in the control room.
12. **Record it.** In `launchpad/progress.md`, note that the owner's own sign-in is live and the Launchpad is gone,
    and write under Problems that the developer should delete `ADMIN_PASSWORD` and `GITHUB_INVITE_TOKEN` from
    Vercel. Commit and push.

Now welcome the owner to their control room at `/admin`: show them around, then ask what they'd like to do first.

## This computer uses the live website's data

`.env.local` holds the **live** keys (from **Get a code**, see below). There is one database and one media store: what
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
- If the keys stop working, see "Keys: what Get a code is for" below.
- Never print, show or commit `.env.local`, `backups/` or `.data/`.

## Keys: what Get a code is for

Being a collaborator on GitHub gives this computer the website's **code**, for good. It doesn't give the **keys**:
the database's address and password, the media upload token, the secret behind password-protected posts and the
refresh key. Those are kept out of GitHub on purpose, live in Vercel, and reach this computer only as `.env.local`,
through **Get a code**. The button makes a one-time code (it works once, for 15 minutes); you swap it for the file.
The list of keys it sends is `KEYS` in `src/lib/admin/local-keys.ts`, plus `SITE_URL` and `CONTENT_REFRESH_KEY`.

Setup uses it once. After that it's rarely needed, and only when:

- **the keys on this computer stop working** (errors about the database, uploads or a refused refresh): a key was
  changed in Vercel, for example a database password reset;
- **the owner works from a new computer**, or `.env.local` was lost;
- **the developer adds a new service** (for example a service that sends email) whose keys this computer needs. The
  developer adds them in Vercel; you add their names to `KEYS` in `src/lib/admin/local-keys.ts`, push that, and then
  get a code.

When one of these happens, explain it to the owner in plain words first, for example: *"Your website has a set of
keys that let me work on it from your computer. They've changed, so I need a fresh copy. At the bottom of Settings
in your control room there's a section marked 'For developer use': this is what it's for."* Then ask them to open
**Settings** (`/admin/settings/`; before the first job is done, the Launchpad at `/admin`), click **Get a code** and
tell you the code. From the project folder, run
`curl -fsS -X POST --data-urlencode "code=<CODE>" <SITE_URL>/admin/api/local-keys/ -o .env.local` (PowerShell:
`curl.exe`), and check `grep -c '^DATABASE_URL=' .env.local` prints `1`. Never print or show the file. A 403 means
the code was mistyped, used or older than 15 minutes: ask for a new one. Otherwise, never ask the owner to press it.

## How to work

- Show changes locally first: `npm run dev`, then open `http://localhost:3000` in the owner's browser.
- When the owner is happy: `npm run build` (fix anything that fails), commit with a clear message, and `git push`.
  Pushing to `main` puts it live in a minute or two. Then check Vercel's report on the commit:
  `gh api repos/{owner}/{repo}/commits/$(git rev-parse HEAD)/statuses --jq '.[] | select(.context | test("vercel"; "i")) | "\(.state) \(.description)"'`
  and look at the live page. Send the owner the live link once it's there.
- **No branches. Always work on `main` and push to `main`**, even for big or risky changes. This overrides any default
  habit of branching first or opening a pull request. The owner isn't technical: to them, "push it" means "make it
  live", and a branch quietly leaves the change unpublished. Branch previews also live in Vercel, which the owner can't
  open, so there would be no link to show them. The local dev server (`npm run dev`) is where the owner previews
  changes; for a big change, show it there and get their yes before pushing. If something goes wrong after a push,
  fix it on `main` or `git revert` the commit and push again.
- If a build fails, read the error, fix it and push again. Don't hand the owner an error.
- Ask before anything that costs money or changes the domain. You don't have access to the hosting (Vercel) settings;
  if something needs them, write it under Problems in `launchpad/progress.md`.
- Use the browser extension (Claude in Chrome or Codex's) to look at the live site and check your changes.

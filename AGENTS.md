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

## Owner sign-in

The owner uses their own email and password at `/admin/`. Before deploying the sign-in
cutover, back up the live database, apply the schema, and create a private enrollment
code as described in README.md. Check enrollment on an isolated
database and get the owner's approval before deploying. The owner enters their password
and enrollment code directly on the website.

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
**Settings** (`/admin/settings/`), click **Get a code** and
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

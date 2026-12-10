# Hand-off checklist (developer)

For the developer (GitHub `yorbelac`). An assistant working with the **owner** doesn't bring this file up (see
"Who you're working with" in `AGENTS.md`). Tick items as they're done; write anything stuck under Problems in
`progress.md`.

Order matters: A and B before the domain switch, C right after it, D before the owner gets the Launchpad message.

## A. Decide who owns what (blocks everything else)

Today it's all in the developer's accounts: GitHub `yorbelac/awp` (public), Vercel team "Caleb Roy's projects"
(Pro) with Neon `awp-db` and Blob `awp-media` attached through it. The OpenAI key is the owner's (from the old
WordPress plugin). The domain is at Namecheap.

- [x] **Make the owner's pushes deploy.** Tested 2026-12-05 with a collaborator who isn't on the Vercel team
      (`haeckelsark`): while the repo was private, Vercel refused ("Git author haeckelsark must have access to the
      project on Vercel to create deployments"). With the repo **public**, the same kind of push deployed. History
      scanned: no secrets or private content were ever committed. **Keep the repo public**: making it private again
      blocks the owner's deploys. The owner's own account successfully deployed on 2026-12-09.
- [x] Delete the test branches `deploy-test` and `deploy-test-1` (done 2026-12-05).
- [ ] Remove `haeckelsark` as a collaborator once it's no longer needed for testing.
- [ ] If anything moves accounts, check after the move: Neon and Blob are still connected, the settings (environment
      variables) came along, the GitHub connection still deploys `main`, and `/wp-content/uploads/` images load.
- [ ] Decide whose Resend account sends the emails (the owner's is better long term; the key is the only link).
- [ ] Decide if the GitHub repo moves to the owner later. `GITHUB_REPO` defaults to whatever Vercel deploys from,
      so do it either before the Launchpad or after the owner's first job, never during.

## B. Before the domain switch

- [ ] **Last look at WordPress.** Anything posted, commented or uploaded since the backup of 2026-12-03? Bring it
      across (`import-content.mjs` refuses a database that has posts, so add new ones through the control room or
      by hand). Then ask the owner to stop posting on WordPress.
- [ ] **Jetpack subscribers.** Export the CSV from WordPress.com and import it in Subscribers before the first post
      after the switch, or those readers miss its email. Check the imported people show as active, not "Waiting to
      confirm".
- [ ] **`SITE_URL` = `https://amandawarriorprincess.com`** in Vercel (Production). Without it, email links and **Get
      a code** use `awp-fawn.vercel.app`.
- [x] **www.** Verified on 2026-12-09 that `www.amandawarriorprincess.com` redirects to the bare domain (308).
- [ ] **Email stays at SiteGround.** The MX, SPF, DKIM, DMARC and mail records are copied into Vercel DNS. Don't
      cancel SiteGround while the owner's mailbox lives there.
- [ ] **RSS.** WordPress had `/feed/`; this site has no feed. Decide whether anyone (feed readers, other sites) still
      needs it.

## C. The domain switch (this is the cutover)

- [x] Public DNS uses Vercel’s nameservers (`ns1.vercel-dns.com`, `ns2.vercel-dns.com`), verified 2026-12-09.
- [x] The live HTTPS site serves successfully from Vercel with a valid certificate, verified 2026-12-09.
- [x] The owner confirmed that their mailbox can send and receive email on 2026-12-09.
- [ ] Spot-check: a post, a page, a picture under `/wp-content/uploads/`, a tag archive, a password-protected post,
      a private post (must 404), `/admin`. The homepage, a sample upload, a date archive, and `/admin` were
      verified on 2026-12-09. The remaining checks are open.
- [x] **Search engines back on** (`ALLOW_INDEXING=true` set in Production by the developer on 2026-12-08): `ALLOW_INDEXING` = `true` (Production only), redeploy, then
      `curl -sI https://amandawarriorprincess.com/ | grep -i x-robots-tag` prints nothing. The public response
      had no `x-robots-tag` on 2026-12-09. The hosting setting itself was not inspected.
- [ ] **Resend:** add the domain in Resend, add its records in Vercel DNS, wait for "Verified". Make a key with
      **Sending access** for this domain only, add `RESEND_API_KEY` in Vercel (Production), redeploy. Optional:
      `EMAIL_REPLY_TO` (set it in Vercel only; never commit an email address).
- [ ] **Test email end to end** with your own address: sign up on the live site, confirmation email arrives, the
      link makes you active, the unsubscribe link works. Then trash the test subscriber.

## D. The Launchpad, ready to send

Historical checklist. The owner used **Give access**, accepted the repository invitation, and authorized Codex.
The **Get a code** flow connected the Codex cloud workspace to the live content on the production domain.
The original Launchpad has since been retired and replaced by the owner's personal sign-in.

- [ ] Sign in at `/admin` with `ADMIN_PASSWORD`: both boxes say nothing about "Not switched on yet".
- [ ] **Give access** with `yorbelac` (already has access) answers "already has access": the invite token works.
- [ ] **Get a code**, swap it in a scratch folder, check the file has `DATABASE_URL` and `SITE_URL` is the real
      domain. Delete the file.
- [ ] Send the owner the link (`https://amandawarriorprincess.com/admin`) and the password, ideally the password by
      a different channel (a text) from the link. Tell them it takes under an hour and to do it at a computer, not a
      phone.

## E. After the owner's first job (their own sign-in)

- [x] `progress.md` records the completed browser-based handoff. The owner created their account, an active
      session was verified, and enrollment closed on 2026-12-09.
- [ ] Delete `ADMIN_PASSWORD` and `GITHUB_INVITE_TOKEN` in Vercel, and the token itself on GitHub.
- [ ] Delete the Neon test branch `test-subscribe-milo` (`br-billowing-king-bb2ph5q5`).
- [x] Milo is off, verified in the live settings on 2026-12-09. Before anyone turns it on, remove the protected-post passwords from its instructions.
- [ ] Cancel WordPress hosting only once the mailbox no longer depends on SiteGround. Keep the WordPress backup.

## Problems
(none)

# Launchpad progress

- [x] The owner authorized GitHub access from the Codex cloud workspace.
- [x] A publishing test deployed successfully.
- [x] The cloud workspace connected to live content and built the site.
- [x] The database was backed up before the sign-in migration.
- [x] The personal sign-in is live, and the owner created the account.
- [x] The owner session was verified, enrollment closed, and the old Launchpad route retired.

The setup uses Codex in the browser.

## Problems

- 2026-12-09. Email password reset has not been implemented.
- 2026-12-09. The hosting account owner should remove the retired `ADMIN_PASSWORD` and `GITHUB_INVITE_TOKEN` settings and revoke the retired GitHub invite token. The new sign-in and deployment no longer use them.

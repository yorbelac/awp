/**
 * Gives a GitHub account access to this site's code, so the owner's AI assistant can change it.
 *
 * Needs GITHUB_INVITE_TOKEN in Vercel: a fine-grained personal access token for this one
 * repository with "Administration: Read and write" (and nothing else). The repository comes
 * from Vercel's own GIT settings, or GITHUB_REPO ("owner/name") if set.
 *
 * On a personal repository every collaborator gets write access: they can push, but can't
 * change the repository's settings or delete it. GitHub sends an invitation, which the owner's
 * assistant accepts with their own GitHub login.
 */
import "server-only";

export function repoName(): string | undefined {
  if (process.env.GITHUB_REPO) return process.env.GITHUB_REPO;
  const owner = process.env.VERCEL_GIT_REPO_OWNER;
  const slug = process.env.VERCEL_GIT_REPO_SLUG;
  return owner && slug ? `${owner}/${slug}` : undefined;
}

export function inviteConfigured(): boolean {
  return Boolean(process.env.GITHUB_INVITE_TOKEN && repoName());
}

// GitHub usernames: letters, digits and single hyphens, not at either end, at most 39 long.
const USERNAME = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

export type InviteResult =
  | { ok: true; status: "invited" | "already"; login: string }
  | { ok: false; message: string };

async function github(path: string, init: RequestInit = {}) {
  return fetch(`https://api.github.com${path}`, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${process.env.GITHUB_INVITE_TOKEN}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "awp-launchpad",
      ...init.headers,
    },
    cache: "no-store",
  });
}

export async function inviteCollaborator(input: string): Promise<InviteResult> {
  const username = input.trim().replace(/^@/, "");
  if (!USERNAME.test(username)) {
    return { ok: false, message: "That doesn't look like a GitHub username. It's letters, numbers and dashes, with no spaces." };
  }
  const repo = repoName();
  if (!process.env.GITHUB_INVITE_TOKEN || !repo) {
    return { ok: false, message: "Invites aren't switched on for this site yet (GITHUB_INVITE_TOKEN is missing)." };
  }

  const user = await github(`/users/${encodeURIComponent(username)}`);
  if (user.status === 404) return { ok: false, message: `There's no GitHub account called "${username}". Check the spelling.` };
  if (!user.ok) return { ok: false, message: `GitHub didn't answer as expected (${user.status}). Try again in a minute.` };
  const { login } = (await user.json()) as { login: string };

  // Already has access (the repo's owner counts)? This also proves the token works.
  const check = await github(`/repos/${repo}/collaborators/${encodeURIComponent(login)}`);
  if (check.status === 204) return { ok: true, status: "already", login };
  if (check.status === 401 || check.status === 403) {
    return { ok: false, message: `The invite key was refused by GitHub (${check.status}). It may have expired.` };
  }

  const res = await github(`/repos/${repo}/collaborators/${encodeURIComponent(login)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  // 201: invitation created (or refreshed). 204: already a collaborator.
  if (res.status === 201) return { ok: true, status: "invited", login };
  if (res.status === 204) return { ok: true, status: "already", login };
  if (res.status === 401 || res.status === 403) {
    return { ok: false, message: `The invite key was refused by GitHub (${res.status}). It may have expired.` };
  }
  return { ok: false, message: `GitHub refused the invite (${res.status}). Try again in a minute.` };
}

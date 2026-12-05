import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { connection } from "next/server";
import { adminConfigured, adminKey, sameString } from "@/lib/admin/auth";
import { repoName } from "@/lib/admin/github";

/**
 * The setup playbook for the owner's AI assistant (src/lib/admin/playbook.md), filled in with
 * this site's address and repository. The link carries a key derived from ADMIN_PASSWORD and
 * is only shown at /admin after signing in.
 */
export async function GET(request: Request, ctx: RouteContext<"/admin/playbook/[key]">) {
  await connection();
  const { key } = await ctx.params;
  if (!adminConfigured() || !sameString(key, adminKey("playbook"))) {
    return new Response("Not found\n", { status: 404 });
  }
  const origin = new URL(request.url).origin;
  const repo = repoName() ?? "OWNER/REPO";
  const text = (await readFile(join(process.cwd(), "src", "lib", "admin", "playbook.md"), "utf8"))
    .replaceAll("{{SITE}}", origin)
    .replaceAll("{{REPO}}", repo)
    .replaceAll("{{REPO_NAME}}", repo.split("/")[1] ?? "website");
  return new Response(text, {
    headers: { "Content-Type": "text/markdown; charset=utf-8", "Cache-Control": "no-store" },
  });
}

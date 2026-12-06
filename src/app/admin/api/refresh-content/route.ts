import { revalidateTag } from "next/cache";
import { adminConfigured, adminKey, sameString } from "@/lib/admin/auth";

/**
 * Makes the live site show database changes right away. The site caches all its content
 * (src/lib/content), so an edit made straight in the database only shows after this or the
 * next deploy. Called by scripts/refresh-live.mjs with CONTENT_REFRESH_KEY from .env.local.
 */
export async function POST(request: Request) {
  const auth = request.headers.get("authorization") ?? "";
  const key = auth.replace(/^Bearer\s+/i, "");
  if (!adminConfigured() || !key || !sameString(key, adminKey("refresh"))) {
    return new Response("Not allowed\n", { status: 403 });
  }
  revalidateTag("content", { expire: 0 });
  revalidateTag("milo", { expire: 0 });
  return Response.json({ ok: true, refreshed: "content" });
}

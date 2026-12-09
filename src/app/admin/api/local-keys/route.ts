import { redeemCode } from "@/lib/admin/local-keys";

/**
 * The owner's AI assistant swaps a one-time code from /admin for the site's keys:
 *
 *   curl -fsS -X POST --data-urlencode "code=ABCDE-FGHJK" https://<site>/admin/api/local-keys/ -o .env.local
 *
 * The reply is the .env.local file itself. A wrong, used or expired code gets a 403.
 */
export async function POST(request: Request) {
  let code = "";
  const type = request.headers.get("content-type") ?? "";
  if (type.includes("application/json")) {
    code = String(((await request.json().catch(() => ({}))) as { code?: unknown }).code ?? "");
  } else {
    code = String((await request.formData().catch(() => null))?.get("code") ?? "");
  }

  const file = await redeemCode(code, new URL(request.url).origin);
  if (!file) {
    await new Promise((r) => setTimeout(r, 800));
    return new Response("That code is wrong, already used, or expired. Get a new one in admin Settings.\n", {
      status: 403,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  return new Response(file, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}

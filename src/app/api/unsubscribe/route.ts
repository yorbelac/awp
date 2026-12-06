import { setSubscribedByToken } from "@/lib/subscribers";

/**
 * One-click unsubscribe (RFC 8058): the "Unsubscribe" button Gmail, Apple Mail and others show
 * beside the sender posts here, as the List-Unsubscribe header in each email says.
 */
export async function POST(request: Request) {
  const token = new URL(request.url).searchParams.get("t") ?? "";
  const ok = await setSubscribedByToken(token, false);
  return new Response(ok ? "Unsubscribed." : "Unknown link.", { status: ok ? 200 : 404 });
}

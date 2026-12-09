export function GET() {
  return new Response("Not found\n", {
    status: 404,
    headers: { "Cache-Control": "no-store" },
  });
}

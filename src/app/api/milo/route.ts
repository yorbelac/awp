import { miloDb, PLUGIN_RULES, readMiloSettings } from "@/lib/milo";

/**
 * Milo's answers. The chat window sends the conversation so far and the text of the page the
 * visitor is on, as the WordPress plugin did; this asks OpenAI and saves both sides of the chat
 * to milo_messages (read them at /admin/milo).
 *
 * Limits keep a misbehaving visitor or robot from running up the OpenAI bill.
 */

const MAX_MESSAGE = 2000; // characters a visitor can type
const MAX_HISTORY = 40; // messages sent back to OpenAI
const MAX_PAGE = 6000; // characters of the page's text, as the plugin cut it
const PER_CHAT_PER_DAY = 60;
const SITE_PER_HOUR = 300;

type Msg = { role: "user" | "assistant"; content: string };

const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function POST(request: Request) {
  const key = process.env.OPENAI_API_KEY;
  const settings = await readMiloSettings();
  if (!settings?.enabled || !key) return fail("Milo is resting right now. Please try again later.", 503);

  let body: { conversationId?: unknown; messages?: unknown; page?: unknown };
  try {
    body = await request.json();
  } catch {
    return fail("Bad request.", 400);
  }

  const conversationId = typeof body.conversationId === "string" ? body.conversationId : "";
  if (!/^conv_[a-z0-9]{6,24}$/.test(conversationId)) return fail("Bad request.", 400);

  const messages: Msg[] = (Array.isArray(body.messages) ? body.messages : [])
    .filter(
      (m): m is Msg =>
        !!m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim() !== "",
    )
    .slice(-MAX_HISTORY)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 8000) }));
  const last = messages.at(-1);
  if (!last || last.role !== "user") return fail("Bad request.", 400);
  if (last.content.length > MAX_MESSAGE) return fail(`Please keep messages under ${MAX_MESSAGE} characters.`, 400);

  const page = typeof body.page === "string" ? body.page.slice(0, MAX_PAGE + 200) : "";

  const sql = miloDb();
  const [{ chat, site }] = await sql`
    select count(*) filter (where conversation_id = ${conversationId} and time > now() - interval '1 day')::int as chat,
           count(*) filter (where time > now() - interval '1 hour')::int as site
    from milo_messages where role = 'user' and time > now() - interval '1 day'`;
  if (chat >= PER_CHAT_PER_DAY || site >= SITE_PER_HOUR) {
    return fail("Milo needs a little rest. Please come back later.", 429);
  }

  await sql`insert into milo_messages (conversation_id, time, role, message) values (${conversationId}, now(), 'user', ${last.content})`;

  const system = `${PLUGIN_RULES}${settings.instructions}\n\n${page}`;
  let reply: string;
  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: settings.model || "gpt-4o-mini", messages: [{ role: "system", content: system }, ...messages], max_tokens: 1000 }),
      signal: AbortSignal.timeout(60_000),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(`OpenAI ${res.status}: ${data?.error?.code ?? data?.error?.message ?? "error"}`);
    reply = String(data.choices?.[0]?.message?.content ?? "").trim();
    // The plugin told it not to, but strip ```html fences if they slip through.
    reply = reply.replace(/^```[a-z]*\s*/i, "").replace(/\s*```$/, "");
    if (!reply) throw new Error("OpenAI sent an empty answer");
  } catch (e) {
    console.error("Milo:", e instanceof Error ? e.message : e);
    return fail("Sorry, I couldn't answer just now. Please try again.", 502);
  }

  await sql`insert into milo_messages (conversation_id, time, role, message) values (${conversationId}, now(), 'assistant', ${reply})`;
  return Response.json({ reply });
}

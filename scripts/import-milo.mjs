#!/usr/bin/env node
/**
 * Carries Milo (the WordPress chat plugin simpleWpGPT) over from the WordPress backup: its chats
 * (table gpt_chat_logs) into milo_messages, and its settings into settings['milo'].
 *
 *   node --env-file=.env.local scripts/import-milo.mjs <backup folder>/db.sql [--replace]
 *
 * The OpenAI key stored by the plugin is left behind on purpose. Refuses to run if chats were
 * already imported, unless --replace (which wipes milo_messages first).
 */
import { neon } from "@neondatabase/serverless";
import { readFile } from "node:fs/promises";

const [file, flag] = process.argv.slice(2);
const replace = flag === "--replace";
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!file || !url) {
  console.error("Usage: node --env-file=.env.local scripts/import-milo.mjs <backup>/db.sql [--replace]");
  process.exit(1);
}

const dump = await readFile(file, "utf8");

/** Rows of one table from a mysqldump, as objects keyed by column name. */
function table(name) {
  const create = dump.match(new RegExp("CREATE TABLE `(\\w+_" + name + ")` \\(([\\s\\S]*?)\\n\\)"));
  if (!create) return [];
  const cols = [...create[2].matchAll(/^\s+`(\w+)`/gm)].map((m) => m[1]);
  const rows = [];
  for (const m of dump.matchAll(new RegExp("INSERT INTO `" + create[1] + "` VALUES ", "g"))) {
    let i = m.index + m[0].length;
    while (dump[i] !== ";") {
      while (dump[i] === "," || dump[i] === "\n") i++;
      i++; // (
      const row = [];
      for (;;) {
        if (dump[i] === "'") {
          let v = "";
          i++;
          for (;;) {
            const c = dump[i];
            if (c === "\\") {
              const n = dump[i + 1];
              v += n === "n" ? "\n" : n === "r" ? "\r" : n === "t" ? "\t" : n === "0" ? "\0" : n;
              i += 2;
            } else if (c === "'") {
              if (dump[i + 1] === "'") (v += "'"), (i += 2);
              else {
                i++;
                break;
              }
            } else (v += c), i++;
          }
          row.push(v);
        } else {
          let j = i;
          while (dump[j] !== "," && dump[j] !== ")") j++;
          const raw = dump.slice(i, j);
          row.push(raw === "NULL" ? null : Number(raw));
          i = j;
        }
        if (dump[i] === ",") i++;
        else if (dump[i] === ")") {
          i++;
          break;
        }
      }
      rows.push(Object.fromEntries(cols.map((c, k) => [c, row[k]])));
    }
  }
  return rows;
}

// The plugin saved text with PHP's addslashes, so quotes come out as \' : undo that.
const unslash = (s) => String(s ?? "").replace(/\\(.)/g, "$1");
// WordPress stores local times without a zone; the site's timezone is America/Chicago, but the
// plugin used current_time('mysql') in UTC on this server (gmt_offset 0).
const utc = (t) => new Date(t.replace(" ", "T") + "Z").toISOString();

const logs = table("gpt_chat_logs");
const options = Object.fromEntries(table("options").map((o) => [o.option_name, o.option_value]));

const settings = {
  headerColor: options.gpt_chatbot_header_color || "#34495e",
  accentColor: "#f472b6",
  headerText: unslash(options.gpt_chatbot_header_text),
  greeting: unslash(options.gpt_chatbot_greeting_message),
  buttonText: unslash(options.gpt_chatbot_toggle_button_text),
  model: options.gpt_chatbot_model || "gpt-4o-mini",
  instructions: unslash(options.gpt_chatbot_instructions),
  enabled: false,
};

const sql = neon(url);
const [{ n }] = await sql`select count(*)::int as n from milo_messages`;
if (n > 0 && !replace) {
  console.error(`Milo already has ${n} messages. Re-run with --replace to wipe and import again.`);
  process.exit(1);
}

const q = [];
if (replace) q.push(sql`delete from milo_messages`);
for (const m of logs) {
  q.push(sql`insert into milo_messages (conversation_id, time, role, message, wp_user_id, archived)
             values (${m.conversation_id}, ${utc(m.time)}, ${m.message_type === "user" ? "user" : "assistant"},
                     ${unslash(m.message)}, ${m.user_id ?? 0}, ${m.archived === 1})`);
}
q.push(sql`insert into settings (key, value) values ('milo', ${JSON.stringify(settings)}::jsonb)
           on conflict (key) do update set value = excluded.value`);
await sql.transaction(q);

const convs = new Set(logs.map((m) => m.conversation_id)).size;
console.log(`Imported ${logs.length} Milo messages in ${convs} conversations, and Milo's settings.`);

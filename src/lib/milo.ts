/**
 * Milo, the chat assistant from the WordPress site (the simpleWpGPT plugin), on this site.
 *
 * Settings live in settings['milo'] (edited at /admin/milo/settings), chats in milo_messages.
 * Answers come from OpenAI with the key in OPENAI_API_KEY, the same key the plugin used.
 * Milo shows on the site only when it's switched on in its settings AND the key is set.
 *
 * Unlike the plugin, the instructions never reach the visitor's browser: they stay on the server.
 */
import "server-only";
import { neon } from "@neondatabase/serverless";
import { cacheLife, cacheTag } from "next/cache";

export type MiloSettings = {
  headerColor: string;
  accentColor: string;
  headerText: string;
  greeting: string;
  buttonText: string;
  model: string;
  instructions: string;
  enabled: boolean;
};

/** What the chat window in the visitor's browser needs: no instructions. */
export type MiloPublic = Pick<MiloSettings, "headerColor" | "accentColor" | "headerText" | "greeting" | "buttonText">;

export function miloDb() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set.");
  return neon(url);
}

export async function readMiloSettings(): Promise<MiloSettings | null> {
  if (!process.env.DATABASE_URL) return null;
  const rows = await miloDb()`select value from settings where key = 'milo'`;
  return (rows[0]?.value as MiloSettings | undefined) ?? null;
}

/** The chat window's look, or null when Milo is off. Cached until the "milo" tag changes. */
export async function getMiloPublic(): Promise<MiloPublic | null> {
  "use cache: remote"; // shared by all servers; see src/lib/content/index.ts
  cacheLife("max");
  cacheTag("milo");
  const s = await readMiloSettings();
  if (!s?.enabled || !process.env.OPENAI_API_KEY) return null;
  return {
    headerColor: s.headerColor,
    accentColor: s.accentColor,
    headerText: s.headerText,
    greeting: s.greeting,
    buttonText: s.buttonText,
  };
}

/** The rules the plugin always put before the owner's own instructions, word for word. */
export const PLUGIN_RULES = `**Custom Instructions for GPT:**
1. **Response Format**: Always respond using HTML formatting for any lists or structured data without including any code block markers, such as \`\`\`html.
2. **No Code Block Markers**: When providing HTML code, ensure that it is presented plainly without any surrounding code block delimiters or additional formatting that would interfere with the HTML rendering.
3. **Content Guidelines**: Ensure that the HTML generated is semantically correct and adheres to standard HTML practices. Focus on clarity and usability in the HTML output.
4. **Use Cases**: If a user requests data representation (like a table or list), generate the appropriate HTML structure while explicitly avoiding the use of any formatting markers.
5. **User Engagement**: If the conversation involves user queries about data or information, provide concise HTML responses that can be directly implemented without modification.
6. **Structured Data**: Avoid tables, use lists instead.

Additional Custom Instructions:
`;

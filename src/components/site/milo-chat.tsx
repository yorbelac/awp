"use client";

/**
 * Milo's chat window, as the WordPress plugin (simpleWpGPT, gpt-chat.js) drew it: same
 * markup and ids, styled by its own stylesheet (src/styles/wp/gpt-chat.css).
 *
 * Like the plugin, the chat is kept in this browser and starts over after 24 hours, and Milo
 * is told what's on the page the visitor is reading. Milo answers in HTML; only simple
 * formatting from it is shown (no scripts, images or styles).
 */
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { MiloPublic } from "@/lib/milo";

type Msg = { role: "user" | "assistant"; content: string; error?: boolean };
type Saved = { id: string; started: number; messages: Msg[] };

const STORE = "miloChat";
const DAY_MS = 24 * 3600 * 1000;

const newId = () => `conv_${Math.random().toString(36).slice(2, 11).padEnd(9, "0")}`;

/** The text of the page the visitor is reading, as the plugin sent it (cut at 6000 characters). */
function pageContext() {
  const main = document.querySelector("article") ?? document.querySelector("#main");
  let text = (main as HTMLElement | null)?.innerText.trim() ?? "";
  if (text.length > 6000) text = `${text.slice(0, 6000)}... (content truncated)`;
  return `\nCurrent Page Information:\nURL: ${location.href}\nTitle: ${document.title}\nContent: ${text}\n`;
}

const ALLOWED = new Set(["P", "BR", "UL", "OL", "LI", "STRONG", "B", "EM", "I", "U", "A", "H3", "H4", "H5", "H6", "BLOCKQUOTE", "CODE"]);
const DROPPED = new Set(["SCRIPT", "STYLE", "IFRAME", "OBJECT", "EMBED", "TEMPLATE", "NOSCRIPT", "SVG", "MATH"]);

/** Milo's HTML with only plain formatting kept. Plain text keeps its line breaks. */
function safeHtml(html: string): string {
  if (!/<[a-z][^>]*>/i.test(html)) {
    const div = document.createElement("div");
    div.textContent = html;
    return div.innerHTML.replace(/\n/g, "<br>");
  }
  const doc = new DOMParser().parseFromString(html, "text/html");
  const out = document.createElement("div");
  const copy = (from: Node, to: Node) => {
    for (const n of Array.from(from.childNodes)) {
      if (n.nodeType === Node.TEXT_NODE) to.appendChild(document.createTextNode(n.textContent ?? ""));
      else if (n.nodeType === Node.ELEMENT_NODE) {
        const el = n as Element;
        if (DROPPED.has(el.tagName)) continue;
        if (!ALLOWED.has(el.tagName)) {
          copy(el, to);
          continue;
        }
        const c = document.createElement(el.tagName);
        if (el.tagName === "A") {
          const href = el.getAttribute("href") ?? "";
          if (/^(https?:|mailto:)/i.test(href) || /^\/(?!\/)/.test(href)) {
            c.setAttribute("href", href);
            if (/^https?:/i.test(href)) {
              c.setAttribute("target", "_blank");
              c.setAttribute("rel", "noopener noreferrer");
            }
          }
        }
        copy(el, c);
        to.appendChild(c);
      }
    }
  };
  copy(doc.body, out);
  return out.innerHTML;
}

export function MiloChat({ settings }: { settings: MiloPublic }) {
  const greeting: Msg = { role: "assistant", content: settings.greeting };
  const [open, setOpen] = useState(false);
  const [chat, setChat] = useState<Saved | null>(null);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const body = useRef<HTMLDivElement>(null);

  // Load the chat kept in this browser, or start a fresh one (after 24 hours too).
  useEffect(() => {
    let saved: Saved | null = null;
    try {
      saved = JSON.parse(localStorage.getItem(STORE) ?? "null");
    } catch {}
    const fresh = !saved || !Array.isArray(saved.messages) || Date.now() - saved.started > DAY_MS;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is only readable after mounting
    setChat(fresh ? { id: newId(), started: Date.now(), messages: [{ role: "assistant", content: settings.greeting }] } : saved);
  }, [settings.greeting]);

  useEffect(() => {
    if (chat) localStorage.setItem(STORE, JSON.stringify(chat));
  }, [chat]);

  useEffect(() => {
    if (body.current) body.current.scrollTop = body.current.scrollHeight;
  }, [chat, typing, open]);

  if (!chat) return null;

  async function send() {
    const text = input.trim();
    if (!text || typing || !chat) return;
    const messages: Msg[] = [...chat.messages, { role: "user", content: text }];
    setChat({ ...chat, messages });
    setInput("");
    setTyping(true);
    let answer: Msg;
    try {
      const res = await fetch("/api/milo/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: chat.id,
          messages: messages.filter((m) => !m.error).map(({ role, content }) => ({ role, content })),
          page: pageContext(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      answer = data.reply
        ? { role: "assistant", content: data.reply }
        : { role: "assistant", content: `Error: ${data.error ?? "An error occurred while processing your request."}`, error: true };
    } catch {
      answer = { role: "assistant", content: "Error: An error occurred while processing your request.", error: true };
    }
    setTyping(false);
    setChat((c) => (c ? { ...c, messages: [...c.messages, answer] } : c));
  }

  function reset() {
    if (!confirm("Are you sure you want to reset the chat? This will clear all messages.")) return;
    setChat({ id: newId(), started: Date.now(), messages: [greeting] });
  }

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      send();
    }
  };

  return (
    <>
      <div id="gpt-chat-popup" style={{ display: open ? "block" : "none" }} role="dialog" aria-label={settings.headerText}>
        <div id="gpt-chat-header" style={{ backgroundColor: settings.headerColor }}>
          <span id="gpt-chat-header-text">{settings.headerText}</span>
          <div id="gpt-chat-header-buttons">
            <span id="gpt-chat-reset" title="Reset Chat" role="button" tabIndex={0} onClick={reset} onKeyDown={(e) => e.key === "Enter" && reset()}>
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.3" />
              </svg>
            </span>
            <span id="gpt-chat-close" title="Close" role="button" tabIndex={0} onClick={() => setOpen(false)} onKeyDown={(e) => e.key === "Enter" && setOpen(false)}>
              ×
            </span>
          </div>
        </div>
        <div id="gpt-chat-body" ref={body}>
          <div id="gpt-chat-messages">
            {chat.messages.map((m, i) =>
              m.role === "user" ? (
                <div key={i} className="user-message" style={{ backgroundColor: settings.accentColor }}>
                  {m.content}
                </div>
              ) : (
                <div key={i} className="gpt-message" dangerouslySetInnerHTML={{ __html: safeHtml(m.content) }} />
              ),
            )}
            {typing && (
              <div className="gpt-message typing-indicator" aria-label="Milo is typing">
                <span />
                <span />
                <span />
              </div>
            )}
          </div>
        </div>
        <div id="gpt-chat-input-container">
          <input
            type="text"
            id="gpt-chat-input"
            placeholder="Write your message..."
            aria-label="Write your message"
            value={input}
            maxLength={2000}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKey}
          />
          <button id="gpt-chat-send" type="button" aria-label="Send" onClick={send}>
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ backgroundColor: settings.headerColor }}>
              <line x1="22" y1="2" x2="11" y2="13" />
              <polygon points="22 2 15 22 11 13 2 9 22 2" />
            </svg>
          </button>
        </div>
        <div id="gpt-chat-footer">
          Powered by{" "}
          <a href="http://www.calebroy.com" target="_blank" rel="noopener">
            calebroy.com
          </a>
        </div>
      </div>
      {!open && (
        <button id="gpt-chat-toggle" type="button" style={{ backgroundColor: settings.headerColor }} onClick={() => setOpen(true)}>
          {settings.buttonText || "Chat"}
        </button>
      )}
    </>
  );
}

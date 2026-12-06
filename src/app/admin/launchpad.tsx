"use client";

import Image, { type StaticImageData } from "next/image";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import claudeCodeButton from "./shots/claude-code-button.png";
import codexMenu from "./shots/codex-menu.png";
import { B, Badge, Callout, G, Go, glass, heading } from "./ui";

// The direct installer, so the owner never has to find the right file on Git's own site.
const GIT_FOR_WINDOWS = "https://github.com/git-for-windows/git/releases/download/v2.56.1.windows.2/Git-2.56.1.2-64-bit.exe";

/** A screenshot of the app, with what to click ringed in pink. */
function Shot({ src, alt }: { src: StaticImageData; alt: string }) {
  return <Image src={src} alt={alt} className="h-auto w-full max-w-sm rounded-2xl border border-white/15 shadow-lg" sizes="24rem" />;
}

type Ai = "claude" | "codex";
type Os = "windows" | "mac";
const AI_NAME: Record<Ai, string> = { claude: "Claude", codex: "Codex" };

const subscribe = () => () => {};
const getOrigin = () => window.location.origin;
const getServerOrigin = () => "";

type Step = { title: string; time: string; body: ReactNode; action?: ReactNode };

/**
 * What the owner sees after signing in: pick an assistant, install it, then paste one message.
 * The message points the assistant at the playbook (src/lib/admin/playbook.md), which does the rest.
 */
export function Launchpad({ playbookPath }: { playbookPath: string }) {
  const origin = useSyncExternalStore(subscribe, getOrigin, getServerOrigin);
  const [ai, setAi] = useState<Ai | null>(null);
  const [os, setOs] = useState<Os>("windows");
  // Chose "Neither": Claude through the referral link, which comes with a free week, so no upgrade prompt.
  const [trial, setTrial] = useState(false);

  useEffect(() => {
    const savedAi = localStorage.getItem("launchpad-ai");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the browser's saved choices once
    if (savedAi === "claude" || savedAi === "codex") setAi(savedAi);
    setTrial(savedAi === "claude" && localStorage.getItem("launchpad-trial") === "1");
    setOs(/Mac/i.test(navigator.userAgent) ? "mac" : "windows");
  }, []);

  // Codex gets the cool accent across the whole page, as in the class Launchpad.
  useEffect(() => {
    const root = document.getElementById("launchpad");
    if (root) root.dataset.ai = ai ?? "claude";
  }, [ai]);

  const chooseAi = (a: Ai, viaTrial = false) => {
    localStorage.setItem("launchpad-ai", a);
    localStorage.setItem("launchpad-trial", viaTrial ? "1" : "0");
    setAi(a);
    setTrial(viaTrial);
  };

  const site = origin.replace(/^https?:\/\//, "");
  const message = ai
    ? `Hi ${AI_NAME[ai]}! I own the website ${site} and I'd like to be able to change it just by asking you. ` +
      `Please download ${origin}${playbookPath} , read the whole file (it's written for you), and follow it step by step to set up my computer. ` +
      `I'm not technical, so please do as much as you can for me, and tell me exactly when I need to click or type something.`
    : "";

  const steps: Step[] = [];
  if (ai === "claude") {
    steps.push(
      trial
        ? {
            title: "Your free week of Claude",
            time: "3 min",
            body: (
              <p>
                Sign up in the Claude tab that opened (or use the button below) with your email or Google account. This link comes with a{" "}
                <B>free week of Claude Pro</B>, so there&apos;s nothing to pay today.
              </p>
            ),
            action: <Go href={CLAUDE_REFERRAL}>Open your free week</Go>,
          }
        : {
            title: "Your Claude account",
            time: "3 min",
            body: <p>New to Claude? Sign up with your email or Google account.</p>,
            action: <Go href="https://claude.ai/upgrade">Open claude.ai</Go>,
          },
    );
    if (os === "windows") {
      steps.push({
        title: "Windows only: install Git",
        time: "3 min",
        body: (
          <>
            <p>
              Claude needs one small helper called Git to work on your computer. Installing it first means Claude finds it straight away.
            </p>
            <Callout icon="👉">
              Run the installer and click <B>Next</B> on every screen. The default choices are fine.
            </Callout>
          </>
        ),
        action: (
          <Go href={GIT_FOR_WINDOWS} hideUrl>
            Download Git
          </Go>
        ),
      });
    }
    steps.push({
      title: "Install Claude Desktop",
      time: "3 min",
      body: (
        <p>
          {os === "mac" ? (
            <>
              Open the download and drag <B>Claude</B> into <B>Applications</B>.
            </>
          ) : (
            <>Run the installer.</>
          )}{" "}
          Open Claude and sign in.
        </p>
      ),
      action: <Go href="https://claude.ai/download">Download Claude</Go>,
    });
    steps.push({
      title: "Open Claude's Code tab",
      time: "2 min",
      body: (
        <>
          <p>
            Click the <B>&lt;/&gt;</B> button at the top of Claude&apos;s left-hand panel (ringed in pink below). That&apos;s the Code tab.
            When it asks for a folder, choose <B>Documents</B>.
          </p>
          <Shot src={claudeCodeButton} alt="Claude's left-hand panel, with the </> Code button at the top right ringed in pink" />
          <Callout icon="✅">
            Claude asks before it runs anything on your computer. When you see those prompts, click <B>Allow</B>. It explains each one
            first.
          </Callout>
        </>
      ),
    });
  } else if (ai === "codex") {
    steps.push({
      title: "Your ChatGPT account",
      time: "1 min",
      body: <p>Codex comes with ChatGPT, so you use the account you already have. Nothing new to sign up for.</p>,
      action: <Go href="https://chatgpt.com/pricing">See ChatGPT plans</Go>,
    });
    steps.push({
      title: "Install the Codex app",
      time: "3 min",
      body: (
        <p>
          {os === "mac" ? (
            <>
              Open the download and drag <B>Codex</B> into <B>Applications</B>.
            </>
          ) : (
            <>
              It opens the <B>Microsoft Store</B>. Click <B>Get</B>.
            </>
          )}{" "}
          Then open Codex and sign in with your ChatGPT account.
        </p>
      ),
      action: <Go href="https://developers.openai.com/codex/app">Download Codex</Go>,
    });
    steps.push({
      title: "Point Codex at a folder",
      time: "2 min",
      body: (
        <>
          <p>
            If the app opens on <B>ChatGPT</B>, click the word <B>ChatGPT</B> at the top and choose <B>Codex</B> (ringed in pink below).
          </p>
          <Shot src={codexMenu} alt="The menu under ChatGPT at the top of the app, with Codex ringed in pink" />
          <p>
            When Codex asks which folder or project to work in, choose <B>Documents</B>. Then start a new chat.
          </p>
          <Callout icon="✅">
            Codex asks before it does anything outside that folder, like installing tools or going online. When you see those requests,{" "}
            <B>approve</B> them. It explains each one first.
          </Callout>
        </>
      ),
    });
  }
  const total = steps.length + 1;

  return (
    <div className="space-y-20">
      <header id="start" className="build-in scroll-mt-12">
        <Badge>Launchpad · {site || "your website"}</Badge>
        <h1 className={`${heading} mt-6 text-[clamp(2.8rem,8vw,5.5rem)]`}>
          Follow these steps. <G>Go slow</G>.
        </h1>
        <p className="mt-6 max-w-[46ch] text-[clamp(1.1rem,2vw,1.4rem)] leading-relaxed text-deck-fg-2">
          This sequence will connect your AI assistant to your website so you can change it just by asking. It takes a few minutes to set
          up, but you only do it once.
        </p>
      </header>

      <section>
        <h2 className={`${heading} text-[clamp(1.8rem,4vw,2.75rem)]`}>Select which service you pay for.</h2>
        <p className="mt-3 text-lg text-deck-fg-2">Either works, but if you only have free accounts choose 'neither'.</p>
        <div className="mt-6 grid gap-4 sm:grid-cols-[1fr_1fr_auto]">
          <BigChoice
            on={ai === "claude"}
            onClick={() => chooseAi("claude")}
            title="Claude"
            note={
              <>
                <B>Pro</B> plan or higher
              </>
            }
          />
          <BigChoice
            on={ai === "codex"}
            onClick={() => chooseAi("codex")}
            title="ChatGPT"
            note={
              <>
                <B>Plus</B> plan or higher (it comes with Codex)
              </>
            }
          />
          <NeitherChoice onPicked={() => chooseAi("claude", true)} />
        </div>
        {ai && (
          <div className="mt-5 flex flex-wrap items-center gap-2 text-deck-fg-2">
            <span className="mr-1">Your computer:</span>
            <Pill on={os === "windows"} onClick={() => setOs("windows")}>
              Windows
            </Pill>
            <Pill on={os === "mac"} onClick={() => setOs("mac")}>
              Mac
            </Pill>
          </div>
        )}
      </section>

      {ai && (
        <ol className="space-y-6">
          {steps.map((s, i) => (
            <StepCard key={s.title} n={i + 1} total={total} step={s} />
          ))}
          <StepCard
            n={total}
            total={total}
            step={{
              title: `Paste this message into ${AI_NAME[ai]}`,
              time: "1 min",
              body: (
                <>
                  <p>
                    Copy it, paste it into {AI_NAME[ai]}&apos;s chat, and press <B>Enter</B>. {AI_NAME[ai]} takes it from there and tells
                    you whenever it needs you.
                  </p>
                  <PromptWindow text={message} to={AI_NAME[ai]} />
                  <Callout icon="🔁">
                    Stopped halfway (a restart, a closed window)? Paste the same message again. It picks up where it left off. Keep this
                    page open: it will ask you to use the two buttons below.
                  </Callout>
                </>
              ),
            }}
          />
        </ol>
      )}
    </div>
  );
}

function StepCard({ n, total, step }: { n: number; total: number; step: Step }) {
  return (
    <li className={`${glass} build-in grid gap-6 rounded-3xl p-6 sm:grid-cols-[auto_1fr] sm:gap-10 sm:p-10`}>
      <div className="sm:w-28">
        <div
          aria-hidden
          className="deck-gradient-text font-sans text-[clamp(4.5rem,10vw,7rem)] font-bold leading-[0.85] tracking-[-0.08em]"
        >
          {String(n).padStart(2, "0")}
        </div>
        <div className="mt-3 flex gap-1">
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className={`h-1 flex-1 rounded-full ${i < n ? "bg-deck-accent" : "bg-deck-border"}`} />
          ))}
        </div>
      </div>
      <div className="min-w-0 space-y-4 text-lg leading-relaxed text-deck-fg-2">
        <div className="flex flex-wrap items-center gap-3">
          <Badge>
            Step {n} of {total}
          </Badge>
          <span className="font-mono text-sm text-deck-fg-3">⏱ {step.time}</span>
        </div>
        <h3 className={`${heading} text-[clamp(1.7rem,3.5vw,2.4rem)]`}>{step.title}</h3>
        {step.body}
        {step.action && <div className="pt-1">{step.action}</div>}
      </div>
    </li>
  );
}

function BigChoice({ on, onClick, title, note }: { on: boolean; onClick: () => void; title: string; note: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`rounded-3xl border p-6 text-left backdrop-blur-xl transition hover:-translate-y-0.5 ${
        on
          ? "border-deck-accent bg-deck-panel-2 shadow-[0_0_0_1px_var(--deck-accent),0_24px_70px_-30px_var(--deck-accent)]"
          : "border-deck-border bg-deck-panel hover:bg-deck-panel-2"
      }`}
    >
      <span className={`block text-3xl font-semibold tracking-tight ${on ? "deck-gradient-text" : "text-deck-fg"}`}>{title}</span>
      <span className="mt-2 block text-deck-fg-2">{note}</span>
    </button>
  );
}

const CLAUDE_REFERRAL = "https://claude.ai/referral/I_W_sl383Q?s=claude_ai";

/** For owners with no paid AI plan yet: a short spinner, then Claude's sign-up in a new tab. */
function NeitherChoice({ onPicked }: { onPicked: () => void }) {
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const box =
    "grid min-h-[5.5rem] place-items-center rounded-3xl border border-deck-border bg-deck-panel px-6 py-4 backdrop-blur-xl sm:min-w-[8.5rem]";

  if (blocked) {
    return (
      <a href={CLAUDE_REFERRAL} target="_blank" rel="noreferrer" className={`${box} font-semibold text-deck-accent underline`}>
        Open Claude
      </a>
    );
  }
  if (busy) {
    return (
      <div className={box} role="status" aria-label="Opening Claude">
        <span className="h-7 w-7 animate-spin rounded-full border-[3px] border-deck-border border-t-deck-accent" />
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={() => {
        setBusy(true);
        setTimeout(() => {
          const tab = window.open(CLAUDE_REFERRAL, "_blank");
          if (tab) tab.opener = null;
          else setBlocked(true); // a popup blocker stopped it: offer a plain link instead
          setBusy(false);
          onPicked();
        }, 500);
      }}
      className={`${box} text-center transition hover:-translate-y-0.5 hover:bg-deck-panel-2`}
    >
      <span className="block text-xl font-semibold tracking-tight text-deck-fg">Neither</span>
      <span className="mt-1 block text-sm text-deck-fg-3">No paid plan yet</span>
    </button>
  );
}

function Pill({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`rounded-full border px-4 py-1.5 text-sm font-medium transition ${
        on ? "border-deck-accent bg-deck-accent text-white" : "border-deck-border bg-deck-panel hover:bg-deck-panel-2"
      }`}
    >
      {children}
    </button>
  );
}

/** Copy text, falling back to the legacy API where the async clipboard isn't allowed. */
async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

/** The message to paste, shown as an app window, like the class Launchpad. */
function PromptWindow({ text, to }: { text: string; to: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className={`${glass} overflow-hidden rounded-3xl shadow-[0_40px_120px_-40px_var(--deck-glow-a)]`}>
      <div className="flex items-center gap-2 border-b border-deck-border px-5 py-3">
        <span className="h-3 w-3 rounded-full bg-[#ff5f57]" />
        <span className="h-3 w-3 rounded-full bg-[#febc2e]" />
        <span className="h-3 w-3 rounded-full bg-[#28c840]" />
        <span className="ml-3 text-xs font-medium text-deck-fg-3">Message to {to}</span>
      </div>
      <div className="p-6">
        <p className="font-mono text-[15px] leading-relaxed break-words text-deck-fg">
          <span className="text-deck-accent">›</span> {text}
          <span className="deck-caret ml-1 inline-block h-[1.1em] w-[0.55em] translate-y-[0.2em] bg-deck-accent" />
        </p>
        <button
          type="button"
          onClick={async () => {
            if (!(await copyText(text))) return;
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
          }}
          className={`mt-6 rounded-2xl px-6 py-3 font-semibold transition ${
            copied
              ? "bg-emerald-500 text-white"
              : "bg-deck-accent text-white shadow-[0_10px_40px_-10px_var(--deck-accent)] hover:brightness-110"
          }`}
        >
          {copied ? "✓ Copied" : "Copy message"}
        </button>
      </div>
    </div>
  );
}

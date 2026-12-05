"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";

type Ai = "claude" | "codex";
type Os = "windows" | "mac";
const AI_NAME: Record<Ai, string> = { claude: "Claude", codex: "Codex" };

const subscribe = () => () => {};
const getOrigin = () => window.location.origin;
const getServerOrigin = () => "";

/**
 * What the owner sees after signing in: pick an assistant, install it, then paste one message.
 * The message points the assistant at the playbook (src/lib/admin/playbook.md), which does the rest.
 */
export function Launchpad({ playbookPath }: { playbookPath: string }) {
  const origin = useSyncExternalStore(subscribe, getOrigin, getServerOrigin);
  const [ai, setAi] = useState<Ai | null>(null);
  const [os, setOs] = useState<Os>("windows");

  useEffect(() => {
    const savedAi = localStorage.getItem("launchpad-ai");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the browser's saved choices once
    if (savedAi === "claude" || savedAi === "codex") setAi(savedAi);
    setOs(/Mac/i.test(navigator.userAgent) ? "mac" : "windows");
  }, []);

  const chooseAi = (a: Ai) => {
    localStorage.setItem("launchpad-ai", a);
    setAi(a);
  };

  const message = ai
    ? `Hi ${AI_NAME[ai]}! I own the website ${origin.replace(/^https?:\/\//, "")} and I'd like to be able to change it just by asking you. ` +
      `Please download ${origin}${playbookPath} , read the whole file (it's written for you), and follow it step by step to set up my computer. ` +
      `I'm not technical, so please do as much as you can for me, and tell me exactly when I need to click or type something.`
    : "";

  const steps: { title: string; body: ReactNode }[] = [];
  if (ai === "claude") {
    steps.push({
      title: "Your Claude account",
      body: (
        <>
          <p>
            Sign up or sign in at <A href="https://claude.ai/upgrade">claude.ai</A>. You need the <B>Pro</B> plan or
            higher: the free plan can&apos;t work on websites.
          </p>
        </>
      ),
    });
    steps.push({
      title: "Install Claude Desktop",
      body: (
        <p>
          <A href="https://claude.ai/download">Download Claude</A>.{" "}
          {os === "mac" ? (
            <>
              Open the download and drag <B>Claude</B> into <B>Applications</B>.
            </>
          ) : (
            <>Run the installer.</>
          )}{" "}
          Open it and sign in.
        </p>
      ),
    });
    if (os === "windows") {
      steps.push({
        title: "Install Git (Windows only)",
        body: (
          <p>
            Claude needs one small helper first. <A href="https://git-scm.com/downloads/win">Download Git</A>, run it, and
            click <B>Next</B> on every screen. Then close Claude completely (right-click its icon near the clock and
            choose <B>Quit</B>) and open it again.
          </p>
        ),
      });
    }
    steps.push({
      title: "Open the Code tab",
      body: (
        <p>
          In Claude, click <B>Code</B> at the top. When it asks for a folder, choose <B>Documents</B>. Whenever Claude
          asks permission to do something on your computer, click <B>Allow</B>.
        </p>
      ),
    });
  } else if (ai === "codex") {
    steps.push({
      title: "Your ChatGPT account",
      body: (
        <p>
          Codex comes with ChatGPT. You need <B>Plus</B> or higher (
          <A href="https://chatgpt.com/pricing">see plans</A>). On the free plan it runs out before setup is done.
        </p>
      ),
    });
    steps.push({
      title: "Install the Codex app",
      body: (
        <p>
          <A href="https://developers.openai.com/codex/app">Download Codex</A>.{" "}
          {os === "mac" ? (
            <>
              Open the download and drag <B>Codex</B> into <B>Applications</B>.
            </>
          ) : (
            <>
              It opens the <B>Microsoft Store</B>: click <B>Get</B>.
            </>
          )}{" "}
          Open it and sign in with your ChatGPT account.
        </p>
      ),
    });
    steps.push({
      title: "Choose a folder",
      body: (
        <p>
          When Codex asks which folder to work in, choose <B>Documents</B>, then start a new chat. Whenever Codex asks to
          install something or go online, <B>approve</B> it.
        </p>
      ),
    });
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-semibold">Welcome to your Launchpad</h1>
        <p className="mt-3 text-lg text-gray-600">
          In about 30 minutes, you&apos;ll be able to change your website just by asking an AI assistant in plain
          English. The assistant does the technical work. You only click where it tells you to.
        </p>
      </header>

      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold">Which do you pay for already?</h2>
        <p className="mt-1 text-gray-600">Either works. If you pay for neither, choose Claude.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Choice on={ai === "claude"} onClick={() => chooseAi("claude")} title="Claude" note="Pro plan or higher" />
          <Choice on={ai === "codex"} onClick={() => chooseAi("codex")} title="ChatGPT" note="Plus plan or higher (uses Codex)" />
        </div>
        {ai && (
          <div className="mt-4 flex items-center gap-3 text-sm text-gray-600">
            <span>Your computer:</span>
            <Choice small on={os === "windows"} onClick={() => setOs("windows")} title="Windows" />
            <Choice small on={os === "mac"} onClick={() => setOs("mac")} title="Mac" />
          </div>
        )}
      </section>

      {ai && (
        <ol className="space-y-4">
          {steps.map((s, i) => (
            <Step key={s.title} n={i + 1} title={s.title}>
              {s.body}
            </Step>
          ))}
          <Step n={steps.length + 1} title={`Paste this message into ${AI_NAME[ai]}`}>
            <p>
              Copy it, paste it into {AI_NAME[ai]}&apos;s chat, and press <B>Enter</B>. {AI_NAME[ai]} takes it from
              there and tells you whenever it needs you. Keep this page open: it will ask you to use the two boxes below.
            </p>
            <CopyBlock text={message} />
            <p className="mt-3 text-sm text-gray-500">
              If you stop halfway (a restart, a closed window), paste the same message again. It picks up where it left
              off.
            </p>
          </Step>
        </ol>
      )}
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-4 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent font-semibold text-white">
        {n}
      </span>
      <div className="min-w-0 flex-1 space-y-2">
        <h3 className="text-lg font-semibold">{title}</h3>
        {children}
      </div>
    </li>
  );
}

function Choice({
  on,
  onClick,
  title,
  note,
  small,
}: {
  on: boolean;
  onClick: () => void;
  title: string;
  note?: string;
  small?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`rounded-xl border-2 text-left transition ${small ? "px-3 py-1" : "p-4"} ${
        on ? "border-accent bg-sky-50" : "border-gray-200 hover:border-gray-300"
      }`}
    >
      <span className="block font-semibold">{title}</span>
      {note && <span className="block text-sm text-gray-600">{note}</span>}
    </button>
  );
}

function CopyBlock({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-3">
      <p className="rounded-lg bg-gray-100 p-4 text-[15px] leading-relaxed break-words">{text}</p>
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2500);
        }}
        className="mt-3 rounded-lg bg-accent px-5 py-2.5 font-semibold text-white hover:bg-accent-dark"
      >
        {copied ? "Copied ✓" : "Copy the message"}
      </button>
    </div>
  );
}

const B = ({ children }: { children: ReactNode }) => <strong className="font-semibold">{children}</strong>;
const A = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer" className="font-medium text-accent-dark underline">
    {children}
  </a>
);

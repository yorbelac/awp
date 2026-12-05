import { Suspense } from "react";
import { connection } from "next/server";
import { adminConfigured, adminKey, isAdmin } from "@/lib/admin/auth";
import { inviteConfigured } from "@/lib/admin/github";
import { signOut } from "../actions";
import { InviteForm, KeysCode, SignInForm } from "../forms";
import { Launchpad } from "../launchpad";
import { Badge, G, heading, Panel } from "../ui";

export default function AdminPage() {
  return (
    <main className="mx-auto max-w-4xl px-5 py-12 sm:py-20">
      <Suspense fallback={<p className="text-deck-fg-3">Loading…</p>}>
        <Gate />
      </Suspense>
    </main>
  );
}

async function Gate() {
  await connection(); // always decide at request time, never bake a sign-in state into the build
  if (!adminConfigured()) {
    return (
      <Centered>
        <Badge>Launchpad</Badge>
        <h1 className={`${heading} mt-6 text-4xl`}>Not switched on yet.</h1>
      </Centered>
    );
  }

  if (!(await isAdmin())) {
    return (
      <Centered>
        <div className="w-full">
          <SignInForm />
        </div>
      </Centered>
    );
  }

  return (
    <div className="space-y-20">
      <Opening />

      {/* No link to the control room here: the owner gets it only after their AI assistant has given them their
          own sign-in (AGENTS.md, "First job when the owner takes over"). */}
      <Launchpad playbookPath={`/admin/playbook/${adminKey("playbook")}/`} />

      <section id="tools" className="space-y-6">
        <div>
          <Badge>For your AI assistant</Badge>
          <h2 className={`${heading} mt-5 text-[clamp(2rem,4.5vw,3.25rem)]`}>
            Two buttons, <G>when it asks</G>.
          </h2>
          <p className="mt-3 max-w-[52ch] text-lg leading-relaxed text-deck-fg-2">
            You don&apos;t need these yet. Your assistant will tell you when it&apos;s time to use each one.
          </p>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          <Panel>
            <ToolTitle n="A">Give your GitHub account access to the website</ToolTitle>
            <p className="mt-2 text-deck-fg-2">Type your GitHub username and press the button.</p>
            {inviteConfigured() ? (
              <InviteForm />
            ) : (
              <p className="mt-5 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-amber-100">
                Not switched on yet.
              </p>
            )}
          </Panel>
          <Panel>
            <ToolTitle n="B">Get a code for your computer</ToolTitle>
            <p className="mt-2 text-deck-fg-2">
              Press the button and give the code to your assistant. It uses the code to connect your computer to your
              website.
            </p>
            <KeysCode />
          </Panel>
        </div>
      </section>

      <form action={signOut} className="text-center">
        <button className="text-sm text-deck-fg-3 underline underline-offset-4 hover:text-deck-fg">Sign out</button>
      </form>
    </div>
  );
}

/** The first thing seen after signing in: one full-screen slide, then the Launchpad below it. */
function Opening() {
  return (
    <section className="build-in -mt-12 flex min-h-[100svh] flex-col justify-center py-16 sm:-mt-20">
      <blockquote
        className={`${heading} max-w-[30ch] text-[clamp(1.7rem,3.6vw,2.75rem)] leading-[1.2] tracking-[-0.025em]`}
      >
        &ldquo;In the world of AI, when primary access to every tool, interface, and service provider is accomplished
        in plain language, the masters will be those with the greatest vocabularies and capacity to articulate. This
        world will be most beautiful to the <G>readers</G>, and most governed by the <G>writers</G>.&rdquo;
      </blockquote>
      <p className="mt-10 max-w-[60ch] border-l-2 border-deck-accent pl-4 text-base leading-relaxed text-deck-fg-3">
        The following process will take under 1 hour, and requires that you be on a home computer (not a phone). Some
        parts of it will challenge you, but patience and diligence will deliver you to the end intact.
      </p>
      <a
        href="#start"
        aria-label="Begin"
        className="mt-16 self-center text-2xl text-deck-fg-3 transition hover:text-deck-fg motion-safe:animate-bounce"
      >
        ↓
      </a>
    </section>
  );
}

function ToolTitle({ n, children }: { n: string; children: React.ReactNode }) {
  return (
    <h3 className="flex items-center gap-3 text-xl font-semibold tracking-tight">
      <span className="deck-gradient-text font-mono text-2xl">{n}</span>
      {children}
    </h3>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-start justify-center">{children}</div>;
}

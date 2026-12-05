import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { adminConfigured, adminKey, isAdmin } from "@/lib/admin/auth";
import { inviteConfigured } from "@/lib/admin/github";
import { signOut } from "../actions";
import { InviteForm, KeysCode, SignInForm } from "../forms";
import { Launchpad } from "../launchpad";
import { Badge, G, glass, heading, Panel } from "../ui";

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
        <Badge>Launchpad</Badge>
        <h1 className={`${heading} mt-6 text-[clamp(2.4rem,6vw,4rem)]`}>
          Your <G>Launchpad</G>.
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-deck-fg-2">
          Type the password from the message you were sent. You only need to do this once on this computer.
        </p>
        <div className="w-full">
          <SignInForm />
        </div>
      </Centered>
    );
  }

  return (
    <div className="space-y-20">
      <Link
        href="/admin/posts/"
        className={`${glass} flex items-center justify-between gap-4 rounded-3xl p-5 transition hover:-translate-y-0.5 hover:bg-deck-panel-2`}
      >
        <span>
          <span className="block text-lg font-semibold">Your website&apos;s control room</span>
          <span className="text-deck-fg-2">Posts, pages, pictures, Milo, comments and settings.</span>
        </span>
        <span className="deck-gradient-text text-2xl font-semibold">Open →</span>
      </Link>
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

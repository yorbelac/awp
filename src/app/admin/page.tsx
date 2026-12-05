import { Suspense } from "react";
import { connection } from "next/server";
import { adminConfigured, adminKey, isAdmin } from "@/lib/admin/auth";
import { inviteConfigured } from "@/lib/admin/github";
import { signOut } from "./actions";
import { InviteForm, KeysCode, SignInForm } from "./forms";
import { Launchpad } from "./launchpad";

export default function AdminPage() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-10 sm:py-14">
      <Suspense fallback={<p className="text-gray-500">Loading…</p>}>
        <Gate />
      </Suspense>
    </main>
  );
}

async function Gate() {
  await connection(); // always decide at request time, never bake a sign-in state into the build
  if (!adminConfigured()) {
    return (
      <Card>
        <h1 className="text-2xl font-semibold">Launchpad</h1>
        <p className="mt-3 text-gray-600">This page isn&apos;t switched on yet.</p>
      </Card>
    );
  }

  if (!(await isAdmin())) {
    return (
      <Card>
        <h1 className="text-2xl font-semibold">Launchpad</h1>
        <p className="mt-3 text-gray-600">
          Type the password from the message you were sent. You only need to do this once on this computer.
        </p>
        <SignInForm />
      </Card>
    );
  }

  return (
    <div className="space-y-8">
      <Launchpad playbookPath={`/admin/playbook/${adminKey("playbook")}/`} />

      <section id="tools" className="space-y-4">
        <div>
          <h2 className="text-xl font-semibold">For your AI assistant</h2>
          <p className="mt-1 text-gray-600">
            You don&apos;t need these yet. Your assistant will tell you when it&apos;s time to use each one.
          </p>
        </div>
        <Card>
          <h3 className="text-lg font-semibold">1. Give your GitHub account access to the website</h3>
          <p className="mt-1 text-gray-600">Type your GitHub username and press the button.</p>
          {inviteConfigured() ? (
            <InviteForm />
          ) : (
            <p className="mt-3 rounded-lg bg-amber-50 p-3 text-amber-900">Not switched on yet.</p>
          )}
        </Card>
        <Card>
          <h3 className="text-lg font-semibold">2. Get a code for your computer</h3>
          <p className="mt-1 text-gray-600">
            Press the button and give the code to your assistant. It uses the code to connect your computer to your
            website.
          </p>
          <KeysCode />
        </Card>
      </section>

      <form action={signOut} className="text-center">
        <button className="text-sm text-gray-500 underline hover:text-gray-800">Sign out</button>
      </form>
    </div>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">{children}</div>;
}

"use client";

import { useActionState } from "react";
import { newKeysCode, sendInvite, signIn, type FormState } from "./actions";

const input =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-base outline-none focus:border-accent focus:ring-2 focus:ring-accent/30";
const button =
  "rounded-lg bg-accent px-5 py-2.5 font-semibold text-white hover:bg-accent-dark disabled:cursor-wait disabled:opacity-60";

function Message({ state }: { state: FormState }) {
  if (!state?.message) return null;
  return (
    <p
      role="status"
      className={`mt-3 rounded-lg p-3 ${state.ok ? "bg-green-50 text-green-900" : "bg-red-50 text-red-900"}`}
    >
      {state.message}
    </p>
  );
}

export function SignInForm() {
  const [state, action, pending] = useActionState(signIn, null);
  return (
    <form action={action} className="mt-5 space-y-3">
      <label className="block">
        <span className="mb-1 block font-medium">Password</span>
        <input name="password" type="password" autoComplete="current-password" required className={input} />
      </label>
      <button className={button} disabled={pending}>
        {pending ? "Checking…" : "Open the Launchpad"}
      </button>
      <Message state={state} />
    </form>
  );
}

export function InviteForm() {
  const [state, action, pending] = useActionState(sendInvite, null);
  return (
    <form action={action} className="mt-4">
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          name="username"
          aria-label="GitHub username"
          placeholder="GitHub username"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          required
          className={input}
        />
        <button className={`${button} shrink-0`} disabled={pending}>
          {pending ? "Sending…" : "Give access"}
        </button>
      </div>
      <Message state={state} />
    </form>
  );
}

export function KeysCode() {
  const [state, action, pending] = useActionState(newKeysCode, null);
  return (
    <form action={action} className="mt-4">
      <button className={button} disabled={pending}>
        {pending ? "Making a code…" : state?.code ? "Make a new code" : "Get a code"}
      </button>
      {state?.code && (
        <p className="mt-4 select-all rounded-lg bg-gray-100 p-4 text-center font-mono text-3xl font-bold tracking-widest">
          {state.code}
        </p>
      )}
      <Message state={state} />
    </form>
  );
}

"use client";

import { useActionState } from "react";
import { newKeysCode, sendInvite, signIn, type FormState } from "./actions";
import { glass, primaryButton, textInput } from "./ui";

function Message({ state }: { state: FormState }) {
  if (!state?.message) return null;
  return (
    <p
      role="status"
      className={`build-in mt-4 rounded-2xl border p-4 leading-relaxed ${
        state.ok ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-100" : "border-red-400/30 bg-red-400/10 text-red-100"
      }`}
    >
      {state.ok ? "✓ " : ""}
      {state.message}
    </p>
  );
}

export function SignInForm() {
  const [state, action, pending] = useActionState(signIn, null);
  return (
    <form action={action} className="mt-8 space-y-4">
      <input
        name="password"
        type="password"
        aria-label="Password"
        placeholder="Password"
        autoComplete="current-password"
        required
        className={textInput}
      />
      <button className={`${primaryButton} w-full text-lg`} disabled={pending}>
        {pending ? "Checking…" : "Open the Launchpad →"}
      </button>
      <Message state={state} />
    </form>
  );
}

export function InviteForm() {
  const [state, action, pending] = useActionState(sendInvite, null);
  return (
    <form action={action} className="mt-5 space-y-3">
      <input
        name="username"
        aria-label="GitHub username"
        placeholder="GitHub username"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        required
        className={`${textInput} font-mono`}
      />
      <button className={`${primaryButton} w-full`} disabled={pending}>
        {pending ? "Sending…" : "Give access"}
      </button>
      <Message state={state} />
    </form>
  );
}

export function KeysCode() {
  const [state, action, pending] = useActionState(newKeysCode, null);
  return (
    <form action={action} className="mt-5 space-y-3">
      <button className={`${primaryButton} w-full`} disabled={pending}>
        {pending ? "Making a code…" : state?.code ? "Make a new code" : "Get a code"}
      </button>
      {state?.code && (
        <p
          className={`${glass} build-in select-all rounded-2xl p-5 text-center font-mono text-3xl font-bold tracking-[0.2em] shadow-[0_24px_70px_-30px_var(--deck-accent)]`}
        >
          <span className="deck-gradient-text">{state.code}</span>
        </p>
      )}
      <Message state={state} />
    </form>
  );
}

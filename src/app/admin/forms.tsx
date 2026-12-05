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
    <form action={action}>
      <div className="flex gap-3">
        <input
          name="password"
          type="password"
          aria-label="Password"
          placeholder="Password"
          autoComplete="current-password"
          required
          className={`${textInput} min-w-0 flex-1`}
        />
        <button
          className={`${primaryButton} shrink-0 px-4`}
          disabled={pending}
          aria-label={pending ? "Checking…" : "Sign in"}
          title="Sign in"
        >
          <KeyIcon />
        </button>
      </div>
      <Message state={state} />
    </form>
  );
}

function KeyIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor">
      {/* A solid house key: round head with a hole, blade with two teeth. */}
      <path
        fillRule="evenodd"
        d="M11.62 10H21l1.75 2L21 14h-1v2h-1.5v-2h-2v1.5H15V14h-3.38A5.5 5.5 0 1 1 11.62 10ZM6.5 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z"
      />
    </svg>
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

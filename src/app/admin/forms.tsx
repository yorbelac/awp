"use client";

import { useActionState } from "react";
import { newKeysCode, signIn, signUp } from "./actions";

const field = "block w-full rounded-xl border border-s-line bg-white px-3 py-2 text-s-ink";

export function OwnerForm({ enroll }: { enroll: boolean }) {
  const [state, action, pending] = useActionState(enroll ? signUp : signIn, null);
  return (
    <form action={action} className="mt-6 space-y-4">
      <label className="block font-bold">
        Email
        <input className={field} name="email" type="email" autoComplete="username" maxLength={254} required />
      </label>
      <label className="block font-bold">
        Password
        <input className={field} name="password" type="password" autoComplete={enroll ? "new-password" : "current-password"} minLength={enroll ? 12 : undefined} maxLength={128} required />
      </label>
      {enroll && (
        <>
          <label className="block font-bold">
            Confirm password
            <input className={field} name="confirm" type="password" autoComplete="new-password" minLength={12} maxLength={128} required />
          </label>
          <label className="block font-bold">
            Enrollment code
            <input className={field} name="code" type="password" autoComplete="off" maxLength={256} required />
          </label>
        </>
      )}
      {state?.message && <p role="status" className="text-s-rose-deep">{state.message}</p>}
      <button disabled={pending} className="rounded-xl bg-s-rose-deep px-5 py-3 font-extrabold text-white disabled:opacity-60">
        {pending ? "Checking…" : enroll ? "Create account" : "Sign in"}
      </button>
    </form>
  );
}

export function KeysCode() {
  const [state, action, pending] = useActionState(newKeysCode, null);
  return (
    <form action={action} className="mt-2">
      <button disabled={pending} className="text-sm font-bold underline">
        {pending ? "Making a code…" : "Get a code"}
      </button>
      {state?.message && <p role="status" className="mt-2 text-sm">{state.message}</p>}
      {state?.code && <output className="block font-mono">{state.code}</output>}
    </form>
  );
}

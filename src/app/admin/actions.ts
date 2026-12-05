"use server";

import { redirect } from "next/navigation";
import { checkPassword, endSession, isAdmin, startSession } from "@/lib/admin/auth";
import { inviteCollaborator } from "@/lib/admin/github";
import { createCode } from "@/lib/admin/local-keys";

export type FormState = { ok?: boolean; message?: string; code?: string } | null;

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!checkPassword(String(formData.get("password") ?? ""))) {
    // A small pause makes guessing slow.
    await new Promise((r) => setTimeout(r, 800));
    return { ok: false, message: "That password isn't right. Copy it from the message you were sent." };
  }
  await startSession();
  redirect("/admin/");
}

export async function signOut() {
  await endSession();
  redirect("/admin/");
}

export async function sendInvite(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await isAdmin())) return { ok: false, message: "Please sign in again." };
  const result = await inviteCollaborator(String(formData.get("username") ?? ""));
  if (!result.ok) return { ok: false, message: result.message };
  return {
    ok: true,
    message:
      result.status === "invited"
        ? `Done. GitHub has invited ${result.login}. Your AI assistant will accept it for you.`
        : `${result.login} already has access. Nothing more to do here.`,
  };
}

export async function newKeysCode(): Promise<FormState> {
  if (!(await isAdmin())) return { ok: false, message: "Please sign in again." };
  try {
    const { code, minutes } = await createCode();
    return { ok: true, code, message: `Give this code to your AI assistant. It works once, for ${minutes} minutes.` };
  } catch {
    return { ok: false, message: "Couldn't make a code just now. Try again in a minute." };
  }
}

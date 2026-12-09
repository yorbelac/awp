"use server";

import { redirect } from "next/navigation";
import { authenticateOwner, endSession, enrollOwner, isAdmin, startSession } from "@/lib/admin/auth";
import { createCode } from "@/lib/admin/local-keys";

export type FormState = { ok?: boolean; message?: string; code?: string } | null;

const pause = () => new Promise((resolve) => setTimeout(resolve, 800));

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (
    !process.env.DATABASE_URL || email.length > 254 || password.length > 128 ||
    !(await authenticateOwner(email, password))
  ) {
    await pause();
    return { message: "That email or password didn’t match." };
  }
  await startSession();
  redirect("/admin/posts/");
}

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const code = String(formData.get("code") ?? "").trim();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { message: "Enter a valid email address." };
  }
  if (password.length < 12 || password.length > 128 || password !== formData.get("confirm")) {
    return { message: "Use 12 to 128 characters and enter the same password twice." };
  }
  if (!process.env.DATABASE_URL || code.length > 256 || !(await enrollOwner(email, password, code))) {
    await pause();
    return { message: "The enrollment code didn’t match, or the owner account already exists." };
  }
  await startSession();
  redirect("/admin/posts/");
}

export async function signOut() {
  await endSession();
  redirect("/admin/");
}

export async function newKeysCode(): Promise<FormState> {
  if (!(await isAdmin())) return { message: "Please sign in again." };
  try {
    const { code, minutes } = await createCode();
    return { ok: true, code, message: `This code works once, for ${minutes} minutes.` };
  } catch {
    return { message: "Couldn’t make a code just now. Try again in a minute." };
  }
}

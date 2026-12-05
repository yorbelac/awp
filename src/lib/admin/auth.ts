/**
 * The Launchpad at /admin is for the site's owner only. One password (ADMIN_PASSWORD, set in
 * Vercel) opens it. The sign-in cookie is an HMAC derived from that password, so changing the
 * password signs everyone out, and nothing about sessions needs storing.
 */
import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE = "awp-admin";
export const ADMIN_MAX_AGE = 30 * 24 * 60 * 60;

function password(): string | undefined {
  return process.env.ADMIN_PASSWORD || undefined;
}

/** True once ADMIN_PASSWORD is set in Vercel. Until then /admin can't be opened. */
export function adminConfigured(): boolean {
  return Boolean(password());
}

/** A value derived from the admin password for one purpose. It changes when the password does. */
export function adminKey(purpose: string): string {
  const p = password();
  if (!p) throw new Error("ADMIN_PASSWORD is not set.");
  return createHmac("sha256", p).update(`awp-launchpad:${purpose}`).digest("base64url");
}

export function sameString(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Compares a typed password with ADMIN_PASSWORD. Spaces around it and letter case are forgiven. */
export function checkPassword(typed: string): boolean {
  const p = password();
  if (!p) return false;
  const norm = (s: string) => s.trim().toUpperCase();
  // Compare digests so the comparison takes the same time whatever the lengths.
  const digest = (s: string) => createHmac("sha256", "awp-compare").update(norm(s)).digest("hex");
  return sameString(digest(typed), digest(p));
}

export async function isAdmin(): Promise<boolean> {
  if (!adminConfigured()) return false;
  const value = (await cookies()).get(ADMIN_COOKIE)?.value;
  return Boolean(value) && sameString(value!, adminKey("session"));
}

export async function startSession() {
  (await cookies()).set(ADMIN_COOKIE, adminKey("session"), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/admin",
    maxAge: ADMIN_MAX_AGE,
  });
}

export async function endSession() {
  (await cookies()).delete({ name: ADMIN_COOKIE, path: "/admin" });
}

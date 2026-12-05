/**
 * Password-protected posts, as in WordPress: the right password sets a cookie for that post
 * (10 days, WordPress's default) and the content shows. Passwords are stored only as scrypt
 * hashes. The cookie is an HMAC of the post and its current password hash, so changing a
 * post's password logs everyone out of it.
 */
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export const POSTPASS_MAX_AGE = 10 * 24 * 60 * 60;

export const postpassCookie = (postId: number) => `awp-postpass-${postId}`;

function secret() {
  const s = process.env.POST_PASSWORD_SECRET;
  if (s) return s;
  if (process.env.NODE_ENV === "production") {
    throw new Error("POST_PASSWORD_SECRET is not set. Protected posts can't be unlocked without it.");
  }
  return "dev-only-post-password-secret";
}

/** The stored form of a post password: scrypt$<salt>$<hash>, all base64. */
export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("base64")}$${scryptSync(password, salt, 32).toString("base64")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, saltB64, hashB64] = stored.split("$");
  if (scheme !== "scrypt" || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, "base64");
  const actual = scryptSync(password, Buffer.from(saltB64, "base64"), expected.length);
  return timingSafeEqual(actual, expected);
}

export function unlockToken(postId: number, passwordHash: string): string {
  return createHmac("sha256", secret()).update(`${postId}:${passwordHash}`).digest("base64url");
}

export function isUnlocked(postId: number, passwordHash: string, cookieValue: string | undefined): boolean {
  if (!cookieValue) return false;
  const want = Buffer.from(unlockToken(postId, passwordHash));
  const got = Buffer.from(cookieValue);
  return want.length === got.length && timingSafeEqual(want, got);
}

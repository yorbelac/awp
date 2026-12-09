import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { hashPassword, verifyPassword } from "@/lib/post-password";
import { db } from "./data";

const COOKIE = "awp-owner";
const SESSION_DAYS = 30;

const digest = (value: string) => createHash("sha256").update(value).digest("hex");

export async function enrollmentOpen() {
  if (!process.env.DATABASE_URL) return false;
  const [row] = await db()`select (
    exists(select 1 from admin_owner_enrollment where expires_at > now())
    and not exists(select 1 from admin_users)
  ) as open`;
  return Boolean(row.open);
}

export async function enrollOwner(email: string, password: string, code: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(code)) return false;

  const sql = db();
  const codeHash = digest(code);
  const [challenge] = await sql`select exists(
    select 1 from admin_owner_enrollment where code_hash = ${codeHash} and expires_at > now()
  ) as valid`;
  if (!challenge.valid) return false;

  // Consume the enrollment code and create the owner in a single statement.
  const rows = await sql`
    with enrollment as (
      delete from admin_owner_enrollment
      where code_hash = ${codeHash} and expires_at > now()
      returning singleton
    )
    insert into admin_users (singleton, email, password_hash)
    select singleton, ${email}, ${hashPassword(password)} from enrollment
    on conflict do nothing returning singleton`;
  return rows.length === 1;
}

export async function authenticateOwner(email: string, password: string) {
  const [row] = await db()`select password_hash from admin_users where email = ${email} and role = 'admin'`;
  return Boolean(row && verifyPassword(password, row.password_hash));
}

export async function isAdmin(): Promise<boolean> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token) || !process.env.DATABASE_URL) return false;
  const [row] = await db()`select exists(
    select 1 from admin_sessions s join admin_users u on u.singleton = s.owner
    where s.token_hash = ${digest(token)} and s.expires_at > now() and u.role = 'admin'
  ) as valid`;
  return Boolean(row.valid);
}

export async function startSession() {
  const token = randomBytes(32).toString("base64url");
  const sql = db();
  await sql.transaction([
    sql`delete from admin_sessions where expires_at <= now()`,
    sql`insert into admin_sessions (token_hash, expires_at)
      values (${digest(token)}, now() + make_interval(days => ${SESSION_DAYS}))`,
  ]);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/admin",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db()`delete from admin_sessions where token_hash = ${digest(token)}`;
  jar.delete({ name: COOKIE, path: "/admin" });
}

export async function requireAdmin() {
  await connection();
  if (!(await isAdmin())) redirect("/admin/");
}

export async function assertAdmin() {
  if (!(await isAdmin())) throw new Error("Please sign in again.");
}

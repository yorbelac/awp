import { Nunito } from "next/font/google";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { enrollmentOpen, isAdmin } from "@/lib/admin/auth";
import "@/styles/studio.css";
import { OwnerForm } from "./forms";

export const metadata = { title: "Website sign-in" };
const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin"], weight: ["500", "600", "700", "800", "900"] });

export default function AdminPage() {
  return (
    <main className={`studio ${nunito.variable} grid min-h-screen place-items-center bg-s-bg px-4 py-12 font-round text-s-ink`}>
      <Suspense fallback={<p>Loading…</p>}><Gate /></Suspense>
    </main>
  );
}

async function Gate() {
  await connection();
  if (await isAdmin()) redirect("/admin/posts/");
  const enroll = await enrollmentOpen();
  return (
    <section className="w-full max-w-md rounded-3xl border border-s-line bg-s-card p-7">
      <h1 className="text-3xl font-black">{enroll ? "Create your account" : "Website sign-in"}</h1>
      {enroll && <p className="mt-2 text-s-ink-2">Choose a password with at least 12 characters.</p>}
      <OwnerForm enroll={enroll} />
    </section>
  );
}

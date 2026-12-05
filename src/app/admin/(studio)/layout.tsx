import { Nunito } from "next/font/google";
import { Suspense } from "react";
import { DialogProvider } from "@/components/admin/kit";
import { requireAdmin } from "@/lib/admin/auth";
import { getCounts, getProfile } from "@/lib/admin/data";
import { signOut } from "../actions";
import { NavLinks, PhoneBar } from "./nav";
import "@/styles/studio.css";

// Rounded and friendly, easy to read at a glance.
const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin"], weight: ["500", "600", "700", "800", "900"] });

/** The control room's frame: the menu on the left, the chosen section on the right. */
export default function StudioLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`studio ${nunito.variable}`}>
      <DialogProvider>
        {/* Phones: a bar across the top (PhoneBar). Wider screens: the menu down the left. */}
        <div className="flex min-h-screen flex-col md:flex-row">
          <Suspense
            fallback={
              <div className="h-16 border-b-2 border-s-line bg-s-card md:h-auto md:w-[5.5rem] md:border-b-0 md:border-r-2 lg:w-72" />
            }
          >
            <Menu />
          </Suspense>
          <main className="min-w-0 flex-1 px-4 py-5 sm:px-8 sm:py-8">
            <Suspense fallback={<Loading />}>{children}</Suspense>
          </main>
        </div>
      </DialogProvider>
    </div>
  );
}

async function Menu() {
  await requireAdmin();
  const [counts, profile] = await Promise.all([getCounts(), getProfile()]);
  return (
    <>
      <PhoneBar counts={counts} profile={profile} />
      <aside className="sticky top-0 hidden h-screen w-[5.5rem] shrink-0 flex-col gap-4 border-r-2 border-s-line bg-s-card px-3 py-5 md:flex lg:w-72 lg:px-4">
        <div className="flex items-center gap-3 px-1 lg:px-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={profile?.avatar || "/favicon.ico"}
            alt=""
            className="h-12 w-12 shrink-0 rounded-2xl object-cover ring-4 ring-s-rose-soft"
          />
          <div className="hidden min-w-0 lg:block">
            <p className="truncate text-lg font-black leading-tight">{profile?.name}</p>
            <a href="/" target="_blank" rel="noreferrer" className="text-sm font-bold text-s-rose-deep hover:underline">
              View your site ↗
            </a>
          </div>
        </div>
        <NavLinks counts={counts} />
        <form action={signOut} className="mt-auto">
          <button className="s-press flex w-full items-center justify-center gap-3 rounded-2xl px-3 py-3 font-extrabold text-s-ink-3 hover:bg-s-bg hover:text-s-ink lg:justify-start">
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
            </svg>
            <span className="hidden lg:inline">Sign out</span>
          </button>
        </form>
      </aside>
    </>
  );
}

function Loading() {
  return (
    <div className="grid min-h-[50vh] place-items-center">
      <span className="h-10 w-10 animate-spin rounded-full border-4 border-s-rose-soft border-t-s-rose" aria-label="Loading" />
    </div>
  );
}

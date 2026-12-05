"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon, type IconName } from "@/components/admin/icons";
import type { Counts, Profile } from "@/lib/admin/data";
import { signOut } from "../actions";

const ITEMS: { href: string; label: string; icon: IconName; count?: keyof Counts; tint: string }[] = [
  { href: "/admin/pages/", label: "Pages", icon: "pages", count: "pages", tint: "bg-s-sky-soft text-s-sky" },
  { href: "/admin/posts/", label: "Posts", icon: "posts", count: "posts", tint: "bg-s-rose-soft text-s-rose" },
  { href: "/admin/media/", label: "Media", icon: "media", count: "media", tint: "bg-s-mint-soft text-s-mint" },
  { href: "/admin/milo/", label: "Milo", icon: "milo", count: "milo", tint: "bg-s-lilac-soft text-s-lilac" },
  { href: "/admin/comments/", label: "Comments", icon: "comments", count: "comments", tint: "bg-s-honey-soft text-s-honey" },
  { href: "/admin/subscribers/", label: "Subscribers", icon: "subscribers", count: "subscribers", tint: "bg-s-sky-soft text-s-sky" },
  { href: "/admin/settings/", label: "Settings", icon: "settings", tint: "bg-s-bg text-s-ink-2" },
];

const isActive = (path: string, href: string) => path.startsWith(href.replace(/\/$/, ""));

/** The sections. `full` always shows the names (the phone menu); otherwise they appear on wide screens only. */
export function NavLinks({ counts, full, onPick }: { counts: Counts; full?: boolean; onPick?: () => void }) {
  const path = usePathname();
  const label = full ? "inline" : "hidden lg:inline";
  const row = full ? "justify-start p-2.5" : "justify-center p-2 lg:justify-start lg:p-2.5";
  return (
    <nav className="flex flex-col gap-1.5" aria-label="Sections">
      {ITEMS.map((item) => {
        const active = isActive(path, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            title={item.label}
            onClick={onPick}
            aria-current={active ? "page" : undefined}
            className={`s-press group flex items-center gap-3 rounded-2xl text-lg font-extrabold transition ${row} ${
              active ? "bg-s-rose text-white shadow-[0_4px_0_0_var(--s-rose-deep)]" : "text-s-ink-2 hover:bg-s-bg hover:text-s-ink"
            }`}
          >
            <span
              className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl transition ${active ? "bg-white/20 text-white" : item.tint}`}
            >
              <Icon name={item.icon} className="h-6 w-6" />
            </span>
            <span className={`${label} flex-1`}>{item.label}</span>
            {item.count && (
              <span className={`${label} rounded-full px-2.5 py-0.5 text-sm ${active ? "bg-white/25" : "bg-s-bg text-s-ink-3"}`}>
                {counts[item.count]}
              </span>
            )}
          </Link>
        );
      })}
      <Link
        href="/admin/"
        title="Setup"
        onClick={onPick}
        className={`s-press mt-3 flex items-center gap-3 rounded-2xl text-base font-bold text-s-ink-3 hover:bg-s-bg hover:text-s-ink ${row}`}
      >
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl">
          <Icon name="setup" className="h-5 w-5" />
        </span>
        <span className={label}>Setup</span>
      </Link>
    </nav>
  );
}

/** On a phone: a bar across the top with the section's name, and a menu that slides in with every section named. */
export function PhoneBar({ counts, profile }: { counts: Counts; profile: Pick<Profile, "name" | "avatar"> | null }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const here = ITEMS.find((i) => isActive(path, i.href))?.label ?? "Setup";

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const scroll = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = scroll;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b-2 border-s-line bg-s-card/95 px-4 backdrop-blur md:hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={profile?.avatar || "/favicon.ico"}
          alt=""
          className="h-10 w-10 shrink-0 rounded-xl object-cover ring-2 ring-s-rose-soft"
        />
        <p className="min-w-0 flex-1 truncate text-xl font-black">{here}</p>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          className="s-press flex h-11 items-center gap-2 rounded-2xl bg-s-bg px-4 font-extrabold text-s-ink"
        >
          <Icon name="menu" className="h-5 w-5" /> Menu
        </button>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal aria-label="Menu">
          <button
            type="button"
            aria-label="Close the menu"
            className="absolute inset-0 bg-s-ink/30 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          />
          <div className="s-slide absolute inset-y-0 right-0 flex w-[min(20rem,88vw)] flex-col gap-4 overflow-y-auto bg-s-card px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 shadow-2xl">
            <div className="flex items-center gap-3 px-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={profile?.avatar || "/favicon.ico"}
                alt=""
                className="h-12 w-12 shrink-0 rounded-2xl object-cover ring-4 ring-s-rose-soft"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-lg font-black leading-tight">{profile?.name}</p>
                <a href="/" target="_blank" rel="noreferrer" className="text-sm font-bold text-s-rose-deep">
                  View your site ↗
                </a>
              </div>
              <button
                type="button"
                aria-label="Close the menu"
                onClick={() => setOpen(false)}
                className="s-press grid h-11 w-11 shrink-0 place-items-center rounded-xl text-s-ink-2 hover:bg-s-rose-soft"
              >
                <Icon name="x" />
              </button>
            </div>
            <NavLinks counts={counts} full onPick={() => setOpen(false)} />
            <form action={signOut} className="mt-auto">
              <button className="s-press flex w-full items-center gap-3 rounded-2xl px-3 py-3 font-extrabold text-s-ink-3 hover:bg-s-bg hover:text-s-ink">
                <Icon name="signout" className="h-5 w-5" />
                Sign out
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/admin/icons";
import type { Counts } from "@/lib/admin/data";

const ITEMS: { href: string; label: string; icon: IconName; count?: keyof Counts; tint: string }[] = [
  { href: "/admin/pages/", label: "Pages", icon: "pages", count: "pages", tint: "bg-s-sky-soft text-s-sky" },
  { href: "/admin/posts/", label: "Posts", icon: "posts", count: "posts", tint: "bg-s-rose-soft text-s-rose" },
  { href: "/admin/media/", label: "Media", icon: "media", count: "media", tint: "bg-s-mint-soft text-s-mint" },
  { href: "/admin/milo/", label: "Milo", icon: "milo", count: "milo", tint: "bg-s-lilac-soft text-s-lilac" },
  { href: "/admin/comments/", label: "Comments", icon: "comments", count: "comments", tint: "bg-s-honey-soft text-s-honey" },
  { href: "/admin/subscribers/", label: "Subscribers", icon: "subscribers", count: "subscribers", tint: "bg-s-sky-soft text-s-sky" },
  { href: "/admin/settings/", label: "Settings", icon: "settings", tint: "bg-s-bg text-s-ink-2" },
];

export function NavLinks({ counts }: { counts: Counts }) {
  const path = usePathname();
  return (
    <nav className="flex flex-col gap-1.5" aria-label="Sections">
      {ITEMS.map((item) => {
        const active = path.startsWith(item.href.replace(/\/$/, ""));
        return (
          <Link
            key={item.href}
            href={item.href}
            title={item.label}
            aria-current={active ? "page" : undefined}
            className={`s-press group flex items-center justify-center gap-3 rounded-2xl p-2 text-lg font-extrabold transition lg:justify-start lg:p-2.5 ${
              active ? "bg-s-rose text-white shadow-[0_4px_0_0_var(--s-rose-deep)]" : "text-s-ink-2 hover:bg-s-bg hover:text-s-ink"
            }`}
          >
            <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl transition ${active ? "bg-white/20 text-white" : item.tint}`}>
              <Icon name={item.icon} className="h-6 w-6" />
            </span>
            <span className="hidden flex-1 lg:inline">{item.label}</span>
            {item.count && (
              <span className={`hidden rounded-full px-2.5 py-0.5 text-sm lg:inline ${active ? "bg-white/25" : "bg-s-bg text-s-ink-3"}`}>
                {counts[item.count]}
              </span>
            )}
          </Link>
        );
      })}
      <Link
        href="/admin/"
        title="Setup"
        className="s-press mt-3 flex items-center justify-center gap-3 rounded-2xl p-2 text-base font-bold text-s-ink-3 hover:bg-s-bg hover:text-s-ink lg:justify-start lg:p-2.5"
      >
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl">
          <Icon name="setup" className="h-5 w-5" />
        </span>
        <span className="hidden lg:inline">Setup</span>
      </Link>
    </nav>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/admin/icons";
import { Ago, Button, card, IconButton, inputClass, useRun } from "@/components/admin/kit";
import { MediaPicker } from "@/components/admin/media-picker";
import type { MenuItem, Profile } from "@/lib/admin/data";
import { postStatus, saveMenu, saveProfile, saveSiteIcon, saveTitle } from "../actions";

const STATUS_MAX = 160;

/** The site's tagline, written like a status update. */
export function StatusCard({ profile, status, updatedAt }: { profile: Profile; status: string; updatedAt: string | null }) {
  const [text, setText] = useState("");
  const { busy, run } = useRun();
  return (
    <section className={`${card} p-5 sm:p-6`}>
      <div className="flex gap-3 sm:gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={profile.avatar} alt="" className="h-12 w-12 shrink-0 rounded-2xl object-cover sm:h-14 sm:w-14" />
        <div className="min-w-0 flex-1">
          <textarea
            value={text}
            maxLength={STATUS_MAX}
            onChange={(e) => setText(e.target.value)}
            placeholder={`What's on your mind, ${profile.name.split(" ")[0]}?`}
            rows={2}
            className="w-full resize-none rounded-2xl bg-s-bg px-4 py-3 text-lg font-bold outline-none placeholder:text-s-ink-3 focus:shadow-[0_0_0_4px_var(--s-rose-soft)]"
          />
          <div className="mt-2 flex items-center justify-between gap-3">
            <span className={`text-sm font-bold ${text.length > STATUS_MAX - 20 ? "text-s-rose" : "text-s-ink-3"}`}>
              {text.length}/{STATUS_MAX}
            </span>
            <Button
              tone="primary"
              icon="sparkle"
              disabled={busy || !text.trim()}
              onClick={() =>
                run(
                  () => postStatus(text),
                  (r) => r.ok && setText(""),
                )
              }
            >
              Post status
            </Button>
          </div>
        </div>
      </div>
      {status && (
        <div className="mt-5 rounded-3xl border-2 border-s-line p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-extrabold text-s-ink-3">
              Your status · <Ago iso={updatedAt} />
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => run(() => postStatus(""))}
              className="text-sm font-extrabold text-s-ink-3 hover:text-s-rose-deep"
            >
              Clear
            </button>
          </div>
          <p className="mt-1 text-xl font-extrabold">{status}</p>
        </div>
      )}
      <p className="mt-3 text-sm font-semibold text-s-ink-3">Shown in search results and link previews under your site&apos;s name.</p>
    </section>
  );
}

export function ProfileCard({ profile }: { profile: Profile }) {
  const [name, setName] = useState(profile.name);
  const [avatar, setAvatar] = useState<{ path: string } | null>(null);
  const [picking, setPicking] = useState(false);
  const { busy, run } = useRun();
  return (
    <section className={`${card} flex flex-wrap items-center gap-5 p-5 sm:p-6`}>
      <button
        type="button"
        onClick={() => setPicking(true)}
        className="s-press group relative h-24 w-24 shrink-0 overflow-hidden rounded-3xl"
        title="Change picture"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={avatar ? `/wp-content/uploads/${avatar.path}` : profile.avatar}
          alt="Your picture"
          className="h-full w-full object-cover"
        />
        <span className="absolute inset-0 grid place-items-center bg-s-ink/40 text-white opacity-0 transition group-hover:opacity-100">
          <Icon name="image" className="h-7 w-7" />
        </span>
      </button>
      <label className="min-w-48 flex-1">
        <span className="mb-1 block font-extrabold">Your name</span>
        <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
        <span className="mt-1 block text-sm font-semibold text-s-ink-3">Shown on your posts as their writer.</span>
      </label>
      <Button
        tone="primary"
        icon="check"
        disabled={busy || (name.trim() === profile.name && !avatar)}
        onClick={() => run(() => saveProfile(profile.id, name, avatar?.path ?? null))}
      >
        Save
      </Button>
      {picking && (
        <MediaPicker
          title="Your picture"
          onClose={() => setPicking(false)}
          onPick={(m) => {
            if (m.path) setAvatar({ path: m.thumb ?? m.path });
            setPicking(false);
          }}
        />
      )}
    </section>
  );
}

export function SiteCard({ title, icon }: { title: string; icon: string | null }) {
  const [t, setT] = useState(title);
  const [picking, setPicking] = useState(false);
  const { busy, run } = useRun();
  return (
    <section className={`${card} space-y-5 p-5 sm:p-6`}>
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-48 flex-1">
          <span className="mb-1 block font-extrabold">Site title</span>
          <input className={`${inputClass} text-lg`} value={t} onChange={(e) => setT(e.target.value)} />
        </label>
        <Button tone="primary" icon="check" disabled={busy || t === title} onClick={() => run(() => saveTitle(t))}>
          Save
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <span className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-2xl bg-s-bg">
          {icon ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={icon} alt="Site icon" className="h-full w-full object-cover" />
          ) : (
            <Icon name="image" className="h-6 w-6 text-s-ink-3" />
          )}
        </span>
        <div className="min-w-40 flex-1">
          <p className="font-extrabold">Site icon</p>
          <p className="text-sm font-semibold text-s-ink-3">The little picture in the browser tab. Square pictures look best.</p>
        </div>
        <Button icon="image" onClick={() => setPicking(true)}>
          Change
        </Button>
      </div>
      {picking && (
        <MediaPicker
          title="Site icon"
          onClose={() => setPicking(false)}
          onPick={(m) => {
            setPicking(false);
            if (m.path) run(() => saveSiteIcon(m.path));
          }}
        />
      )}
    </section>
  );
}

/** The menu across the top of the site: drag to reorder, add a page, remove one. Deliberately plain. */
export function MenuEditor({ items, choices }: { items: MenuItem[]; choices: MenuItem[] }) {
  const [list, setList] = useState(items);
  const [drag, setDrag] = useState<number | null>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const { busy, run } = useRun();
  const changed = JSON.stringify(list) !== JSON.stringify(items);

  useEffect(() => {
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const available = choices.filter((c) => !list.some((i) => i.url === c.url) && c.label.toLowerCase().includes(q.toLowerCase()));
  const move = (from: number, to: number) => {
    if (from === to) return;
    const next = [...list];
    const [it] = next.splice(from, 1);
    next.splice(to, 0, it);
    setList(next);
  };

  return (
    <section className="rounded-3xl border-2 border-s-line p-4 sm:p-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-extrabold text-s-ink-2">Menu</p>
          <p className="text-sm font-semibold text-s-ink-3">
            The links across the top of your site. Drag them, or use the arrows, to reorder.
          </p>
        </div>
        {changed && (
          <Button size="sm" tone="primary" icon="check" disabled={busy} onClick={() => run(() => saveMenu(list))}>
            Save menu
          </Button>
        )}
      </div>
      <ul className="space-y-1.5">
        {list.map((item, i) => (
          <li
            key={item.url}
            draggable
            onDragStart={() => setDrag(i)}
            onDragOver={(e) => {
              e.preventDefault();
              if (drag !== null && drag !== i) {
                move(drag, i);
                setDrag(i);
              }
            }}
            onDragEnd={() => setDrag(null)}
            className={`flex cursor-grab items-center gap-2 rounded-2xl bg-s-card py-1.5 pl-3 pr-1.5 font-bold active:cursor-grabbing sm:gap-3 ${drag === i ? "opacity-50" : ""}`}
          >
            <Icon name="grip" className="h-4 w-4 text-s-ink-3 pointer-coarse:hidden" />
            <span className="min-w-0 flex-1 truncate">{item.label}</span>
            <span className="truncate font-mono text-xs text-s-ink-3 max-sm:hidden">{item.url}</span>
            <span className="flex shrink-0">
              <IconButton icon="up" label={`Move ${item.label} up`} disabled={i === 0} onClick={() => move(i, i - 1)} />
              <IconButton
                icon="chevron"
                label={`Move ${item.label} down`}
                disabled={i === list.length - 1}
                onClick={() => move(i, i + 1)}
              />
              <IconButton
                icon="x"
                label={`Remove ${item.label}`}
                onClick={() => setList(list.filter((_, k) => k !== i))}
                className="hover:text-s-rose-deep"
              />
            </span>
          </li>
        ))}
      </ul>
      <div ref={box} className="relative mt-3">
        <input
          className={`${inputClass} sm:text-sm`}
          placeholder="Add a page…"
          value={q}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
        />
        {open && available.length > 0 && (
          <ul className="absolute inset-x-0 top-full z-10 mt-1 max-h-60 overflow-auto rounded-2xl bg-s-card p-1 shadow-xl">
            {available.map((c) => (
              <li key={c.url}>
                <button
                  type="button"
                  onClick={() => {
                    setList([...list, c]);
                    setQ("");
                    setOpen(false);
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left font-bold hover:bg-s-bg"
                >
                  {c.label}
                  <span className="font-mono text-xs text-s-ink-3">{c.url}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {open && available.length === 0 && (
          <p className="absolute inset-x-0 top-full z-10 mt-1 rounded-2xl bg-s-card px-4 py-3 text-sm font-semibold text-s-ink-3 shadow-xl">
            {q ? "No other page matches. Pages already in the menu aren't listed." : "Every page is already in the menu."}
          </p>
        )}
      </div>
    </section>
  );
}

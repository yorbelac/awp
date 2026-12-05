"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/admin/icons";
import {
  BulkBar,
  Button,
  card,
  Checkbox,
  Empty,
  Filters,
  fmtDate,
  useDialogs,
  useRun,
  useSelection,
  type BulkAction,
} from "@/components/admin/kit";
import { WP_USERS_LABELS } from "./labels";
import type { ChatMessage, Conversation, MiloSettings } from "@/lib/admin/data";
import { bulkConversations } from "../actions";

type Filter = "visitors" | "tests" | "archived" | "trash";

export function Chats({
  conversations,
  chosen,
  messages,
  settings,
}: {
  conversations: Conversation[];
  chosen: string | null;
  messages: ChatMessage[] | null;
  settings: MiloSettings;
}) {
  const [filter, setFilter] = useState<Filter>("visitors");
  const dialogs = useDialogs();
  const { busy, run } = useRun();
  const match: Record<Filter, (c: Conversation) => boolean> = {
    visitors: (c) => !c.trashed && !c.archived && c.wpUserId === 0,
    tests: (c) => !c.trashed && !c.archived && c.wpUserId !== 0,
    archived: (c) => !c.trashed && c.archived,
    trash: (c) => c.trashed,
  };
  const shown = conversations.filter(match[filter]);
  const sel = useSelection(shown.map((c) => c.id));
  const act = (a: Parameters<typeof bulkConversations>[1], ids = sel.ids) => run(() => bulkConversations(ids, a), () => sel.clear());
  const current = conversations.find((c) => c.id === chosen) ?? null;

  const actions: BulkAction[] =
    filter === "trash"
      ? [
          { label: "Restore", icon: "restore", run: () => act("restore") },
          {
            label: "Delete forever",
            icon: "trash",
            danger: true,
            run: async () => {
              if (await dialogs.confirm({ title: "Delete these chats forever?", body: "This can't be undone.", confirm: "Delete forever", danger: true })) act("destroy");
            },
          },
        ]
      : [
          filter === "archived"
            ? { label: "Back to inbox", icon: "restore", run: () => act("unarchive") }
            : { label: "Archive", icon: "archive", run: () => act("archive") },
          { label: "Delete", icon: "trash", danger: true, run: () => act("trash") },
        ];

  return (
    <div className="grid gap-6 lg:grid-cols-[24rem_1fr]">
      <div>
        <div className="mb-3">
          <Filters
            value={filter}
            onChange={setFilter}
            options={[
              { value: "visitors", label: "Visitors", count: conversations.filter(match.visitors).length },
              { value: "tests", label: "Tests", count: conversations.filter(match.tests).length },
              { value: "archived", label: "Archived", count: conversations.filter(match.archived).length },
              { value: "trash", label: "Trash", count: conversations.filter(match.trash).length },
            ]}
          />
          {filter === "tests" && (
            <p className="mt-2 text-sm font-semibold text-s-ink-3">Chats from when someone was signed in to the old WordPress site, usually trying Milo out.</p>
          )}
        </div>
        <div className={`${card} s-scroll max-h-[70vh] overflow-auto`}>
          {shown.length > 0 && (
            <label className="flex items-center gap-3 border-b-2 border-s-line px-4 py-2.5 text-sm font-extrabold text-s-ink-3">
              <Checkbox checked={sel.all} onChange={sel.setAll} label="Select all" /> Select all
            </label>
          )}
          {shown.map((c) => (
            <div key={c.id} className={`flex items-center gap-3 border-b border-s-line px-4 py-3 last:border-0 ${c.id === chosen ? "bg-s-lilac-soft" : "hover:bg-s-bg"}`}>
              <Checkbox checked={sel.has(c.id)} onChange={(on) => sel.toggle(c.id, on)} label="Select chat" />
              <Link href={`/admin/milo/?c=${encodeURIComponent(c.id)}`} scroll={false} className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar wpUserId={c.wpUserId} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate font-extrabold">{WP_USERS_LABELS[c.wpUserId] ?? "A visitor"}</span>
                    <span className="shrink-0 text-xs font-bold text-s-ink-3">{fmtDate(c.last, { month: "short", day: "numeric" })}</span>
                  </span>
                  <span className="block truncate text-sm font-semibold text-s-ink-2">{c.preview || "(no message)"}</span>
                </span>
              </Link>
            </div>
          ))}
          {shown.length === 0 && (
            <div className="p-5">
              <Empty icon="milo" title="No chats here" />
            </div>
          )}
        </div>
      </div>

      <div className={`${card} flex min-h-[60vh] flex-col overflow-hidden`}>
        {current && messages ? (
          <>
            <div className="flex flex-wrap items-center gap-3 px-6 py-4 text-white" style={{ background: settings.headerColor }}>
              <Avatar wpUserId={current.wpUserId} light />
              <div className="flex-1">
                <p className="text-lg font-black">{WP_USERS_LABELS[current.wpUserId] ?? "A visitor"} and Milo</p>
                <p className="text-sm font-semibold opacity-80">
                  {fmtDate(current.started, { dateStyle: "long", timeStyle: "short" })} · {current.count} messages
                </p>
              </div>
              {!current.trashed && (
                <Button size="sm" icon={current.archived ? "restore" : "archive"} onClick={() => act(current.archived ? "unarchive" : "archive", [current.id])}>
                  {current.archived ? "Back to inbox" : "Archive"}
                </Button>
              )}
            </div>
            <div className="s-scroll flex-1 space-y-4 overflow-auto bg-s-bg/60 p-6">
              {messages.map((m) => (
                <div key={m.id} className={`flex items-end gap-2 ${m.role === "user" ? "justify-end" : ""}`}>
                  {m.role === "assistant" && (
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl text-white" style={{ background: settings.headerColor }}>
                      <Icon name="sparkle" className="h-5 w-5" />
                    </span>
                  )}
                  <div
                    className={`s-pop max-w-[75%] whitespace-pre-wrap rounded-3xl px-5 py-3.5 text-lg font-semibold leading-snug shadow-[0_3px_0_0_rgba(0,0,0,0.06)] ${
                      m.role === "user" ? "rounded-br-lg text-white" : "rounded-bl-lg bg-s-card"
                    }`}
                    style={m.role === "user" ? { background: settings.accentColor } : undefined}
                  >
                    {m.message}
                    <span className={`mt-1 block text-xs font-bold ${m.role === "user" ? "text-white/75" : "text-s-ink-3"}`}>
                      {fmtDate(m.time, { hour: "numeric", minute: "2-digit" })}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="grid flex-1 place-items-center p-8">
            <Empty icon="milo" title="Choose a chat">
              Pick one on the left to read it.
            </Empty>
          </div>
        )}
      </div>
      <BulkBar count={sel.ids.length} actions={actions} onClear={sel.clear} busy={busy} />
    </div>
  );
}

function Avatar({ wpUserId, light }: { wpUserId: number; light?: boolean }) {
  const name = WP_USERS_LABELS[wpUserId];
  return (
    <span
      className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-lg font-black ${
        light ? "bg-white/20 text-white" : name ? "bg-s-honey-soft text-s-honey" : "bg-s-sky-soft text-s-sky"
      }`}
    >
      {name ? name[0] : <Icon name="heart" className="h-5 w-5" />}
    </span>
  );
}


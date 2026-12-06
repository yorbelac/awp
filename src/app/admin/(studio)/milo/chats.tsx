"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/admin/icons";
import {
  BulkBar,
  Button,
  card,
  Checkbox,
  Empty,
  Filters,
  fmtDate,
  LinkButton,
  useDialogs,
  useRun,
  useSelection,
  type BulkAction,
} from "@/components/admin/kit";
import { WP_USERS_LABELS } from "./labels";
import type { ChatMessage, Conversation, MiloSettings } from "@/lib/admin/data";
import { bulkConversations } from "../actions";

type Filter = "inbox" | "starred" | "archived" | "trash";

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
  const [filter, setFilter] = useState<Filter>("inbox");
  const router = useRouter();
  const dialogs = useDialogs();
  const { busy, run } = useRun();
  const match: Record<Filter, (c: Conversation) => boolean> = {
    inbox: (c) => !c.trashed && !c.archived,
    starred: (c) => !c.trashed && isStarred(c),
    archived: (c) => !c.trashed && c.archived,
    trash: (c) => c.trashed,
  };
  // Stars change on the spot; the server catches up behind them.
  const [starOverride, setStarOverride] = useState<Record<string, boolean>>({});
  const isStarred = (c: Conversation) => starOverride[c.id] ?? c.starred;
  const toggleStar = (c: Conversation) => {
    const on = !isStarred(c);
    setStarOverride((o) => ({ ...o, [c.id]: on }));
    run(
      async () => {
        const r = await bulkConversations([c.id], on ? "star" : "unstar");
        return r.ok ? { ...r, message: undefined } : r;
      },
      (r) => !r.ok && setStarOverride((o) => ({ ...o, [c.id]: !on })),
    );
  };
  const shown = conversations.filter(match[filter]);
  const sel = useSelection(shown.map((c) => c.id));
  const act = (a: Parameters<typeof bulkConversations>[1], ids = sel.ids) =>
    run(
      () => bulkConversations(ids, a),
      () => sel.clear(),
    );
  const current = conversations.find((c) => c.id === chosen) ?? null;

  // On a phone the chat replaces the list, so start it at the top.
  useEffect(() => {
    if (chosen && window.matchMedia("(max-width: 1023px)").matches) window.scrollTo(0, 0);
  }, [chosen]);

  const deleteCurrent = (id: string) =>
    run(
      () => bulkConversations([id], "trash"),
      (r) => r.ok && router.push("/admin/milo/", { scroll: false }),
    );

  const actions: BulkAction[] =
    filter === "trash"
      ? [
          { label: "Restore", icon: "restore", run: () => act("restore") },
          {
            label: "Delete forever",
            icon: "trash",
            danger: true,
            run: async () => {
              if (
                await dialogs.confirm({
                  title: "Delete these chats forever?",
                  body: "This can't be undone.",
                  confirm: "Delete forever",
                  danger: true,
                })
              )
                act("destroy");
            },
          },
        ]
      : [
          filter === "starred"
            ? { label: "Unstar", icon: "star", run: () => act("unstar") }
            : { label: "Star", icon: "star", run: () => act("star") },
          filter === "archived"
            ? { label: "Back to inbox", icon: "restore", run: () => act("unarchive") }
            : { label: "Archive", icon: "archive", run: () => act("archive") },
          { label: "Delete", icon: "trash", danger: true, run: () => act("trash") },
        ];

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[24rem_minmax(0,1fr)]">
      <div className={chosen ? "max-lg:hidden" : ""}>
        <div className="mb-3">
          <Filters
            value={filter}
            onChange={setFilter}
            options={[
              { value: "inbox", label: "Inbox", count: conversations.filter(match.inbox).length },
              { value: "starred", label: "Starred", count: conversations.filter(match.starred).length },
              { value: "archived", label: "Archived", count: conversations.filter(match.archived).length },
              { value: "trash", label: "Trash", count: conversations.filter(match.trash).length },
            ]}
          />
        </div>
        <div className={`${card} s-scroll overflow-hidden lg:max-h-[70vh] lg:overflow-auto`}>
          {shown.length > 0 && (
            <label className="flex items-center gap-3 border-b-2 border-s-line px-4 py-2.5 text-sm font-extrabold text-s-ink-3">
              <Checkbox checked={sel.all} onChange={sel.setAll} label="Select all" /> Select all
            </label>
          )}
          {shown.map((c) => (
            <div
              key={c.id}
              className={`flex items-center gap-3 border-b border-s-line pl-4 last:border-0 ${c.id === chosen ? "bg-s-lilac-soft" : "hover:bg-s-bg"}`}
            >
              <Checkbox checked={sel.has(c.id)} onChange={(on) => sel.toggle(c.id, on)} label="Select chat" />
              <Star on={isStarred(c)} onClick={() => toggleStar(c)} />
              <Link
                href={`/admin/milo/?c=${encodeURIComponent(c.id)}`}
                scroll={false}
                className="flex min-w-0 flex-1 items-center gap-3 py-3 pr-4"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <Who wpUserId={c.wpUserId} />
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

      <div className={chosen ? "" : "max-lg:hidden"}>
        {chosen && (
          <div className="mb-3 lg:hidden">
            <LinkButton href="/admin/milo/" tone="soft" icon="back">
              All chats
            </LinkButton>
          </div>
        )}
        <div className={`${card} flex flex-col overflow-hidden lg:min-h-[60vh]`}>
          {current && messages ? (
            <>
              <div className="flex flex-wrap items-center gap-3 px-4 py-4 text-white sm:px-6" style={{ background: settings.headerColor }}>
                <Star on={isStarred(current)} onClick={() => toggleStar(current)} light />
                <div className="min-w-0 flex-1">
                  <p className="text-lg font-black leading-tight">{WP_USERS_LABELS[current.wpUserId] ?? "A visitor"} and Milo</p>
                  <p className="text-sm font-semibold opacity-80">
                    {fmtDate(current.started, { dateStyle: "medium", timeStyle: "short" })} · {current.count}{" "}
                    {current.count === 1 ? "message" : "messages"}
                  </p>
                </div>
                <div className="flex gap-2 max-sm:w-full max-sm:[&>*]:flex-1">
                  {current.trashed ? (
                    <Button size="sm" icon="restore" disabled={busy} onClick={() => act("restore", [current.id])}>
                      Restore
                    </Button>
                  ) : (
                    <>
                      <Button
                        size="sm"
                        icon={current.archived ? "restore" : "archive"}
                        disabled={busy}
                        onClick={() => act(current.archived ? "unarchive" : "archive", [current.id])}
                      >
                        {current.archived ? "Back to inbox" : "Archive"}
                      </Button>
                      <Button size="sm" tone="danger" icon="trash" disabled={busy} onClick={() => deleteCurrent(current.id)}>
                        Delete
                      </Button>
                    </>
                  )}
                </div>
              </div>
              <div className="s-scroll flex-1 space-y-4 overflow-auto bg-s-bg/60 p-3 sm:p-6">
                {messages.map((m) => (
                  <div key={m.id} className={`flex items-end gap-2 ${m.role === "user" ? "justify-end" : ""}`}>
                    {m.role === "assistant" && (
                      <span
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-xl text-white sm:h-10 sm:w-10 sm:rounded-2xl"
                        style={{ background: settings.headerColor }}
                      >
                        <Icon name="sparkle" className="h-5 w-5" />
                      </span>
                    )}
                    <div
                      className={`s-pop max-w-[85%] whitespace-pre-wrap rounded-3xl px-4 py-3 text-base font-semibold leading-snug shadow-[0_3px_0_0_rgba(0,0,0,0.06)] [overflow-wrap:anywhere] sm:max-w-[75%] sm:px-5 sm:py-3.5 sm:text-lg ${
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
              <Empty icon="milo" title={chosen ? "This chat isn't here any more" : "Choose a chat"}>
                {chosen ? "It may have been deleted forever." : "Pick one on the left to read it."}
              </Empty>
            </div>
          )}
        </div>
      </div>
      <BulkBar count={sel.ids.length} actions={actions} onClear={sel.clear} busy={busy} />
    </div>
  );
}

/** Who chatted. Test chats (someone signed in to the old WordPress site) stand out in honey. */
function Who({ wpUserId }: { wpUserId: number }) {
  const name = WP_USERS_LABELS[wpUserId];
  return name ? (
    <span className="flex min-w-0 items-center gap-2">
      <span className="truncate font-extrabold text-s-honey">{name}</span>
      <span className="shrink-0 rounded-full bg-s-honey-soft px-2 text-xs font-extrabold uppercase tracking-wide text-s-honey">Test</span>
    </span>
  ) : (
    <span className="truncate font-extrabold">A visitor</span>
  );
}

function Star({ on, onClick, light }: { on: boolean; onClick: () => void; light?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      aria-label={on ? "Unstar this chat" : "Star this chat"}
      title={on ? "Unstar" : "Star"}
      className={`s-press grid h-11 w-11 shrink-0 place-items-center rounded-2xl transition ${
        light
          ? "bg-white/20 text-white hover:bg-white/30"
          : on
            ? "bg-s-honey-soft text-s-honey"
            : "text-s-ink-3 hover:bg-s-honey-soft hover:text-s-honey"
      }`}
    >
      <Icon name="star" className={`h-5 w-5 ${on ? "fill-current" : ""}`} />
    </button>
  );
}

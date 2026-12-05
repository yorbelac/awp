"use client";

import { useState } from "react";
import { Icon } from "@/components/admin/icons";
import {
  BulkBar,
  card,
  Checkbox,
  Chip,
  Empty,
  Filters,
  fmtDate,
  PageHeader,
  useDialogs,
  useRun,
  useSelection,
  type BulkAction,
} from "@/components/admin/kit";
import type { CommentRow } from "@/lib/admin/data";
import { bulkComments } from "../actions";

type Filter = "all" | "shown" | "hidden" | "trash";

export function CommentList({ comments }: { comments: CommentRow[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const dialogs = useDialogs();
  const { busy, run } = useRun();
  const match: Record<Filter, (c: CommentRow) => boolean> = {
    all: (c) => !c.trashed,
    shown: (c) => !c.trashed && c.status === "approved",
    hidden: (c) => !c.trashed && c.status === "hidden",
    trash: (c) => c.trashed,
  };
  const shown = comments.filter(match[filter]);
  const sel = useSelection(shown.map((c) => c.id));
  const act = (a: Parameters<typeof bulkComments>[1]) =>
    run(
      () => bulkComments(sel.ids, a),
      () => sel.clear(),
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
                  title: "Delete forever?",
                  body: "Replies to these comments go too. This can't be undone.",
                  confirm: "Delete forever",
                  danger: true,
                })
              )
                act("destroy");
            },
          },
        ]
      : [
          { label: "Show", icon: "eye", run: () => act("show") },
          { label: "Hide", icon: "hidden", run: () => act("hide") },
          { label: "Delete", icon: "trash", danger: true, run: () => act("trash") },
        ];

  return (
    <div>
      <PageHeader title="Comments" sub="What readers wrote under your posts. New comments are switched off for now." />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Filters
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All", count: comments.filter(match.all).length },
            { value: "shown", label: "Shown", count: comments.filter(match.shown).length },
            { value: "hidden", label: "Hidden", count: comments.filter(match.hidden).length },
            { value: "trash", label: "Trash", count: comments.filter(match.trash).length },
          ]}
        />
        {shown.length > 0 && (
          <label className="flex items-center gap-2 font-bold text-s-ink-2">
            <Checkbox checked={sel.all} onChange={sel.setAll} label="Select all" /> Select all
          </label>
        )}
      </div>
      <div className="space-y-3">
        {shown.map((c) => (
          <article key={c.id} className={`${card} flex gap-3 p-4 sm:gap-4 sm:p-5 ${sel.has(c.id) ? "ring-4 ring-s-rose" : ""}`}>
            <Checkbox checked={sel.has(c.id)} onChange={(on) => sel.toggle(c.id, on)} label={`Select comment by ${c.author}`} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {c.avatar ? (
              <img src={c.avatar} alt="" className="h-10 w-10 shrink-0 rounded-2xl sm:h-12 sm:w-12" />
            ) : (
              <span className="h-10 w-10 shrink-0 rounded-2xl bg-s-bg sm:h-12 sm:w-12" />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-lg font-black">{c.author || "Someone"}</span>
                <span className="text-sm font-bold text-s-ink-3">{fmtDate(c.date, { dateStyle: "medium", timeStyle: "short" })}</span>
                {c.replyTo && <span className="text-sm font-bold text-s-ink-3">replying to {c.replyTo}</span>}
                {c.status === "hidden" && (
                  <Chip className="bg-s-lilac-soft text-s-lilac">
                    <Icon name="hidden" className="h-3.5 w-3.5" /> Hidden
                  </Chip>
                )}
              </div>
              <div
                className="mt-2 font-semibold leading-relaxed text-s-ink [overflow-wrap:anywhere] [&_p+p]:mt-2"
                dangerouslySetInnerHTML={{ __html: c.html }}
              />
              <a
                href={`/${c.postSlug}/#comment-${c.id}`}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex items-center gap-1 text-sm font-extrabold text-s-rose-deep hover:underline"
              >
                On “{c.postTitle}” <Icon name="external" className="h-3.5 w-3.5" />
              </a>
            </div>
          </article>
        ))}
        {shown.length === 0 && <Empty icon="comments" title={filter === "trash" ? "The Trash is empty" : "No comments here"} />}
      </div>
      <BulkBar count={sel.ids.length} actions={actions} onClear={sel.clear} busy={busy} />
    </div>
  );
}

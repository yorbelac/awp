"use client";

import { useRouter, useSelectedLayoutSegment } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { Icon } from "@/components/admin/icons";
import {
  BulkBar,
  Button,
  Checkbox,
  Empty,
  Filters,
  fmtDate,
  inputClass,
  PageHeader,
  StatusIcon,
  useDialogs,
  useRun,
  useSelection,
} from "@/components/admin/kit";
import type { PostRow } from "@/lib/admin/data";
import { bulkPosts, createPost, type PostBulk } from "../actions";
import { postBulkActions } from "./bulk";

type Filter = "all" | "publish" | "draft" | "private" | "locked" | "trash";

export function PostsShell({ posts, children }: { posts: PostRow[]; children: ReactNode }) {
  const segment = useSelectedLayoutSegment();
  const openId = segment ? Number(segment) : null;
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [creating, startCreate] = useTransition();
  const dialogs = useDialogs();
  const { busy, run } = useRun();

  const live = posts.filter((p) => !p.trashed);
  const match: Record<Filter, (p: PostRow) => boolean> = {
    all: (p) => !p.trashed,
    publish: (p) => !p.trashed && p.status === "publish",
    draft: (p) => !p.trashed && p.status === "draft",
    private: (p) => !p.trashed && p.status === "private",
    locked: (p) => !p.trashed && p.locked,
    trash: (p) => p.trashed,
  };
  const shown = posts.filter(match[filter]).filter((p) => !q || p.title.toLowerCase().includes(q.toLowerCase()));
  const sel = useSelection(shown.map((p) => p.id));
  const act = (action: PostBulk, password?: string) => run(() => bulkPosts(sel.ids, action, password), (r) => r.ok && sel.clear());
  const open = (id: number) => router.push(`/admin/posts/${id}/`, { scroll: false });
  const compact = openId !== null;

  const list = (
    <div className={compact ? "flex h-[calc(100vh-4rem)] flex-col" : ""}>
      {!compact && (
        <PageHeader title="Posts" sub={`${live.length} posts · ${live.filter((p) => p.status === "publish").length} live on your site`}>
          <Button tone="primary" size="lg" icon="plus" disabled={creating} onClick={() => startCreate(() => createPost("post"))}>
            New post
          </Button>
        </PageHeader>
      )}
      {!compact && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <Filters
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "All", count: live.length },
              { value: "publish", label: "Live", count: posts.filter(match.publish).length },
              { value: "draft", label: "Drafts", count: posts.filter(match.draft).length },
              { value: "private", label: "Hidden", count: posts.filter(match.private).length },
              { value: "locked", label: "Locked", count: posts.filter(match.locked).length },
              { value: "trash", label: "Trash", count: posts.filter(match.trash).length },
            ]}
          />
          <div className="relative w-full sm:w-72">
            <Icon name="search" className="absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-s-ink-3" />
            <input className={`${inputClass} pl-11`} placeholder="Search titles" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
      )}
      {compact && (
        <div className="mb-3 flex items-center gap-2">
          <Button tone="ghost" icon="back" onClick={() => router.push("/admin/posts/", { scroll: false })}>
            All posts
          </Button>
        </div>
      )}

      <div className={`rounded-3xl bg-s-card shadow-[0_3px_0_0_var(--s-line)] ${compact ? "s-scroll min-h-0 flex-1 overflow-auto" : ""}`}>
        {!compact && shown.length > 0 && (
          <div className="grid grid-cols-[2.5rem_5rem_1fr_9rem_6rem] items-center gap-3 border-b-2 border-s-line px-5 py-3 text-sm font-extrabold uppercase tracking-wide text-s-ink-3 max-md:grid-cols-[2.5rem_5rem_1fr]">
            <Checkbox checked={sel.all} onChange={sel.setAll} label="Select all" />
            <span>Status</span>
            <span>Title</span>
            <span className="max-md:hidden">Published</span>
            <span className="text-right max-md:hidden">Words</span>
          </div>
        )}
        {shown.map((p) =>
          compact ? (
            <button
              key={p.id}
              type="button"
              onClick={() => open(p.id)}
              className={`flex w-full items-center gap-3 border-b border-s-line px-4 py-3 text-left transition last:border-0 ${
                p.id === openId ? "bg-s-rose-soft" : "hover:bg-s-bg"
              }`}
            >
              <span className="min-w-0 flex-1">
                <span className={`block truncate font-extrabold ${p.id === openId ? "text-s-rose-deep" : ""}`}>{p.title || "Untitled"}</span>
                <span className="text-sm font-semibold text-s-ink-3">{p.date ? fmtDate(p.date) : "Not published"}</span>
              </span>
              <span className="scale-75">
                <StatusIcon status={p.status} locked={p.locked} />
              </span>
            </button>
          ) : (
            <div
              key={p.id}
              role="button"
              tabIndex={0}
              onClick={() => open(p.id)}
              onKeyDown={(e) => e.key === "Enter" && open(p.id)}
              className={`grid cursor-pointer grid-cols-[2.5rem_5rem_1fr_9rem_6rem] items-center gap-3 border-b border-s-line px-5 py-4 transition last:border-0 hover:bg-s-bg max-md:grid-cols-[2.5rem_5rem_1fr] ${
                sel.has(p.id) ? "bg-s-rose-soft/60" : ""
              }`}
            >
              <Checkbox checked={sel.has(p.id)} onChange={(on) => sel.toggle(p.id, on)} label={`Select ${p.title}`} />
              <StatusIcon status={p.status} locked={p.locked} />
              <span className="truncate text-lg font-extrabold">{p.title || "Untitled"}</span>
              <span className="font-semibold text-s-ink-2 max-md:hidden">{p.date ? fmtDate(p.date) : "—"}</span>
              <span className="text-right font-bold tabular-nums text-s-ink-2 max-md:hidden">{p.words.toLocaleString("en-US")}</span>
            </div>
          ),
        )}
        {shown.length === 0 && (
          <div className="p-6">
            <Empty icon={filter === "trash" ? "trash" : "posts"} title={filter === "trash" ? "The Trash is empty" : "No posts here"} />
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {compact ? (
        <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
          <div className="max-lg:hidden">{list}</div>
          <div className="min-w-0">{children}</div>
        </div>
      ) : (
        list
      )}
      {!compact && <BulkBar count={sel.ids.length} actions={postBulkActions(filter === "trash", act, dialogs, sel.ids.length)} onClear={sel.clear} busy={busy} />}
    </>
  );
}

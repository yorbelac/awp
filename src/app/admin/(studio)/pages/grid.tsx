"use client";

import { useState } from "react";
import { Icon } from "@/components/admin/icons";
import {
  BulkBar,
  Button,
  card,
  Checkbox,
  Empty,
  Filters,
  LinkButton,
  PageHeader,
  STATUS,
  StatusIcon,
  useDialogs,
  useRun,
  useSelection,
  type BulkAction,
} from "@/components/admin/kit";
import type { PostRow } from "@/lib/admin/data";
import { bulkPosts, type PostBulk } from "../actions";
import { postBulkActions } from "../posts/bulk";

type Filter = "all" | "trash";

/** The home page isn't stored as a page (it's the list of posts), but it can be changed too. */
const HOME = { slug: "home", url: "/", title: "Home" };

export function PagesGrid({ pages }: { pages: PostRow[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const shown = pages.filter((p) => (filter === "trash" ? p.trashed : !p.trashed));
  const sel = useSelection(shown.map((p) => p.id));
  const dialogs = useDialogs();
  const { busy, run } = useRun();
  const act = (action: PostBulk, password?: string) => run(() => bulkPosts(sel.ids, action, password), (r) => r.ok && sel.clear());
  const actions: BulkAction[] = postBulkActions(filter === "trash", act, dialogs, sel.ids.length);

  return (
    <div>
      <PageHeader title="Pages" sub="Each page of your site. Ask your AI assistant to change one: copy its prompt and paste it in." />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Filters
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "Pages", count: pages.filter((p) => !p.trashed).length + 1 },
            { value: "trash", label: "Trash", count: pages.filter((p) => p.trashed).length },
          ]}
        />
        {shown.length > 0 && (
          <label className="flex items-center gap-2 font-bold text-s-ink-2">
            <Checkbox checked={sel.all} onChange={sel.setAll} label="Select all" /> Select all
          </label>
        )}
      </div>

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {filter === "all" && <PageCard slug={HOME.slug} url={HOME.url} title={HOME.title} live />}
        {shown.map((p) => (
          <PageCard
            key={p.id}
            slug={p.slug}
            url={`/${p.slug}/`}
            title={p.title || "Untitled"}
            live={p.status === "publish" && !p.trashed}
            row={p}
            picked={sel.has(p.id)}
            onPick={(on) => sel.toggle(p.id, on)}
          />
        ))}
      </div>
      {filter === "trash" && shown.length === 0 && <Empty icon="trash" title="The Trash is empty" />}
      <BulkBar count={sel.ids.length} actions={actions} onClear={sel.clear} busy={busy} />
    </div>
  );
}

function PageCard({
  slug,
  url,
  title,
  live,
  row,
  picked,
  onPick,
}: {
  slug: string;
  url: string;
  title: string;
  live: boolean;
  row?: PostRow;
  picked?: boolean;
  onPick?: (on: boolean) => void;
}) {
  const { toast } = useDialogs();
  const copy = async () => {
    await navigator.clipboard.writeText(`In this session I want to change ${slug} page.`);
    toast("Prompt copied. Paste it into your assistant.");
  };
  return (
    <article className={`${card} group overflow-hidden transition ${picked ? "ring-4 ring-s-rose" : ""}`}>
      <div className="relative aspect-[16/10] overflow-hidden bg-s-bg">
        {live ? (
          // A live, shrunken view of the page: 1280px wide, scaled to the card.
          <iframe
            src={url}
            title={`Preview of ${title}`}
            loading="lazy"
            tabIndex={-1}
            aria-hidden
            className="pointer-events-none absolute left-0 top-0 h-[400%] w-[400%] origin-top-left scale-25 border-0"
          />
        ) : (
          <div className="grid h-full place-items-center bg-s-line/50 text-center font-bold text-s-ink-3">
            <div>
              <Icon name={row?.trashed ? "trash" : STATUS[row?.status ?? "draft"].icon} className="mx-auto h-8 w-8" />
              <p className="mt-2">{row?.trashed ? "In the Trash" : "Not on the site yet"}</p>
            </div>
          </div>
        )}
        {onPick && (
          <div className="absolute left-3 top-3">
            <Checkbox checked={!!picked} onChange={onPick} label={`Select ${title}`} />
          </div>
        )}
        {row && (
          <div className="absolute right-3 top-3 rounded-2xl bg-white/90 p-1 shadow">
            <StatusIcon status={row.status} locked={row.locked} />
          </div>
        )}
      </div>
      <div className="p-5">
        <h2 className="truncate text-xl font-black">{title}</h2>
        <p className="mt-0.5 truncate font-mono text-sm font-semibold text-s-ink-3">/{slug === "home" ? "" : `${slug}/`}</p>
        {!row?.trashed && (
          <div className="mt-4 flex gap-2">
            {live && (
              <LinkButton href={url} external icon="external" className="flex-1">
                Open
              </LinkButton>
            )}
            <Button tone="primary" icon="copy" onClick={copy} className="flex-1">
              Copy prompt
            </Button>
          </div>
        )}
      </div>
    </article>
  );
}

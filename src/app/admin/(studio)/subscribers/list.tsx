"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/admin/icons";
import {
  BulkBar,
  Button,
  card,
  Checkbox,
  Chip,
  Empty,
  Filters,
  fmtDate,
  inputClass,
  PageHeader,
  useDialogs,
  useRun,
  useSelection,
  type BulkAction,
} from "@/components/admin/kit";
import type { SubscriberRow } from "@/lib/admin/data";
import { addSubscriber, bulkSubscribers, importSubscribers } from "../actions";

type Filter = "active" | "pending" | "unsubscribed" | "trash";

/** Reads a CSV export (e.g. WordPress.com → Subscribers → Download): finds the email, name and date columns. */
function parseCsv(text: string) {
  const rows = text
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .map((line) => {
      const out: string[] = [];
      let cur = "";
      let quoted = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (quoted) {
          if (ch === '"' && line[i + 1] === '"') ((cur += '"'), i++);
          else if (ch === '"') quoted = false;
          else cur += ch;
        } else if (ch === '"') quoted = true;
        else if (ch === ",") (out.push(cur), (cur = ""));
        else cur += ch;
      }
      out.push(cur);
      return out.map((c) => c.trim());
    });
  if (rows.length === 0) return [];
  const head = rows[0].map((h) => h.toLowerCase());
  const hasHead = !head.some((h) => h.includes("@"));
  const col = (re: RegExp) => (hasHead ? head.findIndex((h) => re.test(h)) : -1);
  const body = hasHead ? rows.slice(1) : rows;
  let e = col(/e-?mail/);
  if (e < 0) e = body[0]?.findIndex((c) => c.includes("@")) ?? -1;
  const n = col(/name/);
  const d = col(/date|since|subscribed/);
  return body.map((r) => ({ email: r[e] ?? "", name: n >= 0 ? r[n] : "", since: d >= 0 ? r[d] : "" }));
}

export function SubscriberList({ subscribers }: { subscribers: SubscriberRow[] }) {
  const [filter, setFilter] = useState<Filter>("active");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const dialogs = useDialogs();
  const { busy, run } = useRun();
  const match: Record<Filter, (s: SubscriberRow) => boolean> = {
    active: (s) => !s.trashed && s.status === "active",
    pending: (s) => !s.trashed && s.status === "pending",
    unsubscribed: (s) => !s.trashed && s.status === "unsubscribed",
    trash: (s) => s.trashed,
  };
  const shown = subscribers.filter(match[filter]);
  const sel = useSelection(shown.map((s) => s.id));
  const act = (a: Parameters<typeof bulkSubscribers>[1]) =>
    run(
      () => bulkSubscribers(sel.ids, a),
      () => sel.clear(),
    );

  const exportCsv = () => {
    const lines = [
      ["email", "name", "status", "subscribed"],
      ...subscribers.filter((s) => !s.trashed).map((s) => [s.email, s.name, s.status, s.since]),
    ];
    const csv = lines.map((l) => l.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "subscribers.csv";
    a.click();
  };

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
                await dialogs.confirm({ title: "Delete forever?", body: "This can't be undone.", confirm: "Delete forever", danger: true })
              )
                act("destroy");
            },
          },
        ]
      : [
          filter === "active"
            ? { label: "Unsubscribe", icon: "x", run: () => act("unsubscribe") }
            : filter === "pending"
              ? { label: "Mark as confirmed", icon: "heart", run: () => act("resubscribe") }
              : { label: "Subscribe again", icon: "heart", run: () => act("resubscribe") },
          { label: "Delete", icon: "trash", danger: true, run: () => act("trash") },
        ];

  return (
    <div>
      <PageHeader title="Subscribers" sub="People who get your new posts by email.">
        <input
          ref={file}
          type="file"
          accept=".csv,text/csv"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) run(async () => importSubscribers(parseCsv(await f.text())));
          }}
        />
        <Button icon="upload" onClick={() => file.current?.click()}>
          Import a list
        </Button>
        <Button icon="download" onClick={exportCsv} disabled={subscribers.length === 0}>
          Download
        </Button>
      </PageHeader>

      <form
        className={`${card} mb-5 flex flex-wrap items-end gap-3 p-5`}
        onSubmit={(e) => {
          e.preventDefault();
          run(
            () => addSubscriber(email, name),
            (r) => r.ok && (setEmail(""), setName("")),
          );
        }}
      >
        <label className="min-w-full flex-[2] sm:min-w-56">
          <span className="mb-1 block text-sm font-extrabold text-s-ink-2">Email</span>
          <input
            className={inputClass}
            type="email"
            required
            placeholder="friend@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="min-w-full flex-1 sm:min-w-40">
          <span className="mb-1 block text-sm font-extrabold text-s-ink-2">Name (optional)</span>
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <Button type="submit" tone="primary" icon="plus" disabled={busy}>
          Add
        </Button>
      </form>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Filters
          value={filter}
          onChange={setFilter}
          options={[
            { value: "active", label: "Subscribed", count: subscribers.filter(match.active).length },
            ...(subscribers.some(match.pending)
              ? [{ value: "pending" as const, label: "Waiting to confirm", count: subscribers.filter(match.pending).length }]
              : []),
            { value: "unsubscribed", label: "Unsubscribed", count: subscribers.filter(match.unsubscribed).length },
            { value: "trash", label: "Trash", count: subscribers.filter(match.trash).length },
          ]}
        />
      </div>

      {shown.length === 0 ? (
        <Empty icon="subscribers" title={filter === "active" ? "No subscribers yet" : "Nobody here"}>
          {filter === "active" && (
            <>
              Your subscribers from WordPress are kept by WordPress.com. Download them there (Jetpack → Subscribers → Download as CSV) and
              press <b>Import a list</b>.
            </>
          )}
        </Empty>
      ) : (
        <div className={`${card} overflow-hidden`}>
          <div className="grid grid-cols-[2.5rem_1fr_1fr_9rem] items-center gap-3 border-b-2 border-s-line px-5 py-3 text-sm font-extrabold uppercase tracking-wide text-s-ink-3 max-md:grid-cols-[2.5rem_1fr]">
            <Checkbox checked={sel.all} onChange={sel.setAll} label="Select all" />
            <span>Email</span>
            <span className="max-md:hidden">Name</span>
            <span className="max-md:hidden">Since</span>
          </div>
          {shown.map((s) => (
            <div
              key={s.id}
              className={`grid grid-cols-[2.5rem_1fr_1fr_9rem] items-center gap-3 border-b border-s-line px-4 py-3.5 sm:px-5 last:border-0 max-md:grid-cols-[2.5rem_1fr] ${sel.has(s.id) ? "bg-s-rose-soft/60" : ""}`}
            >
              <Checkbox checked={sel.has(s.id)} onChange={(on) => sel.toggle(s.id, on)} label={`Select ${s.email}`} />
              <span className="flex min-w-0 items-center gap-2 truncate font-extrabold">
                <Icon name="subscribers" className="h-4 w-4 text-s-sky" />
                {s.email}
                {s.source === "jetpack" && <Chip className="bg-s-bg text-s-ink-3">from WordPress</Chip>}
              </span>
              <span className="truncate font-semibold text-s-ink-2 max-md:hidden">{s.name || "—"}</span>
              <span className="font-semibold text-s-ink-2 max-md:hidden">{fmtDate(s.since)}</span>
            </div>
          ))}
        </div>
      )}
      <BulkBar count={sel.ids.length} actions={actions} onClear={sel.clear} busy={busy} />
    </div>
  );
}

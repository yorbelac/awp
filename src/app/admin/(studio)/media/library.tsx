"use client";

import { useRef, useState } from "react";
import { Icon, type IconName } from "@/components/admin/icons";
import {
  BulkBar,
  Button,
  Checkbox,
  Chip,
  Empty,
  Filters,
  fmtDate,
  inputClass,
  Modal,
  PageHeader,
  Tabs,
  useDialogs,
  useRun,
  useSelection,
  type BulkAction,
} from "@/components/admin/kit";
import { Thumb } from "@/components/admin/media-picker";
import { uploadFile } from "@/components/admin/upload";
import type { MediaRow } from "@/lib/admin/data";
import { bulkMedia, updateMedia } from "../actions";

export type Kind = "gallery" | "audio" | "video" | "documents" | "other";

const DOCS = /^(application\/(pdf|msword|rtf|epub|vnd\.(openxmlformats|oasis|ms-))|text\/)/;

function kindOf(mime: string): Kind {
  if (mime.startsWith("image/")) return "gallery";
  if (mime.startsWith("audio/")) return "audio";
  if (mime.startsWith("video/")) return "video";
  if (DOCS.test(mime)) return "documents";
  return "other";
}

const TABS: { key: Kind; label: string; icon: IconName }[] = [
  { key: "gallery", label: "Gallery", icon: "image" },
  { key: "audio", label: "Audio", icon: "audio" },
  { key: "video", label: "Video", icon: "video" },
  { key: "documents", label: "Documents", icon: "doc" },
  { key: "other", label: "Other", icon: "file" },
];

const fileName = (m: MediaRow) => m.path?.split("/").pop() ?? m.title;
const url = (path: string) => `/wp-content/uploads/${path}`;

export function Library({ media, kind }: { media: MediaRow[]; kind: Kind }) {
  const [trash, setTrash] = useState<"library" | "trash">("library");
  const [open, setOpen] = useState<MediaRow | null>(null);
  const [uploads, setUploads] = useState<{ name: string; pct: number }[]>([]);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const dialogs = useDialogs();
  const { busy, run } = useRun();

  const ofKind = media.filter((m) => kindOf(m.mime) === kind);
  const shown = ofKind.filter((m) => (trash === "trash" ? m.trashed : !m.trashed));
  const sel = useSelection(shown.map((m) => m.id));

  const upload = async (files: File[]) => {
    for (const f of files) {
      setUploads((u) => [...u, { name: f.name, pct: 0 }]);
      try {
        const r = await uploadFile(f, (pct) => setUploads((u) => u.map((x) => (x.name === f.name ? { ...x, pct } : x))));
        dialogs.toast(r.message ?? "Uploaded", r.ok);
      } catch {
        dialogs.toast(`${f.name} didn't upload. Try again.`, false);
      }
      setUploads((u) => u.filter((x) => x.name !== f.name));
    }
  };

  const actions: BulkAction[] =
    trash === "trash"
      ? [
          {
            label: "Restore",
            icon: "restore",
            run: () =>
              run(
                () => bulkMedia(sel.ids, "restore"),
                () => sel.clear(),
              ),
          },
          {
            label: "Delete forever",
            icon: "trash",
            danger: true,
            run: async () => {
              const ok = await dialogs.confirm({
                title: "Delete forever?",
                body: "The files are removed from your media store for good. Anything a post still shows is kept.",
                confirm: "Delete forever",
                danger: true,
              });
              if (ok)
                run(
                  () => bulkMedia(sel.ids, "destroy"),
                  () => sel.clear(),
                );
            },
          },
        ]
      : [
          {
            label: "Delete",
            icon: "trash",
            danger: true,
            run: () =>
              run(
                () => bulkMedia(sel.ids, "trash"),
                () => sel.clear(),
              ),
          },
        ];

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => e.currentTarget === e.target && setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        upload([...e.dataTransfer.files]);
      }}
      className="relative min-h-[70vh]"
    >
      <PageHeader
        title="Media"
        sub="Pictures are shrunk to the smallest format each visitor's browser can show (AVIF, then WebP, then JPEG/PNG)."
      >
        <input ref={input} type="file" multiple hidden onChange={(e) => e.target.files && upload([...e.target.files])} />
        <Button tone="primary" size="lg" icon="upload" onClick={() => input.current?.click()}>
          Upload
        </Button>
      </PageHeader>

      <Tabs
        active={kind}
        tabs={TABS.map((t) => ({
          ...t,
          href: `/admin/media/?tab=${t.key}`,
          count: media.filter((m) => !m.trashed && kindOf(m.mime) === t.key).length,
        }))}
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Filters
          value={trash}
          onChange={setTrash}
          options={[
            { value: "library", label: "Library", count: ofKind.filter((m) => !m.trashed).length },
            { value: "trash", label: "Trash", count: ofKind.filter((m) => m.trashed).length },
          ]}
        />
        {shown.length > 0 && (
          <label className="flex items-center gap-2 font-bold text-s-ink-2">
            <Checkbox checked={sel.all} onChange={sel.setAll} label="Select all" /> Select all
          </label>
        )}
      </div>

      {uploads.length > 0 && (
        <div className="mb-4 space-y-2">
          {uploads.map((u) => (
            <div key={u.name} className="flex items-center gap-3 rounded-2xl bg-s-card px-4 py-3 font-bold">
              <Icon name="upload" className="h-5 w-5 text-s-rose" />
              <span className="min-w-0 flex-1 truncate">{u.name}</span>
              <span className="h-2.5 w-20 shrink-0 overflow-hidden rounded-full bg-s-bg sm:w-40">
                <span className="block h-full rounded-full bg-s-rose transition-all" style={{ width: `${u.pct}%` }} />
              </span>
              <span className="w-24 shrink-0 text-right text-sm text-s-ink-3">
                {u.pct >= 100 ? "Making copies…" : `${Math.round(u.pct)}%`}
              </span>
            </div>
          ))}
        </div>
      )}

      {shown.length === 0 ? (
        <Empty
          icon={trash === "trash" ? "trash" : TABS.find((t) => t.key === kind)!.icon}
          title={trash === "trash" ? "The Trash is empty" : "Nothing here yet"}
        >
          {trash === "library" && "Press Upload, or drop files anywhere on this page."}
        </Empty>
      ) : kind === "gallery" ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 2xl:grid-cols-6">
          {shown.map((m) => (
            <div
              key={m.id}
              className={`group relative aspect-square overflow-hidden rounded-3xl bg-s-card shadow-[0_3px_0_0_var(--s-line)] transition ${
                sel.has(m.id) ? "ring-4 ring-s-rose" : ""
              }`}
            >
              <button type="button" onClick={() => setOpen(m)} className="h-full w-full" title={m.title}>
                <Thumb m={m} className="h-full w-full object-cover transition group-hover:scale-105" />
              </button>
              <div
                className={`absolute left-3 top-3 transition ${sel.has(m.id) ? "" : "opacity-0 group-hover:opacity-100 pointer-coarse:opacity-100"}`}
              >
                <Checkbox checked={sel.has(m.id)} onChange={(on) => sel.toggle(m.id, on)} label={`Select ${m.title}`} />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((m) => (
            <div
              key={m.id}
              className={`flex items-center gap-4 rounded-3xl bg-s-card p-4 shadow-[0_3px_0_0_var(--s-line)] ${sel.has(m.id) ? "ring-4 ring-s-rose" : ""}`}
            >
              <Checkbox checked={sel.has(m.id)} onChange={(on) => sel.toggle(m.id, on)} label={`Select ${m.title}`} />
              <button type="button" onClick={() => setOpen(m)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-s-lilac-soft text-s-lilac">
                  <Icon name={TABS.find((t) => t.key === kind)!.icon} className="h-7 w-7" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-lg font-extrabold">{m.title || fileName(m)}</span>
                  <span className="text-sm font-semibold text-s-ink-3">{fmtDate(m.date)}</span>
                </span>
              </button>
            </div>
          ))}
        </div>
      )}

      {dragging && (
        <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center bg-s-rose/15 backdrop-blur-[2px]">
          <div className="rounded-[2rem] border-4 border-dashed border-s-rose bg-s-card px-12 py-10 text-2xl font-black text-s-rose-deep">
            Drop to upload
          </div>
        </div>
      )}
      {open && <Details m={open} onClose={() => setOpen(null)} />}
      <BulkBar count={sel.ids.length} actions={actions} onClear={sel.clear} busy={busy} />
    </div>
  );
}

function Details({ m, onClose }: { m: MediaRow; onClose: () => void }) {
  const [fields, setFields] = useState({ title: m.title, alt: m.alt, caption: m.caption });
  const { toast } = useDialogs();
  const { busy, run } = useRun();
  const kind = kindOf(m.mime);
  const ext = m.path?.split(".").pop()?.toUpperCase();
  const fast = m.path ? m.variants.includes(m.path) : false;
  return (
    <Modal title={m.title || fileName(m)} onClose={onClose} wide>
      <div className="grid gap-6 md:grid-cols-[1.3fr_1fr]">
        <div className="grid min-h-48 place-items-center overflow-hidden rounded-3xl bg-s-bg">
          {kind === "gallery" && <Thumb m={m} large className="max-h-[60vh] w-auto object-contain" />}
          {kind === "audio" && m.path && <audio controls src={url(m.path)} className="w-11/12" />}
          {kind === "video" && m.path && <video controls src={url(m.path)} className="max-h-[60vh] w-full" />}
          {(kind === "documents" || kind === "other") && <Icon name="doc" className="h-16 w-16 text-s-ink-3" />}
        </div>
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {fast && <Chip className="bg-s-mint-soft text-s-mint">AVIF</Chip>}
            {fast && <Chip className="bg-s-sky-soft text-s-sky">WebP</Chip>}
            {ext && <Chip className="bg-s-bg text-s-ink-2">{ext}</Chip>}
            {m.width && <Chip className="bg-s-bg text-s-ink-2">{`${m.width} × ${m.height}`}</Chip>}
            {m.date && <Chip className="bg-s-bg text-s-ink-2">{fmtDate(m.date)}</Chip>}
          </div>
          <Field label="Title" value={fields.title} onChange={(title) => setFields({ ...fields, title })} />
          {kind === "gallery" && (
            <Field
              label="Description for screen readers"
              value={fields.alt}
              onChange={(alt) => setFields({ ...fields, alt })}
              placeholder="What's in the picture?"
            />
          )}
          <Field label="Caption" value={fields.caption} onChange={(caption) => setFields({ ...fields, caption })} />
          <div className="flex flex-wrap gap-2 pt-2">
            <Button tone="primary" icon="check" disabled={busy} onClick={() => run(() => updateMedia(m.id, fields))}>
              Save
            </Button>
            {m.path && (
              <Button
                icon="link"
                onClick={async () => {
                  await navigator.clipboard.writeText(new URL(url(m.path!), location.origin).href);
                  toast("Link copied");
                }}
              >
                Copy link
              </Button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-extrabold text-s-ink-2">{label}</span>
      <input className={inputClass} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { pickerImages } from "@/app/admin/(studio)/actions";
import type { MediaRow } from "@/lib/admin/data";
import { Icon } from "./icons";
import { Button, inputClass, Modal, useDialogs } from "./kit";
import { uploadFile } from "./upload";

/** A picture from the library, as the smallest format the browser supports. */
export function Thumb({ m, className = "", large }: { m: Pick<MediaRow, "path" | "thumb" | "variants" | "alt">; className?: string; large?: boolean }) {
  const path = large ? m.path : (m.thumb ?? m.path);
  if (!path) return null;
  const url = `/wp-content/uploads/${path}`;
  const has = m.variants.includes(path);
  return (
    <picture>
      {has && <source type="image/avif" srcSet={`${url}.avif`} />}
      {has && <source type="image/webp" srcSet={`${url}.webp`} />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt={m.alt} loading="lazy" decoding="async" className={className} />
    </picture>
  );
}

/** Choose a picture from the library, or upload a new one. */
export function MediaPicker({ title = "Choose a picture", onPick, onClose }: { title?: string; onPick: (m: MediaRow) => void; onClose: () => void }) {
  const [items, setItems] = useState<MediaRow[] | null>(null);
  const [q, setQ] = useState("");
  const [uploading, setUploading] = useState<number | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const { toast } = useDialogs();

  useEffect(() => {
    pickerImages().then(setItems, () => setItems([]));
  }, []);

  const upload = async (f: File) => {
    setUploading(0);
    try {
      const r = await uploadFile(f, setUploading);
      if (r.ok && r.media) onPick(r.media);
      else toast(r.message ?? "That didn't upload.", false);
    } catch {
      toast("That didn't upload. Try again.", false);
    } finally {
      setUploading(null);
    }
  };

  const shown = (items ?? []).filter((m) => !q || `${m.title} ${m.path}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <Modal title={title} onClose={onClose} wide>
      <div className="mb-4 flex gap-2">
        <div className="relative flex-1">
          <Icon name="search" className="absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-s-ink-3" />
          <input className={`${inputClass} pl-11`} placeholder="Search pictures" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <input ref={file} type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        <Button tone="primary" icon="upload" disabled={uploading !== null} onClick={() => file.current?.click()}>
          {uploading !== null ? `${Math.round(uploading)}%` : "Upload"}
        </Button>
      </div>
      {items === null ? (
        <p className="py-10 text-center font-bold text-s-ink-3">Loading pictures…</p>
      ) : (
        <div className="grid max-h-[60vh] grid-cols-3 gap-3 overflow-auto p-1 sm:grid-cols-5">
          {shown.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onPick(m)}
              title={m.title}
              className="s-press aspect-square overflow-hidden rounded-2xl bg-s-bg ring-s-rose transition hover:ring-4"
            >
              <Thumb m={m} className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}

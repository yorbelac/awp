"use client";

import { useState } from "react";
import { Icon } from "@/components/admin/icons";
import { Button, card, inputClass, Toggle, useRun } from "@/components/admin/kit";
import type { MiloSettings } from "@/lib/admin/data";
import { saveMiloSettings } from "../actions";

const SWATCHES = ["#34495e", "#e2557f", "#8b78ec", "#24a77b", "#3d8fd6", "#d48a1f", "#f472b6", "#3d2c3a"];

export function MiloSettingsForm({ settings, hasKey }: { settings: MiloSettings; hasKey: boolean }) {
  const [s, setS] = useState(settings);
  const { busy, run } = useRun();
  const set =
    <K extends keyof MiloSettings>(k: K) =>
    (v: MiloSettings[K]) =>
      setS({ ...s, [k]: v });

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <div className={`${card} space-y-6 p-5 sm:p-8`}>
        <div className="flex items-center gap-4 rounded-2xl bg-s-lilac-soft p-4">
          <Icon name="sparkle" className="h-5 w-5 shrink-0 text-s-lilac" />
          <div className="flex-1">
            <p className="font-extrabold">Milo answers visitors</p>
            <p className="text-sm font-semibold text-s-ink-3">
              {!hasKey
                ? "Milo can't answer yet: the OpenAI key isn't set up for the site."
                : s.enabled
                  ? "On: the chat button shows on every page. Save to apply."
                  : "Off: visitors don't see the chat button. Save to apply."}
            </p>
          </div>
          <Toggle checked={s.enabled} onChange={set("enabled")} label="Milo answers visitors" />
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          <Color label="Header colour" value={s.headerColor} onChange={set("headerColor")} />
          <Color label="Visitor bubble colour" value={s.accentColor} onChange={set("accentColor")} />
        </div>
        <Text label="Header text" value={s.headerText} onChange={set("headerText")} />
        <Text label="Button text" value={s.buttonText} onChange={set("buttonText")} />
        <Text label="First message" value={s.greeting} onChange={set("greeting")} long />
        <label className="block">
          <span className="mb-1 block font-extrabold">Instructions</span>
          <span className="mb-2 block text-sm font-semibold text-s-ink-3">
            How Milo should behave. Visitors never see this, but Milo follows it, so anything written here (like a password) can be told to
            visitors.
          </span>
          <textarea
            className={`${inputClass} min-h-72 font-medium leading-relaxed`}
            value={s.instructions}
            onChange={(e) => set("instructions")(e.target.value)}
          />
        </label>
        <Button
          tone="primary"
          size="lg"
          icon="check"
          className="max-sm:w-full"
          disabled={busy}
          onClick={() => run(() => saveMiloSettings(s))}
        >
          Save Milo&apos;s settings
        </Button>
      </div>

      <div className="xl:sticky xl:top-8 xl:self-start">
        <p className="mb-3 text-sm font-black uppercase tracking-wide text-s-ink-3">Preview</p>
        <Preview s={s} />
      </div>
    </div>
  );
}

/** Roughly how the chat window looks to a visitor. */
function Preview({ s }: { s: MiloSettings }) {
  return (
    <div className="rounded-[2rem] bg-[linear-gradient(135deg,#fdf2f6,#eef3fb)] p-5">
      <div className="overflow-hidden rounded-3xl bg-white shadow-xl">
        <div className="px-5 py-4 text-lg font-black text-white" style={{ background: s.headerColor }}>
          {s.headerText || "Chat"}
        </div>
        <div className="space-y-3 p-4">
          <div className="max-w-[85%] rounded-3xl rounded-bl-lg bg-s-bg px-4 py-3 font-semibold">{s.greeting || "Hello!"}</div>
          <div
            className="ml-auto max-w-[75%] rounded-3xl rounded-br-lg px-4 py-3 font-semibold text-white"
            style={{ background: s.accentColor }}
          >
            Hi Milo!
          </div>
        </div>
        <div className="border-t-2 border-s-line p-3">
          <div className="rounded-2xl bg-s-bg px-4 py-2.5 font-semibold text-s-ink-3">Type a message…</div>
        </div>
      </div>
      <div className="mt-4 flex justify-end">
        <span className="rounded-full px-5 py-3 font-black text-white shadow-lg" style={{ background: s.headerColor }}>
          {s.buttonText || "Chat"}
        </span>
      </div>
    </div>
  );
}

function Color({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <span className="mb-2 block font-extrabold">{label}</span>
      <div className="flex flex-wrap items-center gap-2">
        {SWATCHES.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={c}
            onClick={() => onChange(c)}
            className={`s-press h-10 w-10 rounded-xl ${value.toLowerCase() === c ? "ring-4 ring-s-rose ring-offset-2" : ""}`}
            style={{ background: c }}
          />
        ))}
        <label
          className="s-press relative grid h-10 w-10 cursor-pointer place-items-center overflow-hidden rounded-xl border-2 border-dashed border-s-line"
          title="Any colour"
        >
          <Icon name="plus" className="h-4 w-4 text-s-ink-3" />
          <input
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
      </div>
    </div>
  );
}

function Text({ label, value, onChange, long }: { label: string; value: string; onChange: (v: string) => void; long?: boolean }) {
  return (
    <label className="block">
      <span className="mb-1 block font-extrabold">{label}</span>
      {long ? (
        <textarea className={`${inputClass} min-h-24`} value={value} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input className={inputClass} value={value} onChange={(e) => onChange(e.target.value)} />
      )}
    </label>
  );
}

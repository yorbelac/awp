"use client";

/** Shared pieces of the control room: buttons, checkboxes, dialogs, toasts and the bulk-action bar. */
import Link from "next/link";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Icon, type IconName } from "./icons";

export type ActionResult = { ok: boolean; message?: string };

/* ----------------------------------------------------------------------------------------------
 * Buttons
 * -------------------------------------------------------------------------------------------- */

const tones = {
  primary: "bg-s-rose text-white shadow-[0_4px_0_0_var(--s-rose-deep)] hover:brightness-105",
  soft: "bg-s-card text-s-ink border-2 border-s-line shadow-[0_3px_0_0_var(--s-line)] hover:border-s-rose/40",
  ghost: "text-s-ink-2 hover:bg-s-rose-soft hover:text-s-ink",
  danger: "bg-s-card text-s-rose-deep border-2 border-s-rose/30 shadow-[0_3px_0_0_var(--s-rose-soft)] hover:bg-s-rose-soft",
} as const;

export function Button({
  tone = "soft",
  icon,
  size = "md",
  className = "",
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: keyof typeof tones; icon?: IconName; size?: "sm" | "md" | "lg" }) {
  const sizes = {
    sm: "h-9 px-3 text-sm gap-1.5 rounded-xl",
    md: "h-11 px-4 gap-2 rounded-2xl",
    lg: "h-14 px-6 text-lg gap-2.5 rounded-2xl",
  };
  return (
    <button
      type="button"
      {...rest}
      className={`s-press inline-flex shrink-0 items-center justify-center font-extrabold disabled:cursor-not-allowed disabled:opacity-50 ${sizes[size]} ${tones[tone]} ${className}`}
    >
      {icon && <Icon name={icon} className={size === "sm" ? "h-4 w-4" : "h-5 w-5"} />}
      {children}
    </button>
  );
}

export function LinkButton({
  href,
  tone = "soft",
  icon,
  children,
  external,
  className = "",
}: {
  href: string;
  tone?: keyof typeof tones;
  icon?: IconName;
  children: ReactNode;
  external?: boolean;
  className?: string;
}) {
  const cls = `s-press inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-2xl px-4 font-extrabold ${tones[tone]} ${className}`;
  const inner = (
    <>
      {icon && <Icon name={icon} />}
      {children}
    </>
  );
  return external ? (
    <a href={href} target="_blank" rel="noreferrer" className={cls}>
      {inner}
    </a>
  ) : (
    <Link href={href} className={cls}>
      {inner}
    </Link>
  );
}

export function IconButton({
  icon,
  label,
  active,
  className = "",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { icon: IconName; label: string; active?: boolean }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      {...rest}
      className={`s-press grid h-10 w-10 shrink-0 place-items-center rounded-xl transition disabled:opacity-40 ${
        active ? "bg-s-rose text-white" : "text-s-ink-2 hover:bg-s-rose-soft hover:text-s-ink"
      } ${className}`}
    >
      <Icon name={icon} />
    </button>
  );
}

/* ----------------------------------------------------------------------------------------------
 * Form bits
 * -------------------------------------------------------------------------------------------- */

export const inputClass =
  "w-full rounded-2xl border-2 border-s-line bg-s-card px-4 py-2.5 text-base font-semibold text-s-ink placeholder:font-medium placeholder:text-s-ink-3 outline-none transition focus:border-s-rose focus:shadow-[0_0_0_4px_var(--s-rose-soft)]";

export function Checkbox({
  checked,
  onChange,
  label,
  className = "",
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onChange(!checked);
      }}
      className={`s-press relative grid h-7 w-7 shrink-0 place-items-center rounded-lg border-2 transition before:absolute before:-inset-2.5 ${
        checked ? "border-s-rose bg-s-rose text-white" : "border-s-line bg-s-card text-transparent hover:border-s-rose/50"
      } ${className}`}
    >
      <Icon name="check" className="h-4 w-4" strokeWidth={3.2} />
    </button>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-8 w-14 shrink-0 rounded-full transition ${checked ? "bg-s-mint" : "bg-s-line"}`}
    >
      <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${checked ? "left-7" : "left-1"}`} />
    </button>
  );
}

/** A row of chunky choices, one picked. */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; icon?: IconName; tone?: string }[];
}) {
  return (
    <div className="flex gap-1.5 rounded-2xl bg-s-bg p-1.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`s-press flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-sm font-extrabold transition ${
            value === o.value ? `${o.tone ?? "bg-s-rose text-white"} shadow-sm` : "text-s-ink-2 hover:bg-s-card"
          }`}
        >
          {o.icon && <Icon name={o.icon} className="h-4 w-4" />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ----------------------------------------------------------------------------------------------
 * Status
 * -------------------------------------------------------------------------------------------- */

export type Status = "publish" | "draft" | "private";

export const STATUS: Record<Status, { label: string; icon: IconName; chip: string }> = {
  publish: { label: "Live", icon: "live", chip: "bg-s-mint-soft text-s-mint" },
  draft: { label: "Draft", icon: "draft", chip: "bg-s-honey-soft text-s-honey" },
  private: { label: "Hidden", icon: "hidden", chip: "bg-s-lilac-soft text-s-lilac" },
};

export function StatusIcon({ status, locked }: { status: Status; locked?: boolean }) {
  const s = STATUS[status];
  return (
    <span className="flex items-center gap-1.5">
      <span title={s.label} className={`grid h-8 w-8 place-items-center rounded-xl ${s.chip}`}>
        <Icon name={s.icon} className="h-4 w-4" />
      </span>
      <span
        title={locked ? "Password-protected" : "Open to everyone"}
        className={`grid h-8 w-8 place-items-center rounded-xl ${locked ? "bg-s-rose-soft text-s-rose-deep" : "text-s-ink-3/40"}`}
      >
        <Icon name={locked ? "lock" : "unlock"} className="h-4 w-4" />
      </span>
    </span>
  );
}

export function Chip({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-extrabold ${className}`}>{children}</span>
  );
}

/* ----------------------------------------------------------------------------------------------
 * Page furniture
 * -------------------------------------------------------------------------------------------- */

export function PageHeader({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{title}</h1>
        {sub && <p className="mt-1 text-base font-semibold text-s-ink-2">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

/** Filter chips across the top of a list ("All 47", "Drafts 1", …). */
export function Filters<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; count?: number }[];
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`s-press flex items-center gap-2 rounded-full px-4 py-2 text-sm font-extrabold transition ${
            value === o.value ? "bg-s-ink text-white" : "bg-s-card text-s-ink-2 hover:text-s-ink"
          }`}
        >
          {o.label}
          {o.count !== undefined && (
            <span className={`rounded-full px-2 text-xs ${value === o.value ? "bg-white/20" : "bg-s-bg"}`}>{o.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

/** Tabs across the top of a section, as links (?tab=…). */
export function Tabs({
  tabs,
  active,
}: {
  tabs: { href: string; label: string; icon?: IconName; count?: number; key: string }[];
  active: string;
}) {
  return (
    <nav className="mb-6 flex flex-wrap gap-2 rounded-3xl bg-s-card p-2 shadow-[0_2px_0_0_var(--s-line)]">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          scroll={false}
          className={`s-press flex items-center gap-2 rounded-2xl px-3 py-2.5 font-extrabold transition sm:px-4 ${
            active === t.key
              ? "bg-s-rose text-white shadow-[0_3px_0_0_var(--s-rose-deep)]"
              : "text-s-ink-2 hover:bg-s-rose-soft hover:text-s-ink"
          }`}
        >
          {t.icon && <Icon name={t.icon} className="h-5 w-5" />}
          {t.label}
          {t.count !== undefined && (
            <span className={`rounded-full px-2 text-xs ${active === t.key ? "bg-white/25" : "bg-s-bg"}`}>{t.count}</span>
          )}
        </Link>
      ))}
    </nav>
  );
}

export function Empty({ icon, title, children }: { icon: IconName; title: string; children?: ReactNode }) {
  return (
    <div className="grid place-items-center rounded-3xl border-2 border-dashed border-s-line px-6 py-16 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-3xl bg-s-rose-soft text-s-rose">
        <Icon name={icon} className="h-8 w-8" />
      </span>
      <p className="mt-4 text-xl font-black">{title}</p>
      {children && <div className="mt-1 max-w-md font-semibold text-s-ink-2">{children}</div>}
    </div>
  );
}

export const card = "rounded-3xl bg-s-card shadow-[0_3px_0_0_var(--s-line)]";

/* ----------------------------------------------------------------------------------------------
 * Selection and the bulk-action bar
 * -------------------------------------------------------------------------------------------- */

export function useSelection<T extends string | number>(visible: T[]) {
  const [raw, setPicked] = useState<Set<T>>(new Set());
  // Only what's shown counts as picked (after a filter change or a delete, the rest is forgotten).
  const shown = new Set(visible);
  const picked = new Set([...raw].filter((x) => shown.has(x)));
  return {
    picked,
    ids: [...picked],
    has: (id: T) => picked.has(id),
    toggle: (id: T, on?: boolean) =>
      setPicked(() => {
        const n = new Set(picked);
        if (on ?? !n.has(id)) n.add(id);
        else n.delete(id);
        return n;
      }),
    all: visible.length > 0 && visible.every((x) => picked.has(x)),
    setAll: (on: boolean) => setPicked(on ? new Set(visible) : new Set()),
    clear: () => setPicked(new Set()),
  };
}

export type BulkAction = { label: string; icon: IconName; run: () => void; danger?: boolean };

/** Floats at the bottom of the screen while anything is selected. */
export function BulkBar({ count, actions, onClear, busy }: { count: number; actions: BulkAction[]; onClear: () => void; busy?: boolean }) {
  if (count === 0) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-40 flex justify-center px-3 sm:px-4">
      <div className="s-pop pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-2 rounded-3xl bg-s-ink p-2 pl-4 text-white shadow-2xl sm:pl-5">
        <span className="mr-2 font-black">{count} selected</span>
        {actions.map((a) => (
          <button
            key={a.label}
            type="button"
            disabled={busy}
            onClick={a.run}
            className={`s-press flex min-h-10 items-center gap-1.5 rounded-2xl px-3.5 py-2 text-sm font-extrabold transition disabled:opacity-50 ${
              a.danger ? "bg-s-rose hover:brightness-110" : "bg-white/10 hover:bg-white/20"
            }`}
          >
            <Icon name={a.icon} className="h-4 w-4" />
            {a.label}
          </button>
        ))}
        <button
          type="button"
          onClick={onClear}
          aria-label="Clear selection"
          className="grid h-10 w-10 place-items-center rounded-2xl hover:bg-white/10"
        >
          <Icon name="x" className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------------------------
 * Dialogs and toasts (one provider for the whole control room)
 * -------------------------------------------------------------------------------------------- */

type ConfirmOptions = { title: string; body?: ReactNode; confirm?: string; danger?: boolean };
type PromptOptions = { title: string; body?: ReactNode; label: string; placeholder?: string; confirm?: string; initial?: string };
type Toast = { id: number; message: string; ok: boolean };

type Dialogs = {
  confirm: (o: ConfirmOptions) => Promise<boolean>;
  prompt: (o: PromptOptions) => Promise<string | null>;
  toast: (message: string, ok?: boolean) => void;
};

const DialogContext = createContext<Dialogs | null>(null);

export function useDialogs(): Dialogs {
  const d = useContext(DialogContext);
  if (!d) throw new Error("useDialogs needs <DialogProvider>");
  return d;
}

type Open =
  | { kind: "confirm"; o: ConfirmOptions; resolve: (v: boolean) => void }
  | { kind: "prompt"; o: PromptOptions; resolve: (v: string | null) => void };

export function DialogProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<Open | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const api = useMemo<Dialogs>(
    () => ({
      confirm: (o) => new Promise((resolve) => setOpen({ kind: "confirm", o, resolve })),
      prompt: (o) => new Promise((resolve) => setOpen({ kind: "prompt", o, resolve })),
      toast: (message, ok = true) => {
        const id = nextId.current++;
        setToasts((t) => [...t, { id, message, ok }]);
        setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3800);
      },
    }),
    [],
  );

  return (
    <DialogContext.Provider value={api}>
      {children}
      {open && <DialogView open={open} close={() => setOpen(null)} />}
      <div className="pointer-events-none fixed inset-x-4 top-4 z-[60] flex flex-col items-center gap-2 sm:inset-x-auto sm:right-5 sm:top-5 sm:items-end">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`s-pop flex items-center gap-2 rounded-2xl px-4 py-3 font-extrabold shadow-xl ${
              t.ok ? "bg-s-ink text-white" : "bg-s-rose text-white"
            }`}
          >
            <Icon name={t.ok ? "check" : "x"} className="h-4 w-4" strokeWidth={3} />
            {t.message}
          </div>
        ))}
      </div>
    </DialogContext.Provider>
  );
}

function DialogView({ open, close }: { open: Open; close: () => void }) {
  const [value, setValue] = useState(open.kind === "prompt" ? (open.o.initial ?? "") : "");
  const done = (ok: boolean) => {
    if (open.kind === "confirm") open.resolve(ok);
    else open.resolve(ok ? value : null);
    close();
  };
  const danger = open.kind === "confirm" && open.o.danger;
  return (
    <Modal onClose={() => done(false)} title={open.o.title}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (open.kind === "prompt" && !value.trim()) return;
          done(true);
        }}
      >
        {open.o.body && <div className="font-semibold text-s-ink-2">{open.o.body}</div>}
        {open.kind === "prompt" && (
          <label className="mt-4 block">
            <span className="mb-1.5 block text-sm font-extrabold text-s-ink-2">{open.o.label}</span>
            <input
              autoFocus
              className={inputClass}
              placeholder={open.o.placeholder}
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          </label>
        )}
        <div className="mt-6 flex justify-end gap-2">
          <Button tone="ghost" onClick={() => done(false)}>
            Cancel
          </Button>
          <Button type="submit" tone={danger ? "primary" : "primary"} autoFocus={open.kind === "confirm"}>
            {open.o.confirm ?? "OK"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  // Drawn at the top of the control room: inside an animated box, "fixed" would only cover that box.
  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center bg-s-ink/30 p-3 backdrop-blur-sm sm:p-4" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
        className={`s-pop max-h-[90dvh] w-full overflow-auto rounded-[2rem] bg-s-card p-5 shadow-2xl sm:p-7 ${wide ? "max-w-4xl" : "max-w-md"}`}
      >
        <div className="mb-3 flex items-start justify-between gap-4">
          <h2 className="min-w-0 break-words text-2xl font-black">{title}</h2>
          <IconButton icon="x" label="Close" onClick={onClose} />
        </div>
        {children}
      </div>
    </div>,
    document.querySelector(".studio") ?? document.body,
  );
}

/** Runs a Server Action and shows how it went. */
export function useRun() {
  const { toast } = useDialogs();
  const [busy, start] = useTransition();
  const run = useCallback(
    (action: () => Promise<ActionResult>, after?: (r: ActionResult) => void) =>
      start(async () => {
        try {
          const r = await action();
          if (r.message) toast(r.message, r.ok);
          after?.(r);
        } catch {
          toast("That didn't work. Try again in a moment.", false);
        }
      }),
    [toast],
  );
  return { busy, run };
}

/* ----------------------------------------------------------------------------------------------
 * Dates (always in the site's timezone, so the server and the browser agree)
 * -------------------------------------------------------------------------------------------- */

export const SITE_TZ = "America/Chicago";

export function fmtDate(iso: string | null, opts: Intl.DateTimeFormatOptions = { dateStyle: "medium" }) {
  if (!iso) return "";
  return new Intl.DateTimeFormat("en-US", { timeZone: SITE_TZ, ...opts }).format(new Date(iso));
}

/** "3 hours ago". Only rendered after the page loads, so it can't disagree with the server. */
export function Ago({ iso }: { iso: string | null }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setNow(Date.now()), 0);
    return () => clearTimeout(t);
  }, []);
  if (!iso) return null;
  if (now === null) return <span>{fmtDate(iso)}</span>;
  const s = Math.round((now - new Date(iso).getTime()) / 1000);
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  // [below this many seconds, use this unit, which is this many seconds]
  const steps: [number, Intl.RelativeTimeFormatUnit, number][] = [
    [3600, "minute", 60],
    [86400, "hour", 3600],
    [604800, "day", 86400],
    [2629800, "week", 604800],
    [31557600, "month", 2629800],
    [Infinity, "year", 31557600],
  ];
  if (s < 45) return <span>just now</span>;
  const [, unit, size] = steps.find(([limit]) => s < limit)!;
  return <span>{rtf.format(-Math.max(1, Math.round(s / size)), unit)}</span>;
}

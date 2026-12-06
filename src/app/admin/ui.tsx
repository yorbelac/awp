/** Building blocks in the class Launchpad's style (its slide deck), for the /admin page. */
import type { ReactNode } from "react";

export const glass = "border border-deck-border bg-deck-panel backdrop-blur-xl";
export const heading = "font-sans font-semibold tracking-[-0.04em] leading-[1.02] text-deck-fg";

export const primaryButton =
  "inline-flex items-center justify-center gap-3 rounded-2xl bg-deck-accent px-6 py-3 font-semibold text-white shadow-[0_10px_40px_-10px_var(--deck-accent)] transition hover:-translate-y-0.5 hover:brightness-110 disabled:translate-y-0 disabled:cursor-wait disabled:opacity-60";

export const textInput =
  "w-full rounded-2xl border border-deck-border bg-black/30 px-4 py-3 text-lg text-deck-fg placeholder:text-deck-fg-3 outline-none transition focus:border-deck-accent focus:shadow-[0_0_0_3px_var(--deck-glow-a)]";

export function Badge({ children }: { children: ReactNode }) {
  return (
    <span
      className={`${glass} inline-flex items-center gap-2.5 rounded-full px-3.5 py-1.5 text-xs font-medium uppercase tracking-[0.16em] text-deck-fg-2`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-deck-accent shadow-[0_0_12px_var(--deck-accent)]" />
      {children}
    </span>
  );
}

export const B = ({ children }: { children: ReactNode }) => <b className="font-semibold text-deck-fg">{children}</b>;
export const G = ({ children }: { children: ReactNode }) => <span className="deck-gradient-text">{children}</span>;

/** External link that also shows its address. */
/** A big link button. It shows where it goes, unless `hideUrl` (for long direct-download links). */
export function Go({ href, children, hideUrl }: { href: string; children: ReactNode; hideUrl?: boolean }) {
  const shown = href.replace(/^https?:\/\//, "").replace(/\/$/, "");
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={`inline-flex items-center gap-4 rounded-2xl bg-deck-accent py-2 pl-5 ${hideUrl ? "pr-5" : "pr-2"} font-semibold text-white shadow-[0_10px_40px_-10px_var(--deck-accent)] transition hover:-translate-y-0.5 hover:brightness-110`}
    >
      {children}
      {!hideUrl && <span className="rounded-xl bg-black/15 px-3 py-1 font-mono text-[0.78em] font-medium text-white/90">{shown}</span>}
    </a>
  );
}

export function Callout({ icon, children }: { icon: string; children: ReactNode }) {
  return (
    <div className={`${glass} flex items-start gap-4 rounded-2xl p-4 leading-relaxed text-deck-fg-2`}>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-deck-panel-2">{icon}</span>
      <div className="pt-1">{children}</div>
    </div>
  );
}

export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`${glass} rounded-3xl p-6 sm:p-8 ${className}`}>{children}</div>;
}

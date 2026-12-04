import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Archive } from "@/components/site/archive";
import { MONTHS } from "@/lib/content/format";

/** Validates /YYYY/, /YYYY/MM/ and /YYYY/MM/DD/ segments the way WordPress links them. */
export function parseDate(y: string, m?: string, d?: string) {
  if (!/^\d{4}$/.test(y)) return null;
  if (m !== undefined && !/^(0[1-9]|1[0-2])$/.test(m)) return null;
  if (d !== undefined && !/^(0[1-9]|[12]\d|3[01])$/.test(d)) return null;
  return { year: +y, month: m ? +m : undefined, day: d ? +d : undefined };
}

export function DateArchive({ y, m, d, page }: { y: string; m?: string; d?: string; page: number }) {
  const date = parseDate(y, m, d);
  if (!date) notFound();
  const base = `/${y}/${m ? `${m}/` : ""}${d ? `${d}/` : ""}`;
  return (
    <Archive
      query={date}
      page={page}
      base={base}
      kind="archive date"
      calendarMonth={date.month ? { year: date.year, month: date.month } : undefined}
    />
  );
}

export function dateTitle(y: string, m?: string, d?: string, page = 1): Metadata {
  const date = parseDate(y, m, d);
  if (!date) return {};
  const t = date.day
    ? `${MONTHS[date.month! - 1]} ${date.day}, ${date.year}`
    : date.month
      ? `${MONTHS[date.month - 1]} ${date.year}`
      : `${date.year}`;
  return { title: page > 1 ? `${t} – Page ${page}` : t };
}

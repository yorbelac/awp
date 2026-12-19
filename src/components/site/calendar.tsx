"use client";

import { useSyncExternalStore } from "react";
import { localYearMonth, MONTHS } from "@/lib/content/format";

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const pad2 = (n: number) => String(n).padStart(2, "0");
const never = () => () => {};

/**
 * WordPress's calendar widget. It shows the month being browsed on date archives, otherwise the
 * current month, and links each day that has posts.
 *
 * "Today" comes from the visitor's browser, so pages don't have to be remade as days pass. Until
 * the browser takes over, the calendar shows `madeIn`, the month the page was made.
 */
export function Calendar({
  shown,
  madeIn,
  postDays,
  startOfWeek,
  timezone,
}: {
  shown?: { year: number; month?: number };
  madeIn: { year: number; month: number };
  /** "2026-04" → days with posts */
  postDays: Record<string, number[]>;
  startOfWeek: number;
  timezone: string;
}) {
  // A string, so React can tell whether it changed. Empty on the server.
  const todayKey = useSyncExternalStore(
    never,
    () => {
      const t = localYearMonth(new Date().toISOString(), timezone);
      return `${t.year}-${t.month}-${t.day}`;
    },
    () => "",
  );
  const [ty, tm, td] = todayKey.split("-").map(Number);
  const today = todayKey ? { year: ty, month: tm, day: td } : null;
  const y = shown?.year ?? (today ?? madeIn).year;
  const m = shown?.month ?? (today ?? madeIn).month;

  const here = `${y}-${pad2(m)}`;
  const days = postDays[here] ?? [];
  const months = Object.keys(postDays).sort();
  const toMonth = (key?: string) => (key ? { year: +key.slice(0, 4), month: +key.slice(5) } : null);
  const previous = toMonth(months.findLast((k) => k < here));
  const next = toMonth(months.find((k) => k > here));

  const start = startOfWeek;
  const order = Array.from({ length: 7 }, (_, i) => (start + i) % 7);
  const firstWeekday = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const lead = (firstWeekday - start + 7) % 7;
  const daysIn = new Date(Date.UTC(y, m, 0)).getUTCDate();

  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: daysIn }, (_, i) => i + 1)];
  const rows: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  const monthName = MONTHS[m - 1];

  return (
    <div className="wp-block-calendar">
      <table id="wp-calendar" className="wp-calendar-table">
        <caption>
          {monthName} {y}
        </caption>
        <thead>
          <tr>
            {order.map((d) => (
              <th key={d} scope="col" aria-label={DAY_NAMES[d]}>
                {DAY_NAMES[d][0]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, ri) => {
            const leading = row.filter((c) => c === null).length;
            const trailing = 7 - row.length;
            return (
              <tr key={ri}>
                {leading > 0 && (
                  <td colSpan={leading} className="pad">
                    &nbsp;
                  </td>
                )}
                {row
                  .filter((c): c is number => c !== null)
                  .map((day) => {
                    const isToday = today !== null && y === today.year && m === today.month && day === today.day;
                    const hasPosts = days.includes(day);
                    return (
                      <td key={day} id={isToday ? "today" : undefined}>
                        {hasPosts ? (
                          <a href={`/${y}/${pad2(m)}/${pad2(day)}/`} aria-label={`Posts published on ${monthName} ${day}, ${y}`}>
                            {day}
                          </a>
                        ) : (
                          day
                        )}
                      </td>
                    );
                  })}
                {trailing > 0 && (
                  <td className="pad" colSpan={trailing}>
                    &nbsp;
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      <nav aria-label="Previous and next months" className="wp-calendar-nav">
        <span className="wp-calendar-nav-prev">
          {previous ? (
            <a href={`/${previous.year}/${pad2(previous.month)}/`}>&laquo; {MONTHS[previous.month - 1].slice(0, 3)}</a>
          ) : (
            <>&nbsp;</>
          )}
        </span>
        <span className="pad">&nbsp;</span>
        <span className="wp-calendar-nav-next">
          {next ? (
            <a href={`/${next.year}/${pad2(next.month)}/`}>{MONTHS[next.month - 1].slice(0, 3)} &raquo;</a>
          ) : (
            <>&nbsp;</>
          )}
        </span>
      </nav>
    </div>
  );
}

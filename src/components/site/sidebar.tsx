import Link from "next/link";
import { cacheLife } from "next/cache";
import { getCalendar, getSettings, getSidebar } from "@/lib/content";
import { localYearMonth, MONTHS } from "@/lib/content/format";

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const SIDEBAR_LINKS = [
  { href: "/category/elara-starlight/", label: "Elara Starlight" },
  { href: "/category/personal/", label: "Personal Writing" },
  { href: "/cosplay-portfolio/", label: "Cosplay Portfolio" },
];

const pad2 = (n: number) => String(n).padStart(2, "0");

/**
 * WordPress's calendar widget. It shows the month being browsed on date archives, otherwise the
 * current month, and links each day that has posts.
 */
async function Calendar({ year, month }: { year?: number; month?: number }) {
  "use cache";
  cacheLife("hours"); // "today" moves on; refresh a few times a day
  const settings = await getSettings();
  const now = localYearMonth(new Date().toISOString(), settings.timezone);
  const y = year ?? now.year;
  const m = month ?? now.month;
  const cal = await getCalendar(y, m);

  const start = settings.startOfWeek;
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
                    const isToday = y === now.year && m === now.month && day === now.day;
                    const titles = cal.days[day];
                    return (
                      <td key={day} id={isToday ? "today" : undefined}>
                        {titles ? (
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
          {cal.previous ? (
            <a href={`/${cal.previous.year}/${pad2(cal.previous.month)}/`}>&laquo; {MONTHS[cal.previous.month - 1].slice(0, 3)}</a>
          ) : (
            <>&nbsp;</>
          )}
        </span>
        <span className="pad">&nbsp;</span>
        <span className="wp-calendar-nav-next">
          {cal.next ? (
            <a href={`/${cal.next.year}/${pad2(cal.next.month)}/`}>{MONTHS[cal.next.month - 1].slice(0, 3)} &raquo;</a>
          ) : (
            <>&nbsp;</>
          )}
        </span>
      </nav>
    </div>
  );
}

const isCalendarWidget = (widget: { html: string }) => widget.html.includes("wp-block-calendar");

/** Reading links, the owner's widgets, then the calendar. */
export async function Sidebar({ calendarMonth }: { calendarMonth?: { year: number; month?: number } }) {
  const widgets = (await getSidebar()).toSorted((a, b) => Number(isCalendarWidget(a)) - Number(isCalendarWidget(b)));
  return (
    <aside id="right-sidebar" className="sidebar-container widget-area sidebar-primary" role="complementary" aria-label="Primary Sidebar">
      <div id="right-sidebar-inner" className="clr">
        <nav className="sidebar-explore" aria-labelledby="sidebar-explore-title">
          <h2 id="sidebar-explore-title">Explore</h2>
          <ul>
            {SIDEBAR_LINKS.map(({ href, label }) => (
              <li key={href}><Link href={href}>{label}</Link></li>
            ))}
          </ul>
        </nav>
        {widgets.map((w) => {
          const isCalendar = isCalendarWidget(w);
          const isGallery = w.html.includes("wp-block-gallery");
          const cls = `sidebar-box widget_block${isGallery ? " widget_media_gallery" : ""}${isCalendar ? " widget_calendar" : ""} clr`;
          if (isCalendar) {
            return (
              <div key={w.id} id={w.id} className={cls}>
                <Calendar year={calendarMonth?.year} month={calendarMonth?.month} />
              </div>
            );
          }
          return <div key={w.id} id={w.id} className={cls} dangerouslySetInnerHTML={{ __html: w.html }} />;
        })}
      </div>
    </aside>
  );
}

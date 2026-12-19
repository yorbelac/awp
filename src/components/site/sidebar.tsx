import Link from "next/link";
import { cacheLife, cacheTag } from "next/cache";
import { getPostDays, getSettings, getSidebar } from "@/lib/content";
import { localYearMonth } from "@/lib/content/format";
import { Calendar } from "./calendar";

const SIDEBAR_LINKS = [
  { href: "/category/elara-starlight/", label: "Elara Starlight" },
  { href: "/category/personal/", label: "Personal Writing" },
  { href: "/cosplay-portfolio/", label: "Cosplay Portfolio" },
];

/** The month when the page was made: what the calendar shows until the browser says what today is. */
async function monthNow(timezone: string) {
  "use cache";
  cacheLife("max"); // anything shorter would expire every page that has the sidebar
  cacheTag("content");
  const { year, month } = localYearMonth(new Date().toISOString(), timezone);
  return { year, month };
}

async function SidebarCalendar({ shown }: { shown?: { year: number; month?: number } }) {
  const [settings, postDays] = await Promise.all([getSettings(), getPostDays()]);
  const madeIn = await monthNow(settings.timezone);
  return <Calendar shown={shown} madeIn={madeIn} postDays={postDays} startOfWeek={settings.startOfWeek} timezone={settings.timezone} />;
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
                <SidebarCalendar shown={calendarMonth} />
              </div>
            );
          }
          return <div key={w.id} id={w.id} className={cls} dangerouslySetInnerHTML={{ __html: w.html }} />;
        })}
      </div>
    </aside>
  );
}

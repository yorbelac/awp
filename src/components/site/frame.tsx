import Link from "next/link";
import type { ReactNode } from "react";
import { getMenu, getSettings } from "@/lib/content";
import { getMiloPublic } from "@/lib/milo";
import { HeaderNav, ScrollTop } from "./header-nav";
import { MiloChat } from "./milo-chat";
import { Sidebar } from "./sidebar";

/**
 * The theme's page frame: top bar, header, content area with the right sidebar, footer.
 *
 * `kind` carries the classes WordPress put on <body> for this type of page (single-post, page,
 * search-results, error404…). They go on #outer-wrap so the theme's CSS still matches.
 */
export async function SiteFrame({
  kind,
  sidebar = true,
  calendarMonth,
  children,
}: {
  kind: string;
  sidebar?: boolean;
  calendarMonth?: { year: number; month: number };
  children: ReactNode;
}) {
  const [settings, menu, milo] = await Promise.all([getSettings(), getMenu(), getMiloPublic()]);
  const layout = sidebar ? "has-sidebar content-right-sidebar" : "content-full-width content-max-width";

  return (
    // Classes WordPress always put on <body> for this site, then the page-specific ones.
    <div
      id="outer-wrap"
      className={`site clr wp-embed-responsive oceanwp-theme dropdown-mobile no-header-border default-breakpoint has-topbar page-header-disabled ${kind} ${layout}`}
    >
      <a className="skip-link screen-reader-text" href="#main">
        Skip to content
      </a>
      <div id="wrap" className="clr">
        {settings.topBar && (
          <div id="top-bar-wrap" className="clr">
            <div id="top-bar" className="clr container">
              <div id="top-bar-inner" className="clr">
                <div id="top-bar-content" className="clr has-content top-bar-left">
                  <span className="topbar-content" dangerouslySetInnerHTML={{ __html: settings.topBar }} />
                </div>
                <div id="top-bar-social" className="clr top-bar-right">
                  <ul className="clr" aria-label="Social links" />
                </div>
              </div>
            </div>
          </div>
        )}

        <header id="site-header" className="minimal-header clr" data-height="74" role="banner">
          <HeaderNav
            items={menu}
            logo={
              <div id="site-logo" className="clr">
                <div id="site-logo-inner" className="clr">
                  <Link href="/" rel="home" className="site-title site-logo-text">
                    {settings.title}
                  </Link>
                </div>
              </div>
            }
          />
        </header>

        <main id="main" className="site-main clr" role="main">
          <div id="content-wrap" className="container clr">
            <div id="primary" className="content-area clr">
              <div id="content" className="site-content clr">
                {children}
              </div>
            </div>
            {sidebar && <Sidebar calendarMonth={calendarMonth} />}
          </div>
        </main>

        <footer id="footer" className="site-footer" role="contentinfo">
          <div id="footer-inner" className="clr">
            {/* Empty in WordPress too, but it gives the footer its height. */}
            <div id="footer-widgets" className="oceanwp-row clr tablet-2-col mobile-1-col">
              <div className="footer-widgets-inner container">
                <div className="footer-box span_1_of_4 col col-1" />
                <div className="footer-box span_1_of_4 col col-2" />
                <div className="footer-box span_1_of_4 col col-3 " />
                <div className="footer-box span_1_of_4 col col-4" />
              </div>
            </div>
            <div id="footer-bottom" className="clr no-footer-nav">
              <div id="footer-bottom-inner" className="container clr">
                <div id="copyright" className="clr" dangerouslySetInnerHTML={{ __html: settings.footer }} />
              </div>
            </div>
          </div>
        </footer>
      </div>
      <ScrollTop />
      {milo && <MiloChat settings={milo} />}
    </div>
  );
}

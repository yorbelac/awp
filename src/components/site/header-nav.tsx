"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Fa, Line } from "./icons";

type Item = { label: string; url: string };

/**
 * The inside of the theme's header: logo (passed in), desktop menu with the search dropdown, and the
 * mobile "Menu" button. The mobile dropdown sits after #site-header-inner so it spans the header.
 */
export function HeaderNav({ items, logo }: { items: Item[]; logo: ReactNode }) {
  const pathname = usePathname();
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const searchInput = useRef<HTMLInputElement>(null);
  const searchWrap = useRef<HTMLDivElement>(null);

  // Close menus after navigating (during render, so the header isn't drawn twice).
  const [shownPath, setShownPath] = useState(pathname);
  if (shownPath !== pathname) {
    setShownPath(pathname);
    setSearchOpen(false);
    setMobileOpen(false);
  }

  useEffect(() => {
    if (!searchOpen) return;
    searchInput.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSearchOpen(false);
    const onClick = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!searchWrap.current?.contains(t) && !(t as Element).closest?.(".site-search-toggle")) setSearchOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
    };
  }, [searchOpen]);

  const isCurrent = (url: string) => url === pathname || (url !== "/" && pathname.startsWith(url));
  const searchToggle = (
    <li className="search-toggle-li">
      <a
        href="#"
        className="site-search-toggle search-dropdown-toggle"
        aria-expanded={searchOpen}
        aria-controls="searchform-dropdown"
        onClick={(e) => {
          e.preventDefault();
          setSearchOpen((v) => !v);
        }}
      >
        <span className="screen-reader-text">Toggle website search</span>
        <Line name="magnifier" />
      </a>
    </li>
  );

  return (
    <>
      <div id="site-header-inner" className="clr container">
        {logo}
        <div id="site-navigation-wrap" className="clr">
          <nav id="site-navigation" className="navigation main-navigation clr" aria-label="Main website navigation">
            <ul id="menu-nav" className="main-menu dropdown-menu sf-menu">
              {items.map((m) => (
                <li key={m.url} className={`menu-item${isCurrent(m.url) ? " current-menu-item" : ""}`}>
                  <Link href={m.url} className="menu-link" aria-current={isCurrent(m.url) ? "page" : undefined}>
                    <span className="text-wrap">{m.label}</span>
                  </Link>
                </li>
              ))}
              {searchToggle}
            </ul>
            <div id="searchform-dropdown" ref={searchWrap} className={`header-searchform-wrap clr${searchOpen ? " show" : ""}`}>
              <form aria-label="Search this website" role="search" method="get" className="searchform" action="/">
                <input
                  ref={searchInput}
                  type="search"
                  id="ocean-search-form-1"
                  className="field"
                  autoComplete="off"
                  placeholder="Search"
                  name="s"
                  aria-label="Insert search query"
                />
              </form>
            </div>
          </nav>
        </div>

        <div className="oceanwp-mobile-menu-icon clr mobile-right">
          <a
            href="#mobile-menu-toggle"
            className={`mobile-menu${mobileOpen ? " opened" : ""}`}
            aria-controls="mobile-dropdown"
            aria-expanded={mobileOpen}
            aria-label="Mobile Menu"
            onClick={(e) => {
              e.preventDefault();
              setMobileOpen((v) => !v);
            }}
          >
            <Fa name="bars" />
            <span className="oceanwp-text">Menu</span>
            <span className="oceanwp-close-text">Close</span>
          </a>
        </div>
      </div>

      <div id="mobile-dropdown" className="clr" style={{ display: mobileOpen ? "block" : undefined }}>
        <nav className="clr" aria-label="Mobile navigation">
          <ul id="menu-nav-1" className="menu">
            {items.map((m) => (
              <li key={m.url} className={`menu-item${isCurrent(m.url) ? " current-menu-item" : ""}`}>
                <Link href={m.url} aria-current={isCurrent(m.url) ? "page" : undefined}>
                  {m.label}
                </Link>
              </li>
            ))}
          </ul>
          <div id="mobile-menu-search" className="clr">
            <form aria-label="Search this website" method="get" action="/" className="mobile-searchform" role="search">
              <span className="screen-reader-text">Search this website</span>
              <input
                type="search"
                id="ocean-mobile-search-2"
                className="field"
                name="s"
                autoComplete="off"
                placeholder="Search"
                aria-label="Insert search query"
              />
              <button aria-label="Submit search" type="submit" className="searchform-submit">
                <Line name="magnifier" />
              </button>
            </form>
          </div>
        </nav>
      </div>
    </>
  );
}

/** The theme's "back to top" button: appears after scrolling down a little. */
export function ScrollTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 100);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <a
      aria-label="Scroll to the top of the page"
      href="#"
      id="scroll-top"
      className="scroll-top-right"
      style={{ display: show ? "block" : "none", opacity: show ? 1 : 0, transition: "opacity .3s" }}
      onClick={(e) => {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }}
    >
      <Fa name="angle-up" />
    </a>
  );
}

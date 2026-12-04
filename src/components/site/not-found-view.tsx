import Link from "next/link";
import { SiteFrame } from "./frame";

/** The theme's 404 page (full width, no sidebar). */
export function NotFoundView() {
  return (
    <SiteFrame kind="error404" sidebar={false}>
      <article className="entry clr">
        <div className="error404-content clr">
          <h2 className="error-title">This page could not be found!</h2>
          <p className="error-text">
            We are sorry. But the page you are looking for is not available.
            <br />
            Perhaps you can try a new search.
          </p>
          <form aria-label="Search this website" role="search" method="get" className="searchform" action="/">
            <input
              type="search"
              id="ocean-search-form-3"
              className="field"
              autoComplete="off"
              placeholder="Search"
              name="s"
              aria-label="Insert search query"
            />
          </form>
          <Link className="error-btn button" href="/">
            Back To Homepage
          </Link>
        </div>
      </article>
    </SiteFrame>
  );
}

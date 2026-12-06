"use client";

/**
 * Jetpack's subscribe box, as it was on the WordPress site: the one under every post, and the
 * pop-up that opens partway through a post. Same markup and classes, so the original CSS
 * (src/styles/wp/jetpack-subscriptions.css, jetpack-subscribe-modal.css) styles it.
 * Addresses go into the subscribers list in the control room.
 */
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { subscribe, type SubscribeState } from "@/app/(site)/actions";

type Variant = "post-end" | "modal";

function SubscribeForm({ variant, formId }: { variant: Variant; formId: string }) {
  const [state, action, pending] = useActionState<SubscribeState, FormData>(subscribe, { done: false });
  const fieldId = `${formId.replace("subscribe-blog", "subscribe-field")}`;
  // The box under posts has square corners; the pop-up's are round.
  const radius = variant === "modal" ? "50px" : "0px";
  const square = variant === "modal" ? "" : "no-border-radius";

  return (
    <div
      className={`wp-block-jetpack-subscriptions__supports-newline ${variant === "modal" ? "is-style-compact " : ""}wp-block-jetpack-subscriptions`}
    >
      <div className="wp-block-jetpack-subscriptions__container is-not-subscriber">
        {state.done ? (
          <p className="has-text-align-center" role="status" style={{ margin: 0 }}>
            {state.done === "pending"
              ? "Almost done! Check your inbox and click the link to confirm."
              : "Thanks for subscribing! New posts will come to your inbox."}
          </p>
        ) : (
          <form action={action} acceptCharset="utf-8" id={formId}>
            <div className="wp-block-jetpack-subscriptions__form-elements">
              <p id="subscribe-email">
                <label id={`${fieldId}-label`} htmlFor={fieldId} className="screen-reader-text">
                  Type your email…
                </label>
                <input
                  required
                  type="email"
                  name="email"
                  autoComplete="email"
                  className={square}
                  style={{ fontSize: 16, padding: "15px 23px", borderRadius: radius, borderWidth: 1 }}
                  placeholder="Type your email…"
                  id={fieldId}
                  title="Please fill in this field."
                />
              </p>
              {/* Robots fill in every field; people never see this one. */}
              <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ display: "none" }} />
              <p id="subscribe-submit">
                <button
                  type="submit"
                  className={`wp-block-button__link ${square}`}
                  style={{ fontSize: 16, padding: "15px 23px", margin: 0, marginLeft: 10, borderRadius: radius, borderWidth: 1 }}
                  disabled={pending}
                >
                  {pending ? "Subscribing…" : "Subscribe"}
                </button>
              </p>
            </div>
            {state.error && (
              <p role="alert" style={{ margin: "8px 0 0", fontSize: 14, textAlign: "center" }}>
                {state.error}
              </p>
            )}
          </form>
        )}
      </div>
    </div>
  );
}

/** "Discover more from …", at the end of every post (Jetpack's "subscribe at the end of posts"). */
export function SubscribeBox({ siteTitle }: { siteTitle: string }) {
  return (
    <div
      className="wp-block-group has-border-color"
      style={{ borderStyle: "none", borderWidth: 0, marginTop: 32, marginBottom: 32, padding: 0 }}
    >
      <div className="wp-block-group__inner-container is-layout-flow wp-block-group-is-layout-flow">
        <hr className="wp-block-separator has-alpha-channel-opacity is-style-wide" style={{ marginBottom: 24 }} />
        <h3 className="wp-block-heading has-text-align-center" style={{ marginTop: 4, marginBottom: 10 }}>
          Discover more from {siteTitle}
        </h3>
        <p className="has-text-align-center wp-block-paragraph" style={{ marginTop: 10, marginBottom: 10, fontSize: 15 }}>
          Subscribe to get the latest posts sent to your email.
        </p>
        <div className="wp-block-group">
          <div className="wp-block-group__inner-container is-layout-constrained wp-container-core-group-is-layout-558d648c wp-block-group-is-layout-constrained">
            <SubscribeForm variant="post-end" formId="subscribe-blog" />
          </div>
        </div>
      </div>
    </div>
  );
}

// Jetpack's settings on the old site: open after a minute, or once the reader is halfway down the
// post, then not again for a day after it's closed.
const DISMISSED = "jetpack_post_subscribe_modal_dismissed";
const LOAD_MS = 60_000;
const SCROLL_PERCENT = 50;
const INTERVAL_MS = 86_400_000;

/** The pop-up Jetpack showed partway through a post ("Subscribe now to keep reading…"). */
export function SubscribeModal({ siteTitle }: { siteTitle: string }) {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDivElement>(null);
  const headingId = useId();

  useEffect(() => {
    const last = Number(localStorage.getItem(DISMISSED) ?? 0);
    if (last && Date.now() - last < INTERVAL_MS) return;
    // Readers who arrive from a subscription email already subscribe.
    const url = new URL(location.href);
    if (url.searchParams.has("jetpack_skip_subscription_popup")) {
      url.searchParams.delete("jetpack_skip_subscription_popup");
      history.replaceState(history.state, "", url);
      localStorage.setItem(DISMISSED, String(Date.now()));
      return;
    }

    const target = (document.querySelector(".entry-content") ?? document.documentElement).getBoundingClientRect();
    const threshold = target.top + window.scrollY + (target.height * SCROLL_PERCENT) / 100;
    const tryOpen = () => {
      // Not while they're typing in something.
      if (document.activeElement && document.activeElement !== document.body) return;
      setOpen(true);
      stop();
    };
    const onScroll = () => requestAnimationFrame(() => window.scrollY + window.innerHeight / 2 > threshold && tryOpen());
    const timer = setTimeout(tryOpen, LOAD_MS);
    window.addEventListener("scroll", onScroll, { passive: true });
    function stop() {
      clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    }
    return stop;
  }, []);

  useEffect(() => {
    if (!open) return;
    document.body.classList.add("jetpack-subscribe-modal-open");
    dialog.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.classList.remove("jetpack-subscribe-modal-open");
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function close() {
    setOpen(false);
    localStorage.setItem(DISMISSED, String(Date.now()));
  }

  return (
    <div className={`jetpack-subscribe-modal${open ? " open" : ""}`} onClick={(e) => e.target === e.currentTarget && close()}>
      <div
        ref={dialog}
        className="jetpack-subscribe-modal__modal-content"
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        tabIndex={-1}
      >
        <div
          className="wp-block-group has-border-color"
          style={{ borderColor: "#dddddd", borderWidth: 1, marginTop: 0, marginBottom: 0, padding: 32 }}
        >
          <div className="wp-block-group__inner-container is-layout-constrained wp-block-group-is-layout-constrained">
            <h2
              id={headingId}
              className="wp-block-heading has-text-align-center"
              style={{ marginTop: 4, marginBottom: 10, fontSize: 26, fontStyle: "normal", fontWeight: 600 }}
            >
              Discover more from {siteTitle}
            </h2>
            <p className="has-text-align-center wp-block-paragraph" style={{ marginTop: 4, marginBottom: "1em", fontSize: 15 }}>
              Subscribe now to keep reading and get access to the full archive.
            </p>
            {open && <SubscribeForm variant="modal" formId="subscribe-blog-2" />}
            <p
              className="has-text-align-center jetpack-subscribe-modal__close wp-block-paragraph"
              style={{ marginTop: 20, marginBottom: 0, fontSize: 14 }}
            >
              <a
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  close();
                }}
              >
                Continue reading
              </a>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

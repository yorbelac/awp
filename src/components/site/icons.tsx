/**
 * The theme's Font Awesome icons as inline SVG (Font Awesome Free 6, CC BY 4.0), so the site
 * doesn't ship the whole icon font for five glyphs. Line icons (user, clock, folder…) still use
 * the theme's Simple Line Icons font via <i className="icon-…">.
 */
const paths = {
  "angle-right": {
    w: 320,
    d: "M278.6 233.4c12.5 12.5 12.5 32.8 0 45.3l-160 160c-12.5 12.5-32.8 12.5-45.3 0s-12.5-32.8 0-45.3L210.7 256 73.4 118.6c-12.5-12.5-12.5-32.8 0-45.3s32.8-12.5 45.3 0l160 160z",
  },
  "angle-left": {
    w: 320,
    d: "M41.4 233.4c-12.5 12.5-12.5 32.8 0 45.3l160 160c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3L109.3 256 246.6 118.6c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-160 160z",
  },
  "angle-up": {
    w: 448,
    d: "M201.4 137.4c12.5-12.5 32.8-12.5 45.3 0l160 160c12.5 12.5 12.5 32.8 0 45.3s-32.8 12.5-45.3 0L224 205.3 86.6 342.6c-12.5 12.5-32.8 12.5-45.3 0s-12.5-32.8 0-45.3l160-160z",
  },
  bars: {
    w: 448,
    d: "M0 96C0 78.3 14.3 64 32 64H416c17.7 0 32 14.3 32 32s-14.3 32-32 32H32C14.3 128 0 113.7 0 96zM0 256c0-17.7 14.3-32 32-32H416c17.7 0 32 14.3 32 32s-14.3 32-32 32H32c-17.7 0-32-14.3-32-32zM448 416c0 17.7-14.3 32-32 32H32c-17.7 0-32-14.3-32-32s14.3-32 32-32H416c17.7 0 32 14.3 32 32z",
  },
  "long-arrow-left": {
    w: 512,
    d: "M9.4 233.4c-12.5 12.5-12.5 32.8 0 45.3l128 128c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3L109.3 288 480 288c17.7 0 32-14.3 32-32s-14.3-32-32-32l-370.7 0 73.4-73.4c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-128 128z",
  },
  "long-arrow-right": {
    w: 512,
    d: "M502.6 278.6c12.5-12.5 12.5-32.8 0-45.3l-128-128c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3L402.7 224 32 224c-17.7 0-32 14.3-32 32s14.3 32 32 32l370.7 0-73.4 73.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l128-128z",
  },
} as const;

export type FaName = keyof typeof paths;

/** Wrapped in <i class="fa …"> like the theme's markup, so its icon spacing rules still apply. */
export function Fa({ name }: { name: FaName }) {
  const p = paths[name];
  const cls = name === "long-arrow-left" || name === "long-arrow-right" ? `fas fa-${name}-alt` : `fa fa-${name}`;
  return (
    <i className={` ${cls}`} aria-hidden="true" role="img">
      <svg className="fa-svg" viewBox={`0 0 ${p.w} 512`} width="1em" height="1em" fill="currentColor" aria-hidden="true" focusable="false">
        <path d={p.d} />
      </svg>
    </i>
  );
}

/** Simple Line Icons glyph, as the theme renders them. */
export function Line({ name }: { name: "user" | "clock" | "folder" | "bubble" | "magnifier" | "tag" }) {
  return <i className={` icon-${name}`} aria-hidden="true" role="img" />;
}

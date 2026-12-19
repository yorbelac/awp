import type { NextConfig } from "next";

/**
 * Where /wp-content/uploads/* is served from. Content keeps WordPress's media paths, so old
 * image links keep working; this points them at the Vercel Blob store (set MEDIA_ORIGIN).
 * Without it, images come from the original WordPress site.
 */
const MEDIA_ORIGIN = process.env.MEDIA_ORIGIN ?? "https://amandawarriorprincess.com";

/**
 * Search engines are told not to index the site unless ALLOW_INDEXING is "true". This keeps the
 * copy that's being built from competing with the live site in search results. Set it to "true"
 * in Production only once this site has taken over amandawarriorprincess.com.
 */
const ALLOW_INDEXING = process.env.ALLOW_INDEXING === "true";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // WordPress URLs end in a slash: /post-slug/, /category/personal/
  trailingSlash: true,
  // The Launchpad serves this file to the owner's AI assistant (src/app/admin/playbook).
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return ALLOW_INDEXING ? [] : [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
  },
  async rewrites() {
    return {
      // WordPress search addresses (/?s=words). Kept apart so the front page can be served ready-made.
      beforeFiles: [
        { source: "/", has: [{ type: "query", key: "s" }], destination: "/search/" },
        { source: "/page/:n(\\d+)/", has: [{ type: "query", key: "s" }], destination: "/search/page/:n/" },
      ],
      afterFiles: [{ source: "/wp-content/uploads/:path*", destination: `${MEDIA_ORIGIN}/wp-content/uploads/:path*` }],
      fallback: [],
    };
  },
};

export default nextConfig;

import type { NextConfig } from "next";

/**
 * Where /wp-content/uploads/* is served from. Content keeps WordPress's media paths, so old
 * image links keep working; this points them at the current media storage.
 * While we're still comparing designs it's the original WordPress site.
 */
const MEDIA_ORIGIN = process.env.MEDIA_ORIGIN ?? "https://amandawarriorprincess.com";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // WordPress URLs end in a slash: /post-slug/, /category/personal/
  trailingSlash: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return {
      beforeFiles: [],
      afterFiles: [{ source: "/wp-content/uploads/:path*", destination: `${MEDIA_ORIGIN}/wp-content/uploads/:path*` }],
      fallback: [],
    };
  },
};

export default nextConfig;

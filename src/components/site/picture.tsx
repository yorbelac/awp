import type { ReactNode } from "react";
import type { Media } from "@/lib/content";

/**
 * Wraps a featured image in <picture> when its file has .avif/.webp copies (see
 * src/lib/content/picture.ts), so browsers download the smallest format they support.
 */
export function Picture({ media, path, children }: { media: Media | null; path: string; children: ReactNode }) {
  if (!media?.variants?.includes(path)) return children;
  const url = `/wp-content/uploads/${path}`;
  return (
    <picture>
      <source type="image/avif" srcSet={`${url}.avif`} />
      <source type="image/webp" srcSet={`${url}.webp`} />
      {children}
    </picture>
  );
}

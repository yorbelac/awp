/**
 * What happens to a picture uploaded in /admin. It gets:
 *  - smaller copies like WordPress made (thumbnail 150×150, medium 300 wide, large 1024 wide),
 *  - for each of those and the original, an .avif and a .webp copy next to it,
 *  - and, if it isn't a JPEG or PNG (an iPhone HEIC, a WebP…), a JPEG/PNG version that every
 *    browser can show, which becomes the main file.
 * The site then offers each browser the smallest format it supports (src/lib/content/picture.ts).
 * Same settings as scripts/convert-images.mjs, which did this for the pictures from WordPress.
 */
import "server-only";
import { put } from "@vercel/blob";
import sharp, { type Sharp } from "sharp";

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/heic", "image/heif", "image/tiff", "image/gif"];

const SIZES = [
  { name: "thumbnail", width: 150, height: 150, crop: true },
  { name: "medium", width: 300, height: 300, crop: false },
  { name: "large", width: 1024, height: 1024, crop: false },
] as const;

async function store(path: string, body: Buffer, contentType: string) {
  await put(`wp-content/uploads/${path}`, body, {
    access: "public",
    contentType,
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 31536000,
  });
}

/** Saves path.avif and path.webp, made from an image (already the right size). */
async function storeVariants(path: string, img: Sharp) {
  const [avif, webp] = await Promise.all([
    img.clone().avif({ quality: 50, effort: 4 }).toBuffer(),
    img.clone().webp({ quality: 78 }).toBuffer(),
  ]);
  await Promise.all([store(`${path}.avif`, avif, "image/avif"), store(`${path}.webp`, webp, "image/webp")]);
}

export type ProcessedImage = {
  path: string;
  mime: string;
  width: number | null;
  height: number | null;
  sizes: Record<string, { path: string; width: number; height: number }>;
  variants: string[];
};

/** `path` is relative to /wp-content/uploads/, where the uploaded file already is. */
export async function processImage(path: string, input: Buffer, mime: string): Promise<ProcessedImage> {
  const meta = await sharp(input).metadata();
  const turned = (meta.orientation ?? 1) >= 5; // EXIF says the photo is on its side
  const width = (turned ? meta.height : meta.width) ?? null;
  const height = (turned ? meta.width : meta.height) ?? null;

  // Animated GIFs stay as they are.
  if (mime === "image/gif") return { path, mime, width, height, sizes: {}, variants: [] };

  // rotate() applies the EXIF orientation, as browsers do when they show the original.
  const base = sharp(input, { failOn: "none" }).rotate();
  let mainPath = path;
  let mainMime = mime;
  const asFallback = (img: Sharp) => (mainMime === "image/png" ? img.png() : img.jpeg({ quality: 85, mozjpeg: true }));

  if (mime !== "image/jpeg" && mime !== "image/png") {
    // A format some browsers can't show: make a JPEG (or PNG, if it has see-through parts).
    mainMime = meta.hasAlpha ? "image/png" : "image/jpeg";
    mainPath = path.replace(/\.[^./]+$/, "") + (meta.hasAlpha ? ".png" : ".jpg");
    await store(mainPath, await asFallback(base.clone()).toBuffer(), mainMime);
  }

  const ext = mainPath.match(/\.[^./]+$/)?.[0] ?? "";
  const stem = mainPath.slice(0, mainPath.length - ext.length);
  const sizes: ProcessedImage["sizes"] = {};
  const jobs: Promise<unknown>[] = [storeVariants(mainPath, base.clone())];

  for (const s of SIZES) {
    if (!width || !height || (width <= s.width && height <= s.height)) continue;
    const resized = base.clone().resize(s.width, s.height, { fit: s.crop ? "cover" : "inside", withoutEnlargement: true });
    jobs.push(
      (async () => {
        const { data, info } = await asFallback(resized.clone()).toBuffer({ resolveWithObject: true });
        const p = `${stem}-${info.width}x${info.height}${ext}`;
        await store(p, data, mainMime);
        await storeVariants(p, sharp(data));
        sizes[s.name] = { path: p, width: info.width, height: info.height };
      })(),
    );
  }
  await Promise.all(jobs);

  return {
    path: mainPath,
    mime: mainMime,
    width,
    height,
    sizes,
    variants: [mainPath, ...Object.values(sizes).map((s) => s.path)],
  };
}

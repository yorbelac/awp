"use client";

import { upload } from "@vercel/blob/client";
import { registerUpload } from "@/app/admin/(studio)/actions";

/**
 * Uploads one file from the browser straight to the media store, into
 * wp-content/uploads/<year>/<month>/ like WordPress did, then adds it to the library.
 */
export async function uploadFile(file: File, onProgress?: (percent: number) => void) {
  const now = new Date();
  const folder = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const name =
    file.name
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9.]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-(?=\.)/g, "") || "file";
  const blob = await upload(`wp-content/uploads/${folder}/${name}`, file, {
    access: "public",
    handleUploadUrl: "/admin/api/media-upload/",
    multipart: file.size > 20 * 1024 * 1024,
    onUploadProgress: (e) => onProgress?.(e.percentage),
  });
  return registerUpload({ pathname: blob.pathname, contentType: blob.contentType || file.type, name: file.name });
}

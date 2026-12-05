// Browser-only image pipeline: validate, compress to WebP in a Web Worker,
// read dimensions, upload to Supabase Storage. Never runs on the server.
import imageCompression from "browser-image-compression";
import { createClient } from "@/lib/supabase/client";

export type ImageUse = "module" | "cover" | "avatar";

const PRESETS: Record<ImageUse, { maxWidthOrHeight: number; maxSizeMB: number }> = {
  module: { maxWidthOrHeight: 1200, maxSizeMB: 0.25 },
  cover: { maxWidthOrHeight: 1200, maxSizeMB: 0.2 },
  avatar: { maxWidthOrHeight: 256, maxSizeMB: 0.05 },
};

const MAX_INPUT_BYTES = 30 * 1024 * 1024;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/bmp"];

export type UploadedImage = { path: string; publicUrl: string; width: number; height: number };

export async function compressImage(file: File | Blob, use: ImageUse): Promise<File> {
  if (!ACCEPTED.includes(file.type)) throw new Error("Please choose a JPG, PNG, WebP, GIF or BMP image.");
  if (file.size > MAX_INPUT_BYTES) throw new Error("Images must be 30 MB or smaller.");
  const input = file instanceof File ? file : new File([file], "image", { type: file.type });
  return imageCompression(input, {
    ...PRESETS[use],
    fileType: "image/webp",
    initialQuality: 0.8,
    useWebWorker: true,
    // self-hosted copy (scripts/copy-vendor.mjs) instead of the default jsdelivr CDN
    libURL: `${window.location.origin}/vendor/browser-image-compression.js`, // absolute: the worker runs from a blob: URL
  });
}

export async function readDimensions(file: Blob): Promise<{ width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  const size = { width: bitmap.width, height: bitmap.height };
  bitmap.close();
  return size;
}

/**
 * Compress and upload. Paths are never reused (random UUID), so a 1-year cache is safe.
 * - module images: `{moduleId}/{uuid}.webp` (bucket module-images, admins only)
 * - covers:        `{moduleId}/cover-{uuid}.webp`
 * - avatars:       `{userId}/{uuid}.webp`   (bucket avatars, owner only)
 * Storage RLS enforces who may write where; this function cannot bypass it.
 */
export async function compressAndUpload(file: File | Blob, use: ImageUse, ownerId: string): Promise<UploadedImage> {
  const compressed = await compressImage(file, use);
  const { width, height } = await readDimensions(compressed);
  const id = crypto.randomUUID();
  const bucket = use === "avatar" ? "avatars" : "module-images";
  const path = use === "cover" ? `${ownerId}/cover-${id}.webp` : `${ownerId}/${id}.webp`;

  const supabase = createClient();
  const { error } = await supabase.storage.from(bucket).upload(path, compressed, {
    cacheControl: "31536000",
    upsert: false,
    contentType: "image/webp",
  });
  if (error) throw new Error("Upload failed. Please try again.");
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return { path, publicUrl: data.publicUrl, width, height };
}

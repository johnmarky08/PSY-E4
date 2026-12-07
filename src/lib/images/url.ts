import { SUPABASE_URL } from "@/lib/env";
import { IMAGE_PATH_RE } from "@/lib/content/schema";

/**
 * Images are uploaded with a one-year cache, so browsers never re-check them.
 * `npm run db:images` overwrites seed pictures at the same paths, so it sets
 * this to the upload time (Unix seconds) and every device fetches the new files.
 */
export const MODULE_IMAGE_VERSION = "1796654284";

/** Public CDN URL for a module-images path (store paths, build URLs at render time). */
export function moduleImageUrl(path: string | null | undefined): string | null {
  if (!path || !IMAGE_PATH_RE.test(path)) return null;
  const baseUrl = SUPABASE_URL.replace(/\/+$/, "");
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  return `${baseUrl}/storage/v1/object/public/module-images/${encodedPath}?v=${MODULE_IMAGE_VERSION}`;
}

export function avatarUrl(path: string): string {
  const baseUrl = SUPABASE_URL.replace(/\/+$/, "");
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  return `${baseUrl}/storage/v1/object/public/avatars/${encodedPath}`;
}

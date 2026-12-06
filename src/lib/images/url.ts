import { SUPABASE_URL } from "@/lib/env";
import { IMAGE_PATH_RE } from "@/lib/content/schema";

/** Public CDN URL for a module-images path (store paths, build URLs at render time). */
export function moduleImageUrl(path: string | null | undefined): string | null {
  if (!path || !IMAGE_PATH_RE.test(path)) return null;
  const baseUrl = SUPABASE_URL.replace(/\/+$/, "");
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  return `${baseUrl}/storage/v1/object/public/module-images/${encodedPath}`;
}

export function avatarUrl(path: string): string {
  const baseUrl = SUPABASE_URL.replace(/\/+$/, "");
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  return `${baseUrl}/storage/v1/object/public/avatars/${encodedPath}`;
}

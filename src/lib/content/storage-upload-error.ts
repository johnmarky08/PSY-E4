export type OriginalStorageError = {
  message?: string;
  error?: string;
  status?: number | string;
  statusCode?: number | string;
};

export type OriginalStorageAsset = "original document" | "original-format preview";

/** Turn a Supabase Storage failure into useful guidance without discarding its cause. */
export function formatOriginalStorageError(
  error: OriginalStorageError,
  asset: OriginalStorageAsset,
): string {
  const detail = error.message?.trim() || error.error?.trim() || "Unknown Supabase Storage error";
  const status = Number(error.statusCode ?? error.status);
  const statusDetail = Number.isFinite(status) && status > 0 ? ` (HTTP ${status})` : "";
  const actualError = `Supabase detail: “${detail}${statusDetail}”.`;
  const normalized = detail.toLowerCase();

  if (/bucket.{0,24}(not found|does not exist)|not found.{0,24}bucket/.test(normalized)) {
    return `The private document bucket is missing. Deploy migration 0011_module_original_files.sql, then retry. ${actualError}`;
  }

  if (
    status === 401 ||
    status === 403 ||
    /row-level security|permission denied|unauthorized|forbidden/.test(normalized)
  ) {
    return `Supabase denied the ${asset} upload. Confirm this is an active admin account and that the storage policies from migration 0011_module_original_files.sql are deployed. ${actualError}`;
  }

  if (
    status === 413 ||
    /file size|object exceeded|too large|size limit|payload too large/.test(normalized)
  ) {
    return `The ${asset} exceeds the private bucket’s 30 MB limit. Choose a smaller document. ${actualError}`;
  }

  if (
    status === 415 ||
    /mime type|content.?type|unsupported media|not supported/.test(normalized)
  ) {
    return `Supabase rejected the ${asset} file type. Check that the module-originals bucket allows DOCX, PDF, PPTX, and HTML. ${actualError}`;
  }

  return `Could not save the ${asset} in private storage. ${actualError}`;
}

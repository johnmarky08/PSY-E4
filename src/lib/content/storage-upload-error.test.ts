import { describe, expect, it } from "vitest";
import { formatOriginalStorageError } from "./storage-upload-error";

describe("formatOriginalStorageError", () => {
  it("keeps Supabase's RLS cause and points to the admin policy", () => {
    const message = formatOriginalStorageError(
      { message: "new row violates row-level security policy", statusCode: "403" },
      "original document",
    );

    expect(message).toContain("active admin account");
    expect(message).toContain("0011_module_original_files.sql");
    expect(message).toContain("new row violates row-level security policy");
    expect(message).toContain("HTTP 403");
  });

  it("identifies a bucket that was not created by the migration", () => {
    const message = formatOriginalStorageError(
      { message: "Bucket not found", status: 404 },
      "original document",
    );

    expect(message).toContain("private document bucket is missing");
    expect(message).toContain("0011_module_original_files.sql");
    expect(message).toContain("Bucket not found");
  });

  it("preserves an unclassified storage error instead of replacing it with a generic retry", () => {
    const message = formatOriginalStorageError(
      { message: "upstream storage service unavailable", status: 503 },
      "original-format preview",
    );

    expect(message).toContain("upstream storage service unavailable");
    expect(message).toContain("HTTP 503");
  });
});

import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));

const { isMissingActiveSessionColumn, isSessionReplaced } = await import("./single-session");

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";

describe("isSessionReplaced", () => {
  it("allows any session while none has been claimed", () => {
    expect(isSessionReplaced(null, A)).toBe(false);
    expect(isSessionReplaced(undefined, A)).toBe(false);
  });

  it("allows the claimed session", () => {
    expect(isSessionReplaced(A, A)).toBe(false);
  });

  it("rejects an older session once a newer sign-in claimed the account", () => {
    expect(isSessionReplaced(B, A)).toBe(true);
  });

  it("rejects a token without a session id once a session is claimed", () => {
    expect(isSessionReplaced(A, undefined)).toBe(true);
    expect(isSessionReplaced(A, 42)).toBe(true);
  });
});

describe("isMissingActiveSessionColumn", () => {
  it("detects the column missing before migration 0002 (active_session_id)", () => {
    expect(
      isMissingActiveSessionColumn({ code: "42703", message: 'column profiles.active_session_id does not exist' }),
    ).toBe(true);
    expect(
      isMissingActiveSessionColumn({ code: "PGRST204", message: "Could not find the 'active_session_id' column" }),
    ).toBe(true);
  });

  it("ignores other errors", () => {
    expect(isMissingActiveSessionColumn(null)).toBe(false);
    expect(isMissingActiveSessionColumn({ code: "42703", message: "column foo does not exist" })).toBe(false);
    expect(isMissingActiveSessionColumn({ code: "23505", message: "active_session_id" })).toBe(false);
  });
});

import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/server/quiz", () => ({ finalizeStaleAttempts: vi.fn() }));

const { maskLeaderboardName } = await import("./quiz");

describe("maskLeaderboardName (guest leaderboard)", () => {
  it("keeps only each word's first letter", () => {
    expect(maskLeaderboardName("John Marky")).toBe("J*** M***");
    expect(maskLeaderboardName("john.marky")).toBe("J*** M***");
    expect(maskLeaderboardName("asantos")).toBe("A***");
  });

  it("never reveals more than three initials and handles blanks", () => {
    expect(maskLeaderboardName("Ana Maria de la Cruz")).toBe("A*** M*** D***");
    expect(maskLeaderboardName("   ")).toBe("***");
  });
});

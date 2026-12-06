import { describe, expect, it } from "vitest";
import { isTutorialPromptCompletedForUser } from "./tutorial-onboarding";

describe("schema-lag tutorial completion fallback", () => {
  it("only applies a completion cookie to the account that set it", () => {
    expect(isTutorialPromptCompletedForUser("student-1", "student-1")).toBe(true);
    expect(isTutorialPromptCompletedForUser("student-1", "student-2")).toBe(false);
    expect(isTutorialPromptCompletedForUser(undefined, "student-1")).toBe(false);
  });
});

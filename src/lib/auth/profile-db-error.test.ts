import { describe, expect, it } from "vitest";
import { isMissingTutorialPromptColumn } from "./profile-db-error";

describe("isMissingTutorialPromptColumn", () => {
  it("recognizes Postgres and PostgREST missing-column errors for the tutorial flag", () => {
    expect(
      isMissingTutorialPromptColumn({
        code: "42703",
        message: "column profiles.tutorial_prompt_completed does not exist",
      }),
    ).toBe(true);
    expect(
      isMissingTutorialPromptColumn({
        code: "PGRST204",
        message: "Could not find tutorial_prompt_completed in the schema cache",
      }),
    ).toBe(true);
  });

  it("does not hide unrelated profile query failures", () => {
    expect(
      isMissingTutorialPromptColumn({ code: "42703", message: "column profiles.role does not exist" }),
    ).toBe(false);
    expect(
      isMissingTutorialPromptColumn({ code: "42501", message: "permission denied" }),
    ).toBe(false);
  });
});

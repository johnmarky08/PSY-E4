import { describe, expect, it } from "vitest";
import { isMissingSiteThemeConnectionColumn } from "@/lib/site-theme-db-error";

describe("site theme schema compatibility", () => {
  it("recognizes a missing cross-mode source column with a table qualifier", () => {
    expect(isMissingSiteThemeConnectionColumn({
      code: "42703",
      message: "column site_themes.light_source_mode does not exist",
    })).toBe(true);
  });

  it("recognizes quoted dark source columns", () => {
    expect(isMissingSiteThemeConnectionColumn({
      code: "42703",
      message: 'column "dark_source_mode" does not exist',
    })).toBe(true);
  });

  it("does not treat unrelated Postgres errors as an old theme schema", () => {
    expect(isMissingSiteThemeConnectionColumn({
      code: "42703",
      message: "column site_themes.name does not exist",
    })).toBe(false);
    expect(isMissingSiteThemeConnectionColumn({
      code: "23505",
      message: "duplicate key value violates unique constraint",
    })).toBe(false);
    expect(isMissingSiteThemeConnectionColumn(null)).toBe(false);
  });
});

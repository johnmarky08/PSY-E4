import { describe, expect, it } from "vitest";
import { formatMammothWarning } from "./import-warnings";

describe("formatMammothWarning", () => {
  it("turns Mammoth's style id into a useful review note", () => {
    expect(formatMammothWarning("Unrecognised paragraph style: 'Body Text' (Style ID: BodyText)")).toBe(
      "The “Body Text” paragraph style is not mapped in the study view; review its formatting after import.",
    );
  });

  it("preserves other converter details", () => {
    expect(formatMammothWarning("Image alt text is missing.")).toBe("Image alt text is missing.");
  });
});

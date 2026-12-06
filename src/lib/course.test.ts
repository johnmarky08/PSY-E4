import { describe, expect, it } from "vitest";
import {
  normalizeCourseName,
  PSYCHOLOGY_COURSE_NAME,
} from "./course";

describe("normalizeCourseName", () => {
  it.each([
    "BS Psychology",
    "B.S. Psychology",
    "College of Arts and Sciences",
    "College of Arts & Sciences",
  ])("replaces the legacy label %s", (course) => {
    expect(normalizeCourseName(course)).toBe(PSYCHOLOGY_COURSE_NAME);
  });

  it("preserves unrelated course names and trims whitespace", () => {
    expect(normalizeCourseName("  Bachelor of Arts in History  ")).toBe(
      "Bachelor of Arts in History",
    );
  });

  it("returns an empty value when no course was set", () => {
    expect(normalizeCourseName(null)).toBe("");
  });
});

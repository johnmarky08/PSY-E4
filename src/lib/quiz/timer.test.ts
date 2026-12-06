import { describe, expect, it } from "vitest";
import { formatChallengeTimer, parseChallengeTimerInput } from "./timer";

describe("challenge timer minutes:seconds format", () => {
  it("formats seconds as zero-padded MM:SS", () => {
    expect(formatChallengeTimer(60)).toBe("01:00");
    expect(formatChallengeTimer(150)).toBe("02:30");
    expect(formatChallengeTimer(3600)).toBe("60:00");
  });

  it("parses valid values within the supported one-to-sixty-minute range", () => {
    expect(parseChallengeTimerInput("01:00")).toBe(60);
    expect(parseChallengeTimerInput("2:30")).toBe(150);
    expect(parseChallengeTimerInput("60:00")).toBe(3600);
  });

  it("rejects malformed values and values outside the supported range", () => {
    for (const value of ["", "2", "2:3", "1:60", "00:59", "60:01", " 02:30 ", "abc"]) {
      expect(parseChallengeTimerInput(value)).toBeNull();
    }
  });
});

import { describe, expect, it } from "vitest";
import {
  averageModuleReadingPercent,
  calculateModuleChallengeProgress,
} from "./module-progress";

const visibleModules = new Set(["module-a", "module-b"]);

describe("averageModuleReadingPercent", () => {
  it("averages the reading percentages and treats unread modules as zero", () => {
    expect(averageModuleReadingPercent([100, 50, 0])).toBe(50);
    expect(averageModuleReadingPercent([])).toBe(0);
  });

  it("clamps malformed percentages before averaging", () => {
    expect(averageModuleReadingPercent([-20, 150])).toBe(50);
  });
});

describe("calculateModuleChallengeProgress", () => {
  it("grades mixed-module challenge attempts separately for each module", () => {
    const result = calculateModuleChallengeProgress(
      [
        {
          id: "attempt-1",
          userId: "student-1",
          moduleIds: ["module-a", "module-b", "unpublished-module"],
          finished: true,
        },
      ],
      [
        { attemptId: "attempt-1", moduleId: "module-a", isCorrect: true },
        { attemptId: "attempt-1", moduleId: "module-a", isCorrect: true },
        { attemptId: "attempt-1", moduleId: "module-b", isCorrect: true },
        { attemptId: "attempt-1", moduleId: "module-b", isCorrect: false },
        { attemptId: "attempt-1", moduleId: "unpublished-module", isCorrect: true },
      ],
      visibleModules,
      60,
    );

    const modules = result.get("student-1");
    expect(modules?.get("module-a")).toEqual({ attempts: 1, passed: true, bestPercent: 100 });
    expect(modules?.get("module-b")).toEqual({ attempts: 1, passed: false, bestPercent: 50 });
    expect(modules?.has("unpublished-module")).toBe(false);
  });

  it("passes at the configured 60% threshold using module-specific question totals", () => {
    const result = calculateModuleChallengeProgress(
      [{ id: "attempt-60", userId: "student-60", moduleIds: ["module-a"], finished: true }],
      [
        { attemptId: "attempt-60", moduleId: "module-a", isCorrect: true },
        { attemptId: "attempt-60", moduleId: "module-a", isCorrect: true },
        { attemptId: "attempt-60", moduleId: "module-a", isCorrect: false },
      ],
      visibleModules,
      60,
    );

    expect(result.get("student-60")?.get("module-a")).toEqual({
      attempts: 1,
      passed: true,
      bestPercent: 67,
    });
  });

  it("does not award a pass when a finished attempt has an unmapped question", () => {
    const result = calculateModuleChallengeProgress(
      [{ id: "attempt-unknown", userId: "student-unknown", moduleIds: ["module-a"], finished: true }],
      [
        { attemptId: "attempt-unknown", moduleId: "module-a", isCorrect: true },
        { attemptId: "attempt-unknown", moduleId: null, isCorrect: false },
      ],
      visibleModules,
      60,
    );

    expect(result.get("student-unknown")?.get("module-a")).toEqual({
      attempts: 1,
      passed: false,
      bestPercent: null,
    });
  });

  it("counts an unfinished scoped attempt as started but not passed", () => {
    const result = calculateModuleChallengeProgress(
      [{ id: "attempt-2", userId: "student-2", moduleIds: ["module-a"], finished: false }],
      [{ attemptId: "attempt-2", moduleId: "module-a", isCorrect: true }],
      visibleModules,
      60,
    );

    expect(result.get("student-2")?.get("module-a")).toEqual({
      attempts: 1,
      passed: false,
      bestPercent: null,
    });
  });

  it("keeps the best finished module percentage and any passing result", () => {
    const result = calculateModuleChallengeProgress(
      [
        { id: "attempt-3", userId: "student-3", moduleIds: ["module-a"], finished: true },
        { id: "attempt-4", userId: "student-3", moduleIds: ["module-a"], finished: true },
      ],
      [
        { attemptId: "attempt-3", moduleId: "module-a", isCorrect: false },
        { attemptId: "attempt-3", moduleId: "module-a", isCorrect: true },
        { attemptId: "attempt-4", moduleId: "module-a", isCorrect: true },
        { attemptId: "attempt-4", moduleId: "module-a", isCorrect: true },
      ],
      visibleModules,
      60,
    );

    expect(result.get("student-3")?.get("module-a")).toEqual({
      attempts: 2,
      passed: true,
      bestPercent: 100,
    });
  });
});

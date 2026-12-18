import { describe, expect, test } from "vitest";
import { ANALYSIS_PATH, nextPathStep, pathPosition, pathProgress } from "./analysisPath";

describe("ANALYSIS_PATH", () => {
  test("runs from valuation to reports with no section repeated", () => {
    const keys = ANALYSIS_PATH.map((step) => step.sectionKey);

    expect(keys[0]).toBe("valuation");
    expect(keys.at(-1)).toBe("reports");
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("nextPathStep", () => {
  test("starts the path from the overview", () => {
    expect(nextPathStep("overview")?.sectionKey).toBe("valuation");
  });

  test("moves to the following section along the path", () => {
    expect(nextPathStep("valuation")?.sectionKey).toBe("market");
    expect(nextPathStep("scenarios")?.sectionKey).toBe("reports");
  });

  test("has nothing after the last step", () => {
    expect(nextPathStep("reports")).toBeNull();
  });

  test("has nothing for a section that is not on the path", () => {
    expect(nextPathStep("compare")).toBeNull();
    expect(nextPathStep("nonsense")).toBeNull();
  });
});

describe("pathPosition", () => {
  test("is the 1-based place of a section on the path", () => {
    expect(pathPosition("valuation")).toBe(1);
    expect(pathPosition("reports")).toBe(ANALYSIS_PATH.length);
  });

  test("is null off the path", () => {
    expect(pathPosition("overview")).toBeNull();
    expect(pathPosition("compare")).toBeNull();
  });
});

describe("pathProgress", () => {
  test("counts nothing reviewed and points at the first step to begin with", () => {
    const progress = pathProgress([]);

    expect(progress).toMatchObject({ reviewed: 0, total: ANALYSIS_PATH.length });
    expect(progress.next?.sectionKey).toBe("valuation");
  });

  test("counts only path sections, each once, whatever order they were opened in", () => {
    const progress = pathProgress(["overview", "rental", "valuation", "rental", "compare"]);

    expect(progress.reviewed).toBe(2);
    // Market is the earliest step not yet opened, even though Rental (later) was.
    expect(progress.next?.sectionKey).toBe("market");
  });

  test("has no next step once every section has been opened", () => {
    const progress = pathProgress(ANALYSIS_PATH.map((step) => step.sectionKey));

    expect(progress.reviewed).toBe(progress.total);
    expect(progress.next).toBeNull();
  });
});

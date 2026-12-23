import { describe, expect, it } from "vitest";
import { MODEL_INPUT_COPY, MODEL_INPUT_GROUPS, scenarioMatching } from "./modelInputs";
import { DEFAULT_ASSUMPTIONS } from "./premiumTypes";
import { ASSUMPTION_KEYS, addScenario } from "./scenarioCompare";

describe("MODEL_INPUT_GROUPS", () => {
  it("shows every assumption exactly once", () => {
    const shown = MODEL_INPUT_GROUPS.flatMap((group) => [...group.keys, ...group.advanced]);
    expect([...shown].sort()).toEqual([...ASSUMPTION_KEYS].sort());
  });

  it("keeps no more than three figures of a group in the open", () => {
    for (const { keys, title } of MODEL_INPUT_GROUPS) {
      expect(keys.length, title).toBeGreaterThan(0);
      expect(keys.length, title).toBeLessThanOrEqual(3);
    }
  });

  it("runs in the order of a deal: buy, let, run, sell", () => {
    expect(MODEL_INPUT_GROUPS.map((group) => group.title)).toEqual(["Purchase", "Income", "Expenses", "Exit"]);
  });
});

describe("MODEL_INPUT_COPY", () => {
  it("gives every assumption a name and a unit", () => {
    for (const key of ASSUMPTION_KEYS) {
      const { label, prefix, suffix } = MODEL_INPUT_COPY[key];
      expect(label.length, key).toBeGreaterThan(0);
      expect(prefix ?? suffix, key).toBeTruthy();
    }
  });
});

describe("scenarioMatching", () => {
  const saved = addScenario([], "Thirty down", { ...DEFAULT_ASSUMPTIONS, downPaymentPercent: 30 });

  it("finds the scenario saved with the same inputs", () => {
    expect(scenarioMatching({ ...DEFAULT_ASSUMPTIONS, downPaymentPercent: 30 }, saved)?.name).toBe("Thirty down");
  });

  it("finds nothing once an input has moved away from it", () => {
    expect(scenarioMatching({ ...DEFAULT_ASSUMPTIONS, downPaymentPercent: 31 }, saved)).toBeNull();
  });

  it("finds nothing when nothing is saved", () => {
    expect(scenarioMatching(DEFAULT_ASSUMPTIONS, [])).toBeNull();
  });
});

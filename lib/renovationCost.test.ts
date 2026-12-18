import { describe, expect, it } from "vitest";
import { calculateCostAdjustedRenovation, describeCostDrift } from "./renovationCost";

describe("calculateCostAdjustedRenovation", () => {
  it("brings a 2024 price to today's cost with the BLS multiplier", () => {
    const r = calculateCostAdjustedRenovation("kitchen_major", 45000, 1.1198);
    expect(r.todayCost).toBe(50391);
    expect(r.extraCostSince2024).toBe(5391);
  });

  it("keeps the resale bump at the national recoup rate on the 2024 price, so higher costs lower the recoup", () => {
    const r = calculateCostAdjustedRenovation("kitchen_minor", 45000, 1.1198);
    expect(r.valueAdded).toBe(43245); // 45,000 x 96.1%
    expect(r.recoupPercent).toBe(86); // 43,245 / 50,391
    expect(r.nationalRecoupPercent).toBe(96);
  });

  it("returns zero recoup instead of NaN for a zero price", () => {
    const r = calculateCostAdjustedRenovation("bathroom", 0, 1.1);
    expect(r.recoupPercent).toBe(0);
    expect(r.todayCost).toBe(0);
  });

  it("handles costs that fell since 2024", () => {
    const r = calculateCostAdjustedRenovation("curb_appeal", 12000, 0.95);
    expect(r.todayCost).toBe(11400);
    expect(r.extraCostSince2024).toBe(-600);
    expect(r.recoupPercent).toBeGreaterThan(102);
  });
});

describe("describeCostDrift", () => {
  it("states the change since the 2024 average in plain words", () => {
    expect(describeCostDrift(1.1198)).toBe("12.0% more than the 2024 average");
    expect(describeCostDrift(0.97)).toBe("3.0% less than the 2024 average");
    expect(describeCostDrift(1)).toBe("the same as the 2024 average");
  });
});

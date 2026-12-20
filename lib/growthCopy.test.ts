import { describe, expect, it } from "vitest";
import { rentAndCostClause, rentAndCostSentence } from "./growthCopy";

describe("rentAndCostClause", () => {
  it("says both are held when both rates are zero", () => {
    expect(rentAndCostClause({ annualRentGrowthPercent: 0, annualCostInflationPercent: 0 })).toBe("rent and running costs are held at today's figures");
  });

  it("names both rates when both move", () => {
    expect(rentAndCostClause({ annualRentGrowthPercent: 3, annualCostInflationPercent: 2.5 })).toBe("rent changes by 3% a year and running costs by 2.5% a year");
  });

  it("says costs are held when only rent moves", () => {
    expect(rentAndCostClause({ annualRentGrowthPercent: 3, annualCostInflationPercent: 0 })).toBe("rent changes by 3% a year and running costs are held at today's figures");
  });

  it("says rent is held when only costs move", () => {
    expect(rentAndCostClause({ annualRentGrowthPercent: 0, annualCostInflationPercent: 2 })).toBe("rent is held at today's figure and running costs by 2% a year");
  });

  it("keeps a negative rate's sign", () => {
    expect(rentAndCostClause({ annualRentGrowthPercent: -1, annualCostInflationPercent: 0 })).toContain("rent changes by -1% a year");
  });

  it("treats a non-finite rate as held", () => {
    expect(rentAndCostClause({ annualRentGrowthPercent: Number.NaN, annualCostInflationPercent: 0 })).toBe("rent and running costs are held at today's figures");
  });
});

describe("rentAndCostSentence", () => {
  it("capitalises the clause and ends it", () => {
    expect(rentAndCostSentence({ annualRentGrowthPercent: 0, annualCostInflationPercent: 0 })).toBe("Rent and running costs are held at today's figures.");
  });
});

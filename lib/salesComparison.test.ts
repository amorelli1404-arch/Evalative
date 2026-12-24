import { describe, expect, it } from "vitest";
import { reconciliationShares, timeAdjustmentLabel, weightShares } from "./salesComparison";

describe("weightShares", () => {
  it("turns raw comp weights into percentage shares of the indicated value", () => {
    expect(weightShares([{ weight: 0.3 }, { weight: 0.1 }])).toEqual([75, 25]);
  });

  it("returns zeros rather than dividing by zero", () => {
    expect(weightShares([{ weight: 0 }, { weight: 0 }])).toEqual([0, 0]);
    expect(weightShares([])).toEqual([]);
  });
});

describe("reconciliationShares", () => {
  it("splits the reconciled value between the AVM and the similar homes", () => {
    expect(reconciliationShares({ comp_weight_in_reconciliation: 0.275, avm_value: 500000, indicated_value: 480000 })).toEqual({
      compsPercent: 27.5,
      avmPercent: 72.5,
    });
  });

  it("gives the similar homes all the weight when there is no AVM", () => {
    expect(reconciliationShares({ comp_weight_in_reconciliation: 1, avm_value: null, indicated_value: 480000 })).toEqual({
      compsPercent: 100,
      avmPercent: 0,
    });
  });

  it("gives the AVM all the weight when no similar home could be adjusted", () => {
    expect(reconciliationShares({ comp_weight_in_reconciliation: 0, avm_value: 500000, indicated_value: null })).toEqual({
      compsPercent: 0,
      avmPercent: 100,
    });
  });
});

describe("timeAdjustmentLabel", () => {
  it("names the index used to bring each listing to today's market", () => {
    expect(timeAdjustmentLabel("fhfa_metro_quarterly")).toMatch(/metro/i);
    expect(timeAdjustmentLabel("fhfa_state_quarterly")).toMatch(/state/i);
  });

  it("says plainly when no time adjustment could be made", () => {
    expect(timeAdjustmentLabel(null)).toMatch(/no time adjustment/i);
  });
});

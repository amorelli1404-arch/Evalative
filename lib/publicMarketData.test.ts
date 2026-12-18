import { describe, expect, it } from "vitest";
import { describeFloodZone, describeMarketConditions, describeMarketSignal, summarizeRateHistory } from "./publicMarketData";

const weeks = (rates: number[]) =>
  rates.map((rate_percent, i) => ({ week_ending: `2026-01-${String(i + 1).padStart(2, "0")}`, rate_percent }));

describe("summarizeRateHistory", () => {
  it("returns null when there is no rate history", () => {
    expect(summarizeRateHistory([])).toBeNull();
  });

  it("reports the latest rate and its change over the last four weeks", () => {
    const summary = summarizeRateHistory(weeks([7.0, 6.9, 6.8, 6.7, 6.6, 6.5]));
    expect(summary?.currentRatePercent).toBe(6.5);
    // 4 weeks before the latest point is 6.9
    expect(summary?.change4wPctPoints).toBeCloseTo(-0.4, 5);
    expect(summary?.change52wPctPoints).toBeCloseTo(-0.5, 5);
  });

  it("leaves the four-week change null when there are fewer than five weeks", () => {
    const summary = summarizeRateHistory(weeks([6.6, 6.5]));
    expect(summary?.change4wPctPoints).toBeNull();
    expect(summary?.change52wPctPoints).toBeCloseTo(-0.1, 5);
  });

  it("leaves both changes null for a single week", () => {
    const summary = summarizeRateHistory(weeks([6.5]));
    expect(summary?.change4wPctPoints).toBeNull();
    expect(summary?.change52wPctPoints).toBeNull();
  });
});

const flood = (overrides: Partial<Parameters<typeof describeFloodZone>[0]>) => ({
  lookup_status: null,
  zone: null,
  zone_subtype: null,
  in_special_flood_hazard_area: null,
  base_flood_elevation_ft: null,
  flood_insurance_likely_required: null,
  ...overrides,
});

describe("describeFloodZone", () => {
  it("flags a Special Flood Hazard Area as a risk", () => {
    const reading = describeFloodZone(flood({ lookup_status: "zone_found", zone: "AE", in_special_flood_hazard_area: true }));
    expect(reading.tone).toBe("risk");
    expect(reading.title).toContain("AE");
  });

  it("treats a mapped zone outside the hazard area as low risk", () => {
    const reading = describeFloodZone(flood({ lookup_status: "zone_found", zone: "X", in_special_flood_hazard_area: false }));
    expect(reading.tone).toBe("positive");
  });

  it("says when FEMA has no mapped hazard", () => {
    expect(describeFloodZone(flood({ lookup_status: "no_mapped_hazard" })).tone).toBe("neutral");
  });

  it("never implies safety when the lookup failed or was never run", () => {
    expect(describeFloodZone(flood({ lookup_status: "unavailable" })).tone).toBe("unknown");
    expect(describeFloodZone(flood({})).tone).toBe("unknown");
  });
});

describe("market condition wording", () => {
  it("translates the backend's condition codes into plain language", () => {
    expect(describeMarketConditions("buyer_favored")).toBe("A market that favours buyers");
    expect(describeMarketConditions("seller_favored")).toBe("A market that favours sellers");
    expect(describeMarketConditions("balanced")).toBe("A balanced market");
  });

  it("translates every signal the backend can send", () => {
    for (const code of [
      "homes_selling_fast", "homes_sitting_longer", "few_price_cuts", "many_price_cuts", "strong_pending_demand", "weak_pending_demand",
    ]) {
      expect(describeMarketSignal(code)).not.toContain("_");
    }
    expect(describeMarketSignal("homes_sitting_longer")).toMatch(/60 days/);
  });

  it("never shows a raw code for one it does not know", () => {
    expect(describeMarketConditions("new_label")).toBe("New label");
    expect(describeMarketSignal("new_signal_code")).toBe("New signal code");
  });
});

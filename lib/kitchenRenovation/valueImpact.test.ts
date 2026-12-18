import { describe, expect, test } from "vitest";
import type { KitchenConfig } from "./estimate";
import { buildTimeline } from "./timeline";
import { calculateValueImpact, classifyRemodel } from "./valueImpact";

const NO_EXTRAS: KitchenConfig["extras"] = {
  backsplash: false, sinkAndTap: false, appliances: false, lighting: false, plumbingRelocation: false,
  electricalUpgrade: false, wallPainting: false, ceilingWork: false, island: false,
};
const REFRESH: KitchenConfig = { quality: "mid_range", cabinets: "repaint", worktop: "quartz", flooring: "retain", extras: NO_EXTRAS, layoutChange: false };

describe("classifyRemodel", () => {
  test("new cabinets or a layout change make it a major remodel", () => {
    expect(classifyRemodel(REFRESH)).toBe("minor");
    expect(classifyRemodel({ ...REFRESH, cabinets: "semi_custom" })).toBe("major");
    expect(classifyRemodel({ ...REFRESH, layoutChange: true })).toBe("major");
  });
});

describe("calculateValueImpact", () => {
  test("applies the national recoup rate, never the full cost", () => {
    const impact = calculateValueImpact({ currentValue: 400000, renovationCost: 20000, remodelClass: "minor" });
    expect(impact).toMatchObject({ basis: "national_recoup_rate", recoupRatePercent: 96.1, valueAdded: 19220, afterValue: 419220, netGain: -780, roiPercent: -3.9, costShareOfValuePercent: 5 });
    const major = calculateValueImpact({ currentValue: 400000, renovationCost: 50000, remodelClass: "major" });
    expect(major).toMatchObject({ recoupRatePercent: 49.5, valueAdded: 24750, roiPercent: -50.5 });
  });

  test("ROI is (value added - cost) / cost when the user supplies the after value", () => {
    const impact = calculateValueImpact({ currentValue: 280000, renovationCost: 12300, remodelClass: "major", userAfterValue: 300000 });
    expect(impact).toMatchObject({ basis: "user_after_value", recoupRatePercent: null, valueAdded: 20000, netGain: 7700, roiPercent: 62.6 });
  });

  test("returns null rather than guessing when the value or the cost is unknown", () => {
    expect(calculateValueImpact({ currentValue: null, renovationCost: 20000, remodelClass: "minor" })).toBeNull();
    expect(calculateValueImpact({ currentValue: 400000, renovationCost: 0, remodelClass: "minor" })).toBeNull();
    expect(calculateValueImpact({ currentValue: Number.NaN, renovationCost: 20000, remodelClass: "minor" })).toBeNull();
  });
});

describe("buildTimeline", () => {
  test("no selected work gives an empty timeline", () => {
    const timeline = buildTimeline({ ...REFRESH, cabinets: "retain", worktop: "retain" });
    expect(timeline).toMatchObject({ phases: [], minDays: 0, maxDays: 0 });
  });

  test("phases follow build order and each depends on the one before", () => {
    const timeline = buildTimeline({
      quality: "premium", cabinets: "custom", worktop: "quartz", flooring: "porcelain", layoutChange: true,
      extras: { ...NO_EXTRAS, backsplash: true, appliances: true, island: true },
    });
    expect(timeline.phases.map((p) => p.key)).toEqual([
      "demolition", "rough_in", "surfaces", "cabinets", "island", "worktop_fabrication", "worktops", "fit_out", "appliances", "finishing",
    ]);
    expect(timeline.phases[0].dependsOn).toBeNull();
    timeline.phases.slice(1).forEach((phase, index) => expect(phase.dependsOn).toBe(timeline.phases[index].key));
    expect(timeline.minDays).toBe(timeline.phases.reduce((sum, p) => sum + p.minDays, 0));
    expect(timeline.maxWeeks).toBe(Math.ceil(timeline.maxDays / 5));
  });

  test("slab worktops add a fabrication wait; laminate does not", () => {
    expect(buildTimeline(REFRESH).phases.some((p) => p.key === "worktop_fabrication" && p.isWaiting)).toBe(true);
    expect(buildTimeline({ ...REFRESH, worktop: "laminate" }).phases.some((p) => p.key === "worktop_fabrication")).toBe(false);
  });
});

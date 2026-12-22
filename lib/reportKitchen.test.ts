import { describe, expect, test } from "vitest";
import { calculateKitchenEstimate, type KitchenConfig } from "./kitchenRenovation/estimate";
import { readKitchenPlan, type KitchenPlan } from "./kitchenRenovation/planStorage";
import { SCOPE_PRESETS } from "./kitchenRenovation/presets";
import { buildTimeline } from "./kitchenRenovation/timeline";
import { buildReportKitchen } from "./reportKitchen";
import { formatMetricValue } from "./scenarioCompare";

const MEASURED = { floorAreaSqFt: 120, cabinetRunFt: 18, lightFixtures: 4 };

/** A plan as the kitchen view would store it, read the way the report reads it. */
function plan(fields: Record<string, unknown> = {}): KitchenPlan {
  const stored = readKitchenPlan({ getItem: () => JSON.stringify({ config: SCOPE_PRESETS.partial.config, measurements: MEASURED, ...fields }), setItem: () => undefined }, null);
  if (stored === null) throw new Error("The test plan could not be read.");
  return stored;
}

const NO_EXTRAS = Object.fromEntries(Object.keys(SCOPE_PRESETS.partial.config.extras).map((key) => [key, false])) as KitchenConfig["extras"];

describe("buildReportKitchen", () => {
  test("is null without a plan", () => {
    expect(buildReportKitchen(null)).toBeNull();
  });

  test("is null when nothing could be priced, so no $0 is printed", () => {
    const config: KitchenConfig = { ...SCOPE_PRESETS.partial.config, extras: NO_EXTRAS };

    expect(buildReportKitchen(plan({ config, measurements: {} }))).toBeNull();
  });

  test("is null when nothing is selected", () => {
    const config: KitchenConfig = { ...SCOPE_PRESETS.partial.config, cabinets: "retain", worktop: "retain", flooring: "retain", extras: NO_EXTRAS };

    expect(buildReportKitchen(plan({ config }))).toBeNull();
  });

  test("prints the totals and weeks the kitchen view works out", () => {
    const source = plan({ adjustments: { localLaborPercent: 12, salesTaxPercent: 6, contingencyPercent: 10 } });
    const estimate = calculateKitchenEstimate(source.config, source.measurements, source.adjustments, source.overrides);
    const timeline = buildTimeline(source.config);

    const kitchen = buildReportKitchen(source);

    expect(kitchen?.scope).toBe("Partial renovation, mid-range finish");
    expect(kitchen?.low).toBe(formatMetricValue("currency", estimate.low.total));
    expect(kitchen?.expected).toBe(formatMetricValue("currency", estimate.expected.total));
    expect(kitchen?.high).toBe(formatMetricValue("currency", estimate.high.total));
    expect(kitchen?.weeks).toBe(`${timeline.minWeeks} to ${timeline.maxWeeks} weeks`);
    expect(kitchen?.items).toEqual(estimate.lines.map((line) => line.label));
    expect(kitchen?.notes.join(" ")).toContain("12%");
  });

  test("is null when only the second photo's label is stored", () => {
    const stored = readKitchenPlan({ getItem: () => JSON.stringify({ afterPhotoKind: "inspiration" }), setItem: () => undefined }, null);

    expect(stored).not.toBeNull();
    expect(buildReportKitchen(stored)).toBeNull();
  });

  test("labels prices by where they come from", () => {
    const lines = calculateKitchenEstimate(plan().config, plan().measurements, plan().adjustments, {}).lines;
    const allOwn = plan({ overrides: Object.fromEntries(lines.map((line) => [line.id, { unitPrice: 50 }])) });

    expect(buildReportKitchen(plan())?.priceTag).toBe("National provisional prices");
    expect(buildReportKitchen(plan({ overrides: { sinkAndTap: { unitPrice: 900 } } }))?.priceTag).toBe("National provisional and own prices");
    const own = buildReportKitchen(allOwn);
    expect(own?.priceTag).toBe("Preparer's own prices");
    expect(own?.notes.join(" ")).not.toMatch(/national and provisional|contractor quotes/i);
  });

  test("says prices are national and provisional", () => {
    expect(buildReportKitchen(plan())?.notes[0]).toMatch(/national.*provisional/i);
  });

  test("names the work a missing measurement left out of the total", () => {
    const kitchen = buildReportKitchen(plan({ measurements: { floorAreaSqFt: 120 } }));

    expect(kitchen?.items.some((item) => item.endsWith("(not priced, measurement missing)"))).toBe(true);
    expect(kitchen?.notes.some((note) => note.includes("the real cost is higher"))).toBe(true);
  });

  test("says when figures are the preparer's own", () => {
    expect(buildReportKitchen(plan())?.notes.some((note) => note.includes("own price"))).toBe(false);
    expect(buildReportKitchen(plan({ overrides: { sinkAndTap: { unitPrice: 900 } } }))?.notes.some((note) => note.includes("own price"))).toBe(true);
  });
});

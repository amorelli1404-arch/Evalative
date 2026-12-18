import { describe, expect, test } from "vitest";
import {
  MAX_CONFIDENCE_SCORE, calculateKitchenEstimate, resolveQuantities, selectedPriceIds,
  type EstimateAdjustments, type KitchenConfig, type KitchenMeasurements,
} from "./estimate";
import { PRICE_SOURCES, PRICE_TABLE, QUALITY_TIERS, tierBand, type PriceEntry } from "./pricing";

const NO_EXTRAS: KitchenConfig["extras"] = {
  backsplash: false, sinkAndTap: false, appliances: false, lighting: false, plumbingRelocation: false,
  electricalUpgrade: false, wallPainting: false, ceilingWork: false, island: false,
};
const RETAIN_ALL: KitchenConfig = { quality: "mid_range", cabinets: "retain", worktop: "retain", flooring: "retain", extras: NO_EXTRAS, layoutChange: false };
const NO_ADJUSTMENTS: EstimateAdjustments = { localLaborPercent: 0, salesTaxPercent: 0, contingencyPercent: 0 };
const MEASURED: KitchenMeasurements = { floorAreaSqFt: 100, cabinetRunFt: 20 };

describe("price table", () => {
  test("every entry has a positive ordered range, a known source and a labour share between 0 and 1", () => {
    for (const [id, raw] of Object.entries(PRICE_TABLE)) {
      const entry: PriceEntry = raw;
      expect(entry.low, id).toBeGreaterThan(0);
      expect(entry.high, id).toBeGreaterThan(entry.low);
      expect(PRICE_SOURCES[entry.source], id).toBeDefined();
      expect(entry.laborShare, id).toBeGreaterThanOrEqual(0);
      expect(entry.laborShare, id).toBeLessThanOrEqual(1);
    }
  });

  test("the five quality bands tile the published range exactly, lowest to highest", () => {
    const quartz = PRICE_TABLE.worktopQuartz; // 50-150
    expect(tierBand(quartz, "budget")).toEqual({ low: 50, expected: 60, high: 70 });
    expect(tierBand(quartz, "mid_range")).toEqual({ low: 90, expected: 100, high: 110 });
    expect(tierBand(quartz, "luxury")).toEqual({ low: 130, expected: 140, high: 150 });
    for (let i = 1; i < QUALITY_TIERS.length; i += 1) {
      expect(tierBand(quartz, QUALITY_TIERS[i]).low).toBeCloseTo(tierBand(quartz, QUALITY_TIERS[i - 1]).high);
    }
  });

  test("uses the source's own tier prices where it publishes tiers", () => {
    expect(tierBand(PRICE_TABLE.appliances, "mid_range")).toEqual({ low: 4000, expected: 5500, high: 7000 });
    expect(tierBand(PRICE_TABLE.appliances, "standard")).toEqual(tierBand(PRICE_TABLE.appliances, "budget"));
  });
});

describe("resolveQuantities", () => {
  test("derives worktop and backsplash from the cabinet run and marks them estimated", () => {
    const q = resolveQuantities({ floorAreaSqFt: 100, cabinetRunFt: 20 });
    expect(q.countertopArea).toMatchObject({ value: 42.5, source: "estimated" });
    expect(q.backsplashArea).toMatchObject({ value: 30, source: "estimated" });
    expect(q.wallArea).toMatchObject({ value: 320, source: "estimated" });
    expect(q.floorArea).toEqual({ value: 100, source: "measured" });
  });

  test("a measured value replaces the derivation", () => {
    const q = resolveQuantities({ cabinetRunFt: 20, countertopAreaSqFt: 55 });
    expect(q.countertopArea).toEqual({ value: 55, source: "measured" });
  });

  test("treats absent, zero, negative and non-numeric measurements as missing, never as a guess", () => {
    for (const bad of [undefined, 0, -12, Number.NaN]) {
      const q = resolveQuantities({ floorAreaSqFt: bad, cabinetRunFt: bad });
      expect(q.floorArea.source).toBe("missing");
      expect(q.countertopArea.value).toBeNull();
      expect(q.wallArea.value).toBeNull();
    }
    expect(resolveQuantities({}).lightFixtures.source).toBe("missing");
  });
});

describe("selectedPriceIds", () => {
  test("retaining everything selects nothing", () => {
    expect(selectedPriceIds(RETAIN_ALL)).toEqual([]);
  });

  test("replacing cabinets, worktop or flooring adds demolition; repainting does not", () => {
    expect(selectedPriceIds({ ...RETAIN_ALL, cabinets: "repaint" })).toEqual(["cabinetsRepaint"]);
    expect(selectedPriceIds({ ...RETAIN_ALL, cabinets: "stock" })).toEqual(["demolition", "cabinetsStock"]);
    expect(selectedPriceIds({ ...RETAIN_ALL, flooring: "vinyl" })).toEqual(["demolition", "floorVinyl"]);
  });

  test("a permit is added once for trade work or a layout change", () => {
    expect(selectedPriceIds({ ...RETAIN_ALL, layoutChange: true })).toEqual(["permit"]);
    const both = selectedPriceIds({ ...RETAIN_ALL, extras: { ...NO_EXTRAS, plumbingRelocation: true, electricalUpgrade: true } });
    expect(both.filter((id) => id === "permit")).toHaveLength(1);
  });
});

describe("calculateKitchenEstimate", () => {
  test("a line is quantity x unit price, split into materials and labour", () => {
    const estimate = calculateKitchenEstimate({ ...RETAIN_ALL, worktop: "quartz" }, { ...MEASURED, countertopAreaSqFt: 40 }, NO_ADJUSTMENTS);
    const worktop = estimate.lines.find((line) => line.id === "worktopQuartz");
    // 40 sq ft x $100 (mid-range band midpoint) = $4,000; 25% labour.
    expect(worktop).toMatchObject({ quantity: 40, unitExpected: 100, expected: 4000, material: 3000, labor: 1000, low: 3600, high: 4400 });
    // Demolition: 100 sq ft x $8.75 = $875.
    expect(estimate.demolition).toBe(875);
    expect(estimate.expected.total).toBe(4875);
  });

  test("totals equal the sum of the lines, and materials + labour equal the subtotal", () => {
    const config: KitchenConfig = {
      quality: "premium", cabinets: "semi_custom", worktop: "granite", flooring: "porcelain", layoutChange: true,
      extras: { ...NO_EXTRAS, backsplash: true, sinkAndTap: true, appliances: true, wallPainting: true, island: true },
    };
    const estimate = calculateKitchenEstimate(config, MEASURED, NO_ADJUSTMENTS);
    const lineSum = estimate.lines.reduce((sum, line) => sum + line.expected, 0);
    expect(estimate.expected.subtotal).toBe(lineSum);
    expect(estimate.materials + estimate.labor).toBe(lineSum);
    expect(estimate.categories.reduce((sum, c) => sum + c.expected, 0)).toBe(lineSum);
    expect(estimate.low.total).toBeLessThan(estimate.expected.total);
    expect(estimate.expected.total).toBeLessThan(estimate.high.total);
  });

  test("no line is counted twice", () => {
    const config: KitchenConfig = { ...RETAIN_ALL, cabinets: "custom", worktop: "marble", flooring: "stone", extras: { ...NO_EXTRAS, plumbingRelocation: true, electricalUpgrade: true }, layoutChange: true };
    const ids = calculateKitchenEstimate(config, MEASURED, NO_ADJUSTMENTS).lines.map((line) => line.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("changing laminate to quartz raises the worktop line and the total by the same amount", () => {
    const laminate = calculateKitchenEstimate({ ...RETAIN_ALL, worktop: "laminate" }, MEASURED, NO_ADJUSTMENTS);
    const quartz = calculateKitchenEstimate({ ...RETAIN_ALL, worktop: "quartz" }, MEASURED, NO_ADJUSTMENTS);
    const lineDelta = quartz.lines.find((l) => l.id === "worktopQuartz")!.expected - laminate.lines.find((l) => l.id === "worktopLaminate")!.expected;
    expect(lineDelta).toBeGreaterThan(0);
    expect(quartz.expected.total - laminate.expected.total).toBe(lineDelta);
  });

  test("the local labour adjustment changes labour only", () => {
    const base = calculateKitchenEstimate({ ...RETAIN_ALL, cabinets: "stock" }, MEASURED, NO_ADJUSTMENTS);
    const higher = calculateKitchenEstimate({ ...RETAIN_ALL, cabinets: "stock" }, MEASURED, { ...NO_ADJUSTMENTS, localLaborPercent: 20 });
    expect(higher.materials).toBe(base.materials);
    expect(higher.labor).toBeGreaterThan(base.labor);
    expect(higher.labor / base.labor).toBeCloseTo(1.2, 2);
  });

  test("sales tax applies to materials only and contingency to the taxed subtotal", () => {
    const estimate = calculateKitchenEstimate({ ...RETAIN_ALL, worktop: "quartz" }, { ...MEASURED, countertopAreaSqFt: 40 }, { localLaborPercent: 0, salesTaxPercent: 10, contingencyPercent: 10 });
    // Materials: worktop 3,000 + demolition 87.5 -> 88; labour 1,000 + 787.5 -> 788.
    expect(estimate.expected.salesTax).toBe(Math.round(estimate.materials * 0.1));
    expect(estimate.expected.contingency).toBe(Math.round((estimate.expected.subtotal + estimate.expected.salesTax) * 0.1));
    expect(estimate.expected.total).toBe(estimate.expected.subtotal + estimate.expected.salesTax + estimate.expected.contingency);
  });

  test("the user's own quantity and price replace the derived ones and collapse the range", () => {
    const estimate = calculateKitchenEstimate({ ...RETAIN_ALL, flooring: "vinyl" }, MEASURED, NO_ADJUSTMENTS, { floorVinyl: { quantity: 120, unitPrice: 5 } });
    const floor = estimate.lines.find((line) => line.id === "floorVinyl");
    expect(floor).toMatchObject({ quantity: 120, quantitySource: "override", priceSource: "override", verification: "user", low: 600, expected: 600, high: 600 });
  });

  test("work that cannot be measured is listed as missing and costs nothing", () => {
    const estimate = calculateKitchenEstimate({ ...RETAIN_ALL, cabinets: "stock", extras: { ...NO_EXTRAS, lighting: true } }, {}, NO_ADJUSTMENTS);
    expect(estimate.expected.total).toBe(0);
    expect(estimate.missing).toHaveLength(3); // demolition, cabinets, lighting
    expect(estimate.missing.join(" ")).toContain("light fixtures");
  });

  test("warns when the layout changes without plumbing or electrical work selected", () => {
    const estimate = calculateKitchenEstimate({ ...RETAIN_ALL, layoutChange: true }, MEASURED, NO_ADJUSTMENTS);
    expect(estimate.notes.join(" ")).toContain("changing the layout");
  });
});

describe("confidence", () => {
  test("never exceeds the cap, because every price is a national published range", () => {
    const estimate = calculateKitchenEstimate({ ...RETAIN_ALL, cabinets: "stock" }, MEASURED, { ...NO_ADJUSTMENTS, localLaborPercent: 5 });
    expect(estimate.confidence.score).toBeLessThanOrEqual(MAX_CONFIDENCE_SCORE);
    expect(estimate.confidence.reasons[0]).toContain("national");
  });

  test("falls when measurements are missing, quantities are derived or sources are unconfirmed", () => {
    const adjusted = { ...NO_ADJUSTMENTS, localLaborPercent: 5 };
    const verified = calculateKitchenEstimate({ ...RETAIN_ALL, cabinets: "repaint", flooring: "retain" }, MEASURED, adjusted);
    const withMissing = calculateKitchenEstimate({ ...RETAIN_ALL, cabinets: "repaint", extras: { ...NO_EXTRAS, lighting: true } }, MEASURED, adjusted);
    expect(withMissing.confidence.score).toBeLessThan(MAX_CONFIDENCE_SCORE);
    expect(withMissing.confidence.reasons.join(" ")).toContain("measurement is missing");
    expect(verified.confidence.reasons.join(" ")).toContain("search summaries");

    const derived = calculateKitchenEstimate({ ...RETAIN_ALL, worktop: "quartz", extras: { ...NO_EXTRAS, backsplash: true, wallPainting: true } }, MEASURED, NO_ADJUSTMENTS);
    expect(derived.confidence.reasons.join(" ")).toContain("derived from another measurement");
    expect(derived.confidence.reasons.join(" ")).toContain("No local labour adjustment");
    expect(["moderate", "low", "very_low"]).toContain(derived.confidence.level);
  });
});

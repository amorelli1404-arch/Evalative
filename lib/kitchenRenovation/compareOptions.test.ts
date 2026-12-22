import { describe, expect, test } from "vitest";
import { compareOptions, isSameConfig, nextOptionLetter, withOption, type CompareField } from "./compareOptions";
import { calculateKitchenEstimate, type KitchenConfig, type KitchenMeasurements } from "./estimate";
import { DEFAULT_ADJUSTMENTS, SCOPE_PRESETS } from "./presets";
import { QUALITY_TIERS } from "./pricing";

const CONFIG = SCOPE_PRESETS.complete.config;
const MEASURED: KitchenMeasurements = { floorAreaSqFt: 120, cabinetRunFt: 18, lightFixtures: 4 };

const NO_EXTRAS = Object.fromEntries(Object.keys(CONFIG.extras).map((key) => [key, false])) as KitchenConfig["extras"];
const NOTHING: KitchenConfig = { quality: "standard", cabinets: "retain", worktop: "retain", flooring: "retain", layoutChange: false, extras: NO_EXTRAS };

function row(field: CompareField, value: string, config = CONFIG, measurements = MEASURED, overrides = {}) {
  const found = compareOptions(field, config, measurements, DEFAULT_ADJUSTMENTS, overrides).find((option) => option.value === value);
  if (!found) throw new Error(`${value} is not an option for ${field}`);
  return found;
}

describe("compareOptions", () => {
  test("marks one current option, at the estimate's own total and a difference of 0", () => {
    const estimate = calculateKitchenEstimate(CONFIG, MEASURED, DEFAULT_ADJUSTMENTS);

    (["cabinets", "worktop", "flooring", "quality"] as const).forEach((field) => {
      const current = compareOptions(field, CONFIG, MEASURED, DEFAULT_ADJUSTMENTS, {}).filter((option) => option.isCurrent);
      expect(current).toHaveLength(1);
      expect(current[0]).toMatchObject({
        value: CONFIG[field], low: estimate.low.total, expected: estimate.expected.total, high: estimate.high.total, differenceFromCurrent: 0,
      });
    });
  });

  test("the difference is the change in the whole estimate", () => {
    const marble = calculateKitchenEstimate({ ...CONFIG, worktop: "marble" }, MEASURED, DEFAULT_ADJUSTMENTS).expected.total;
    const now = calculateKitchenEstimate(CONFIG, MEASURED, DEFAULT_ADJUSTMENTS).expected.total;
    expect(row("worktop", "marble")).toMatchObject({ expected: marble, differenceFromCurrent: marble - now });
  });

  test("an option whose own line has no measurement has no total, not $0", () => {
    const custom = row("cabinets", "custom", CONFIG, { floorAreaSqFt: 120, countertopAreaSqFt: 40 });
    expect(custom).toMatchObject({ low: null, expected: null, high: null, differenceFromCurrent: null });
    expect(custom.missing.join(" ")).toContain("the length of the cabinet run");
  });

  test("keeping the cabinets still has a total then, but nothing to compare it with", () => {
    const retain = row("cabinets", "retain", CONFIG, { floorAreaSqFt: 120, countertopAreaSqFt: 40 });
    expect(retain.expected).toBeGreaterThan(0);
    expect(retain.differenceFromCurrent).toBeNull();
  });

  test("nothing is $0 when nothing is measured", () => {
    const config: KitchenConfig = { ...NOTHING, worktop: "quartz", extras: { ...NO_EXTRAS, lighting: true } };
    const options = compareOptions("worktop", config, {}, DEFAULT_ADJUSTMENTS, {});
    expect(options.every((option) => option.expected === null && option.differenceFromCurrent === null)).toBe(true);
    expect(compareOptions("quality", config, {}, DEFAULT_ADJUSTMENTS, {}).every((option) => option.expected === null)).toBe(true);
  });

  test("an option that adds strip-out work which cannot be priced has no total", () => {
    const quartz = row("worktop", "quartz", { ...NOTHING, extras: { ...NO_EXTRAS, sinkAndTap: true } }, { countertopAreaSqFt: 40 });
    expect(quartz.expected).toBeNull();
    expect(quartz.missing.join(" ")).toContain("floor area");
  });

  test("keeping something as it is costs less and is not an own price", () => {
    const retain = row("flooring", "retain");
    expect(retain.differenceFromCurrent).toBeLessThan(0);
    expect(retain.usesOwnPrice).toBe(false);
  });

  test("keeping everything is a real $0", () => {
    expect(row("worktop", "retain", NOTHING)).toMatchObject({ expected: 0, differenceFromCurrent: 0, missing: [] });
  });

  test("says which option uses the user's own price", () => {
    const overrides = { worktopGranite: { unitPrice: 90 } };
    expect(row("worktop", "granite", CONFIG, MEASURED, overrides).usesOwnPrice).toBe(true);
    expect(row("worktop", "marble", CONFIG, MEASURED, overrides).usesOwnPrice).toBe(false);
    expect(row("quality", "luxury", { ...CONFIG, worktop: "granite" }, MEASURED, overrides).usesOwnPrice).toBe(true);
  });

  test("ceramic and porcelain floors share the published range", () => {
    expect(row("flooring", "ceramic").expected).toBe(row("flooring", "porcelain").expected);
  });

  test("lists every finish quality, still totalled when one item is unmeasured", () => {
    const options = compareOptions("quality", CONFIG, { floorAreaSqFt: 120, cabinetRunFt: 18 }, DEFAULT_ADJUSTMENTS, {});
    expect(options.map((option) => option.value)).toEqual([...QUALITY_TIERS]);
    expect(options.every((option) => option.expected !== null && option.missing.length === 1)).toBe(true);
  });
});

describe("withOption", () => {
  test("changes that one choice in a new object", () => {
    const next = withOption(CONFIG, "worktop", "marble");
    expect(next).toEqual({ ...CONFIG, worktop: "marble" });
    expect(CONFIG.worktop).toBe("quartz");
  });

  test("ignores a value that is not an option", () => {
    expect(withOption(CONFIG, "worktop", "gold")).toBe(CONFIG);
  });
});

test("isSameConfig compares every choice", () => {
  expect(isSameConfig(CONFIG, { ...CONFIG, extras: { ...CONFIG.extras } })).toBe(true);
  expect(isSameConfig(CONFIG, { ...CONFIG, extras: { ...CONFIG.extras, island: !CONFIG.extras.island } })).toBe(false);
  expect(isSameConfig(CONFIG, { ...CONFIG, quality: "luxury" })).toBe(false);
});

describe("nextOptionLetter", () => {
  test("gives the first letter not in use", () => {
    expect(nextOptionLetter([])).toBe("A");
    expect(nextOptionLetter([{ name: "A · Custom" }, { name: "B · Custom" }])).toBe("C");
  });

  test("reuses A once A is removed", () => {
    expect(nextOptionLetter([{ name: "B · Partial renovation" }])).toBe("A");
  });
});

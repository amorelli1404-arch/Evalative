import { describe, expect, test } from "vitest";
import { calculateKitchenEstimate } from "./estimate";
import { readKitchenPlan, writeKitchenPlan, type KitchenPlan } from "./planStorage";
import { DEFAULT_ADJUSTMENTS, EMPTY_ASSESSMENT, SCOPE_PRESETS } from "./presets";

function memoryStore() {
  const values = new Map<string, string>();
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => void values.set(key, value) };
}

const PLAN: KitchenPlan = {
  description: "Galley kitchen",
  assessment: { ...EMPTY_ASSESSMENT, cabinets: "worn" },
  measurements: { floorAreaSqFt: 120, cabinetRunFt: 18 },
  config: SCOPE_PRESETS.complete.config,
  stateCode: "CA",
  adjustments: { ...DEFAULT_ADJUSTMENTS, localLaborPercent: 20 },
  overrides: { sinkAndTap: { unitPrice: 0 } },
  ownValue: { isEdited: true, value: 500000 },
  afterValue: 540000,
  saved: [{ id: "a", name: "A", low: 1, expected: 2, high: 3, weeks: "4", valueAdded: null, roiPercent: null }],
};

describe("kitchen plan storage", () => {
  test("gives back the plan that was saved, for that property only", () => {
    const store = memoryStore();
    writeKitchenPlan(store, "a", JSON.stringify(PLAN));
    expect(readKitchenPlan(store, "a")).toEqual(PLAN);
    expect(readKitchenPlan(store, "b")).toBeNull();
    expect(readKitchenPlan(store, null)).toBeNull();
  });

  test("keeps the good parts of a damaged plan", () => {
    const store = memoryStore();
    writeKitchenPlan(store, null, JSON.stringify({ ...PLAN, config: { quality: "gold" }, stateCode: "ZZ", overrides: { unknownLine: { unitPrice: 3 } } }));
    const plan = readKitchenPlan(store, null);
    expect(plan?.config).toEqual(SCOPE_PRESETS.partial.config);
    expect(plan?.stateCode).toBeNull();
    expect(plan?.overrides).toEqual({});
    expect(plan?.measurements).toEqual(PLAN.measurements);
  });

  test("is null when storage is blocked or holds something else", () => {
    expect(readKitchenPlan({ getItem: () => { throw new Error("blocked"); }, setItem: () => undefined }, null)).toBeNull();
    expect(readKitchenPlan({ getItem: () => "{oops", setItem: () => undefined }, null)).toBeNull();
  });
});

describe("the user's own price", () => {
  const line = (unitPrice: number, localLaborPercent: number) =>
    calculateKitchenEstimate(PLAN.config, PLAN.measurements, { ...DEFAULT_ADJUSTMENTS, localLaborPercent }, { sinkAndTap: { unitPrice } })
      .lines.find((entry) => entry.id === "sinkAndTap");

  test("is not changed by the state labour level", () => {
    expect(line(900, 35)?.expected).toBe(line(900, 0)?.expected);
    expect(line(900, 35)?.expected).toBe(900);
  });

  test("can be zero", () => {
    expect(line(0, 0)?.expected).toBe(0);
    expect(line(0, 0)?.priceSource).toBe("override");
  });
});

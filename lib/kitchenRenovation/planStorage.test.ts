import { describe, expect, test } from "vitest";
import { calculateKitchenEstimate } from "./estimate";
import { hasPlanChoices, readKitchenPlan, writeAfterPhotoKind, writeKitchenPlan, type KitchenPlan } from "./planStorage";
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

describe("fields added later", () => {
  const FULL: KitchenPlan = {
    ...PLAN,
    targetBudget: 40000,
    look: "modern",
    colors: "white",
    afterPhotoKind: "inspiration",
    saved: [{ ...PLAN.saved[0], config: SCOPE_PRESETS.cosmetic.config }],
  };

  test("a plan saved before them loads with every old value and none of the new ones", () => {
    const store = memoryStore();
    writeKitchenPlan(store, "a", JSON.stringify(PLAN));
    const plan = readKitchenPlan(store, "a");
    expect(plan).toEqual(PLAN);
    expect(plan?.targetBudget).toBeUndefined();
    expect(plan?.saved[0].config).toBeUndefined();
  });

  test("they round trip, separately for each home", () => {
    const store = memoryStore();
    writeKitchenPlan(store, "local-a", JSON.stringify(FULL));
    writeKitchenPlan(store, "local-b", JSON.stringify({ ...FULL, targetBudget: 9000, look: "traditional" }));
    expect(readKitchenPlan(store, "local-a")).toEqual(FULL);
    expect(readKitchenPlan(store, "local-b")).toMatchObject({ targetBudget: 9000, look: "traditional" });
  });

  test("an invalid one is dropped without losing the plan", () => {
    const store = memoryStore();
    const damaged = { ...FULL, targetBudget: -5, look: "gothic", colors: 7, afterPhotoKind: "real", saved: [{ ...PLAN.saved[0], config: { quality: "gold" } }] };
    writeKitchenPlan(store, "a", JSON.stringify(damaged));
    expect(readKitchenPlan(store, "a")).toEqual(PLAN);
  });
});

describe("the kind of the second photo", () => {
  test("is added to the home's plan without changing it", () => {
    const store = memoryStore();
    writeKitchenPlan(store, "a", JSON.stringify(PLAN));
    expect(writeAfterPhotoKind(store, "a", "concept")).toBe(true);
    expect(readKitchenPlan(store, "a")).toEqual({ ...PLAN, afterPhotoKind: "concept" });
    expect(writeAfterPhotoKind(store, "a", undefined)).toBe(true);
    expect(readKitchenPlan(store, "a")).toEqual(PLAN);
  });

  test("on its own is not a plan the user has started", () => {
    const store = memoryStore();
    writeAfterPhotoKind(store, "a", "finished");
    expect(readKitchenPlan(store, "a")?.afterPhotoKind).toBe("finished");
    expect(hasPlanChoices(readKitchenPlan(store, "a"))).toBe(false);
    expect(hasPlanChoices(null)).toBe(false);
    expect(hasPlanChoices(PLAN)).toBe(true);
  });

  test("clearing it where there is no plan writes nothing", () => {
    const store = memoryStore();
    expect(writeAfterPhotoKind(store, "a", undefined)).toBe(true);
    expect(readKitchenPlan(store, "a")).toBeNull();
  });

  test("reports a refused write", () => {
    const blocked = { getItem: () => null, setItem: () => { throw new Error("full"); } };
    expect(writeAfterPhotoKind(blocked, "a", "finished")).toBe(false);
  });
});

describe("the user's own price", () => {
  const line = (unitPrice: number, localLaborPercent: number) =>
    calculateKitchenEstimate(PLAN.config, PLAN.measurements, { ...DEFAULT_ADJUSTMENTS, localLaborPercent }, { sinkAndTap: { unitPrice } })
      .lines.find((entry) => entry.id === "sinkAndTap");

  test("is not changed by the state labor level", () => {
    expect(line(900, 35)?.expected).toBe(line(900, 0)?.expected);
    expect(line(900, 35)?.expected).toBe(900);
  });

  test("can be zero", () => {
    expect(line(0, 0)?.expected).toBe(0);
    expect(line(0, 0)?.priceSource).toBe("override");
  });
});

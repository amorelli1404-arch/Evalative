import { describe, expect, test } from "vitest";
import { kitchenPlanKey, readAfterPhotoKind, writeAfterPhotoKind } from "./planStorage";

function memoryStore() {
  const values = new Map<string, string>();
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => void values.set(key, value) };
}

/** A record of the former kitchen planner. */
const PLAN = { description: "Galley kitchen", targetBudget: 40000, saved: [{ id: "a", low: 1 }] };

describe("the kind of the second photo", () => {
  test("is added to the property's record without changing the rest", () => {
    const store = memoryStore();
    store.setItem(kitchenPlanKey("a"), JSON.stringify(PLAN));
    expect(writeAfterPhotoKind(store, "a", "concept")).toBe(true);
    expect(JSON.parse(store.getItem(kitchenPlanKey("a")) ?? "")).toEqual({ ...PLAN, afterPhotoKind: "concept" });
    expect(writeAfterPhotoKind(store, "a", undefined)).toBe(true);
    expect(JSON.parse(store.getItem(kitchenPlanKey("a")) ?? "")).toEqual(PLAN);
  });

  test("is read for that property only, and an unknown one is left out", () => {
    const store = memoryStore();
    writeAfterPhotoKind(store, "a", "finished");
    store.setItem(kitchenPlanKey("c"), JSON.stringify({ afterPhotoKind: "real" }));
    expect(readAfterPhotoKind(store, "a")).toBe("finished");
    expect(readAfterPhotoKind(store, "b")).toBeUndefined();
    expect(readAfterPhotoKind(store, "c")).toBeUndefined();
  });

  test("clearing it where there is no record writes nothing", () => {
    const store = memoryStore();
    expect(writeAfterPhotoKind(store, "a", undefined)).toBe(true);
    expect(store.getItem(kitchenPlanKey("a"))).toBeNull();
  });

  test("reports a refused write, and reads blocked storage as not said", () => {
    const blocked = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("full"); } };
    expect(writeAfterPhotoKind(blocked, "a", "finished")).toBe(false);
    expect(readAfterPhotoKind(blocked, "a")).toBeUndefined();
  });
});

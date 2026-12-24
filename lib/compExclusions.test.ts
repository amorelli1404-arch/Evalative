import { describe, expect, test } from "vitest";
import { excludeComps, readExcludedComps, writeExcludedComps } from "./compExclusions";
import { SAMPLE_COMPS } from "./sampleData";

function memoryStore() {
  const values = new Map<string, string>();
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => void values.set(key, value) };
}

describe("excluded similar homes", () => {
  test("stay excluded by address when the list comes back in another order", () => {
    const store = memoryStore();
    const chosen = SAMPLE_COMPS.map((comp, i) => (i === 0 ? { ...comp, included: false } : comp));
    writeExcludedComps(store, "a", chosen);

    const reordered = [...SAMPLE_COMPS].reverse().map((comp, i) => ({ ...comp, id: `real-${i}` }));
    const restored = excludeComps(reordered, readExcludedComps(store, "a"));

    expect(restored.filter((comp) => !comp.included).map((comp) => comp.addressLabel)).toEqual([SAMPLE_COMPS[0].addressLabel]);
  });

  test("belong to one property only", () => {
    const store = memoryStore();
    writeExcludedComps(store, "a", SAMPLE_COMPS.map((comp) => ({ ...comp, included: false })));
    expect(readExcludedComps(store, "b")).toEqual([]);
    expect(readExcludedComps(store, null)).toEqual([]);
  });

  test("read as none when storage is blocked or damaged", () => {
    const blocked = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };
    expect(readExcludedComps(blocked, null)).toEqual([]);
    expect(writeExcludedComps(blocked, null, SAMPLE_COMPS)).toBe(false);
    expect(readExcludedComps({ getItem: () => "{oops", setItem: () => undefined }, null)).toEqual([]);
  });
});

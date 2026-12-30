import { expect, it, vi } from "vitest";
import { groupBy } from "./groupBy";
import { remember } from "./remember";

it("works each answer out once, and tells different questions apart", () => {
  const work = vi.fn((day: string, days: number) => `${day} less ${days}`);
  const asked = remember(work);
  expect([asked("2026-12-29", 1), asked("2026-12-29", 1), asked("2026-12-2", 91)]).toEqual(["2026-12-29 less 1", "2026-12-29 less 1", "2026-12-2 less 91"]);
  expect(work).toHaveBeenCalledTimes(2);
});

it("groups in the order of the list, and an item under the same key twice counts once", () => {
  const groups = groupBy([{ id: 1, at: ["a", "b"] }, { id: 2, at: ["b", "b"] }, { id: 3, at: [] }], ({ at }) => at);
  expect(Array.from(groups, ([key, items]) => [key, items.map(({ id }) => id)])).toEqual([["a", [1]], ["b", [1, 2]]]);
});

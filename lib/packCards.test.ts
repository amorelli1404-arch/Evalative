import { describe, expect, test } from "vitest";
import { packCards } from "./packCards";

const half = (height: number) => ({ isWide: false, height });
const wide = (height: number) => ({ isWide: true, height });

describe("packCards", () => {
  test("puts each card under the one before it in its own column", () => {
    const places = packCards([half(100), half(300), half(50), half(50)], 0, 10);
    expect(places).toEqual([
      { column: 1, rowStart: 1, rowSpan: 10 },
      { column: 2, rowStart: 1, rowSpan: 30 },
      { column: 1, rowStart: 11, rowSpan: 5 },
      { column: 2, rowStart: 31, rowSpan: 5 },
    ]);
  });

  test("starts a full-width card under the longer column and begins again on the left", () => {
    const places = packCards([half(100), half(200), wide(40), half(10)], 0, 10);
    expect(places[2]).toEqual({ column: 1, rowStart: 21, rowSpan: 4 });
    expect(places[3]).toEqual({ column: 1, rowStart: 25, rowSpan: 1 });
  });

  test("keeps the gap under every card and rounds up, so cards never touch", () => {
    expect(packCards([half(101)], 16, 4)[0].rowSpan).toBe(30);
  });

  test("a card growing moves only the cards under it, never into the other column", () => {
    const before = packCards([half(100), half(100), half(100)], 0, 10);
    const after = packCards([half(100), half(500), half(100)], 0, 10);
    expect(after.map((place) => place.column)).toEqual(before.map((place) => place.column));
    expect(after[2]).toEqual(before[2]);
  });

  test("has nothing to place for no cards, and always gives a card a row", () => {
    expect(packCards([], 16, 4)).toEqual([]);
    expect(packCards([half(0)], 0, 4)[0].rowSpan).toBe(1);
  });
});

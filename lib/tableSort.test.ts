import { describe, expect, test } from "vitest";
import { compareSortValues, nextSortState, sortRows } from "./tableSort";

interface Row {
  id: string;
  miles: number | null;
  address?: string | null;
}

const row = (id: string, miles: number | null, address?: string | null): Row => ({ id, miles, address });
const ids = (rows: Row[]) => rows.map((r) => r.id);

describe("compareSortValues", () => {
  test("orders numbers by size when ascending", () => {
    // Arrange
    const values = [3, 1, 2];

    // Act
    const sorted = [...values].sort((a, b) => compareSortValues(a, b, "ascending"));

    // Assert
    expect(sorted).toEqual([1, 2, 3]);
  });

  test("reverses the order of present values when descending", () => {
    const values = [3, 1, 2];

    const sorted = [...values].sort((a, b) => compareSortValues(a, b, "descending"));

    expect(sorted).toEqual([3, 2, 1]);
  });

  test("puts a missing value after a present one in both directions", () => {
    const present = 5;

    const ascending = compareSortValues(null, present, "ascending");
    const descending = compareSortValues(null, present, "descending");

    expect(ascending).toBeGreaterThan(0);
    expect(descending).toBeGreaterThan(0);
    expect(compareSortValues(present, null, "ascending")).toBeLessThan(0);
    expect(compareSortValues(present, null, "descending")).toBeLessThan(0);
  });

  test("treats undefined, NaN and blank text as missing, and zero as a real value", () => {
    const zero = 0;

    const results = [undefined, Number.NaN, "", "   "].map((missing) => compareSortValues(missing, zero));

    expect(results.every((result) => result > 0)).toBe(true);
    expect(compareSortValues(zero, 1)).toBeLessThan(0);
  });

  test("treats two missing values as equal", () => {
    const result = compareSortValues(null, undefined, "descending");

    expect(result).toBe(0);
  });

  test("orders text without regard to case and reads digits as numbers", () => {
    const addresses = ["10 Elm St", "9 elm st", "9 Birch Ave"];

    const sorted = [...addresses].sort((a, b) => compareSortValues(a, b));

    expect(sorted).toEqual(["9 Birch Ave", "9 elm st", "10 Elm St"]);
  });
});

describe("sortRows", () => {
  test("sorts ascending by the chosen value", () => {
    const rows = [row("far", 2.5), row("near", 0.2), row("mid", 1)];

    const sorted = sortRows(rows, (r) => r.miles, "ascending");

    expect(ids(sorted)).toEqual(["near", "mid", "far"]);
  });

  test("keeps rows with no value last when ascending and when descending", () => {
    const rows = [row("unknown-1", null), row("far", 2.5), row("unknown-2", null), row("near", 0.2)];

    const ascending = sortRows(rows, (r) => r.miles, "ascending");
    const descending = sortRows(rows, (r) => r.miles, "descending");

    expect(ids(ascending)).toEqual(["near", "far", "unknown-1", "unknown-2"]);
    expect(ids(descending)).toEqual(["far", "near", "unknown-1", "unknown-2"]);
  });

  test("keeps the original order of rows with equal values in both directions", () => {
    const rows = [row("a", 1), row("b", 1), row("c", 0.5), row("d", 1)];

    const ascending = sortRows(rows, (r) => r.miles, "ascending");
    const descending = sortRows(rows, (r) => r.miles, "descending");

    expect(ids(ascending)).toEqual(["c", "a", "b", "d"]);
    expect(ids(descending)).toEqual(["a", "b", "d", "c"]);
  });

  test("returns a new array and leaves the input untouched", () => {
    const rows = [row("far", 2.5), row("near", 0.2)];
    const before = [...rows];

    const sorted = sortRows(rows, (r) => r.miles);

    expect(sorted).not.toBe(rows);
    expect(rows).toEqual(before);
  });

  test("sorts by text values", () => {
    const rows = [row("z", 1, "Zinnia Ct"), row("none", 1, null), row("a", 1, "Aster Ln")];

    const sorted = sortRows(rows, (r) => r.address, "ascending");

    expect(ids(sorted)).toEqual(["a", "z", "none"]);
  });

  test("returns an empty array for no rows", () => {
    const sorted = sortRows<Row>([], (r) => r.miles);

    expect(sorted).toEqual([]);
  });
});

describe("nextSortState", () => {
  test("starts a newly chosen column in the first direction", () => {
    const current = { key: "price", direction: "descending" } as const;

    const next = nextSortState(current, "distance");

    expect(next).toEqual({ key: "distance", direction: "ascending" });
  });

  test("flips the direction when the sorted column is chosen again", () => {
    const current = { key: "distance", direction: "ascending" } as const;

    const flipped = nextSortState(current, "distance");
    const flippedBack = nextSortState(flipped, "distance");

    expect(flipped).toEqual({ key: "distance", direction: "descending" });
    expect(flippedBack).toEqual({ key: "distance", direction: "ascending" });
  });

  test("starts from nothing in the direction the column asks for", () => {
    const next = nextSortState(null, "similarity", "descending");

    expect(next).toEqual({ key: "similarity", direction: "descending" });
  });
});

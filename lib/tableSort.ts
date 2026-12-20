/**
 * lib/tableSort.ts
 *
 * Sorting for the workspace's tables. One rule everywhere: a row with no
 * value for the sorted column goes to the bottom whichever way the column
 * is sorted, so a missing figure is never read as the smallest (or the
 * largest) one. This is the same null-last idea as rankProperties in
 * lib/propertyComparison.ts, made reusable for any column.
 *
 * Sorting is stable (rows with equal values keep the order they came in)
 * and never changes the array it is given.
 */

export type SortDirection = "ascending" | "descending";

/** What a column sorts by. null, undefined, NaN and an empty string all mean "no value". */
export type SortValue = number | string | null | undefined;

export interface SortState {
  /** The key of the sorted column. */
  key: string;
  direction: SortDirection;
}

const TEXT_ORDER = new Intl.Collator("en-US", { numeric: true, sensitivity: "base" });

function isMissing(value: SortValue): value is null | undefined {
  if (value === null || value === undefined) return true;
  if (typeof value === "number") return Number.isNaN(value);
  return value.trim() === "";
}

/** Ascending order of two present values: numbers by size, text alphabetically ("9 Elm" before "10 Elm"). */
function compareAscending(a: number | string, b: number | string): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return TEXT_ORDER.compare(String(a), String(b));
}

/**
 * Orders two values for Array.prototype.sort. A missing value sorts after
 * a present one in both directions; two missing values are equal.
 */
export function compareSortValues(a: SortValue, b: SortValue, direction: SortDirection = "ascending"): number {
  const isAMissing = isMissing(a);
  const isBMissing = isMissing(b);
  if (isAMissing && isBMissing) return 0;
  if (isAMissing) return 1;
  if (isBMissing) return -1;
  const order = compareAscending(a, b);
  return direction === "ascending" ? order : -order;
}

/** A sorted copy of `rows`. Rows with equal or missing values keep their original order. */
export function sortRows<Row>(rows: readonly Row[], getValue: (row: Row) => SortValue, direction: SortDirection = "ascending"): Row[] {
  return rows
    .map((row, index) => ({ row, index, value: getValue(row) }))
    .sort((a, b) => compareSortValues(a.value, b.value, direction) || a.index - b.index)
    .map((entry) => entry.row);
}

/**
 * The sort after a column header is activated: the same column flips its
 * direction, a different column starts in `firstDirection`.
 */
export function nextSortState(current: SortState | null, key: string, firstDirection: SortDirection = "ascending"): SortState {
  if (current === null || current.key !== key) return { key, direction: firstDirection };
  return { key, direction: current.direction === "ascending" ? "descending" : "ascending" };
}

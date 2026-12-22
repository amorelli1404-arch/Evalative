/** lib/pathRows.ts: the ten-year chart as a short table, for people who would rather read the figures. */

import type { ValuePath } from "./valuePath";

export const TABLE_YEARS: readonly number[] = [0, 1, 3, 5, 10];

export interface PathRow {
  year: number;
  label: string;
  value: number;
  /** Null when what is owed is not known. */
  equity: number | null;
  /** Added up since today. Null when the rent or the costs are not known. */
  cashFlow: number | null;
}

export function pathRows(path: ValuePath, years: readonly number[] = TABLE_YEARS): PathRow[] {
  return years.flatMap((year) => {
    const index = path.years.indexOf(year);
    if (index < 0) return [];
    return [{ year, label: year === 0 ? "Today" : `Year ${year}`, value: path.value[index], equity: path.equity?.[index] ?? null, cashFlow: path.cashFlow?.[index] ?? null }];
  });
}

/**
 * lib/demo/demoMath.ts
 *
 * Small pure number helpers shared by the demo builders.
 */

const PERCENT = 100;
const MONTHS_PER_YEAR = 12;
const MS_PER_DAY = 86400000;
const DAYS_PER_MONTH = 365.25 / MONTHS_PER_YEAR;

/** Rounds to the nearest multiple of `step` (e.g. 25 for rents, 1000 for prices). */
export function roundTo(value: number, step: number): number {
  if (step <= 0) return value;
  return Math.round(value / step) * step;
}

/** Rounds to a fixed number of decimal places. */
export function roundDecimals(value: number, places: number): number {
  const factor = Math.pow(10, places);
  return Math.round(value * factor) / factor;
}

/** Median of a list; null when it is empty. */
export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Percentage change from `from` to `to`; null when `from` is not positive. */
export function percentChange(from: number, to: number): number | null {
  if (!(from > 0)) return null;
  return ((to - from) / from) * PERCENT;
}

/** Compound annual growth (%) between two index values `years` apart. */
export function annualisedPercent(from: number, to: number, years: number): number | null {
  if (!(from > 0) || !(to > 0) || !(years > 0)) return null;
  return (Math.pow(to / from, 1 / years) - 1) * PERCENT;
}

/** Whole and part months between two ISO dates (0 when `to` is not after `from` or either is invalid). */
export function monthsBetween(fromIso: string, toIso: string): number {
  const from = Date.parse(fromIso);
  const to = Date.parse(toIso);
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) return 0;
  return (to - from) / MS_PER_DAY / DAYS_PER_MONTH;
}

/** Builds an index series from period-on-period % changes, starting at `base`. */
export function compoundIndex(base: number, changesPercent: readonly number[]): number[] {
  return changesPercent.reduce<number[]>(
    (series, change) => series.concat(roundDecimals(series[series.length - 1] * (1 + change / PERCENT), 2)),
    [base],
  );
}

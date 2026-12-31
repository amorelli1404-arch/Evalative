/** components/dashboard/performance/performanceText.ts: how the figures of the page Agency performance are said. */

import type { Measured } from "../../../lib/agencyResults";
import { MIN_SAMPLE } from "../../../lib/marketRecords";
import { daysText } from "../listings/listingText";
import { formatCurrency } from "../ui";

export type Unit = "days" | "percent" | "dollars";

export const countText = (count: number): string => count.toLocaleString("en-US");
export const some = (count: number, one: string, many: string): string => `${countText(count)} ${count === 1 ? one : many}`;
export const listingsText = (count: number): string => some(count, "listing", "listings");
export const shareText = (percent: number): string => `${Math.round(percent)}%`;

export function valueText(value: number, unit: Unit): string {
  if (unit === "days") return daysText(value);
  return unit === "percent" ? `${value.toFixed(1)}%` : formatCurrency(value);
}

/** The median, or why there is none. Never a zero. */
export function medianText({ median, counted }: Measured, unit: Unit): string {
  if (median !== null) return valueText(median, unit);
  return counted.length === 0 ? "None to measure" : `Too few: ${counted.length}`;
}

/** "Median of 7 listings, average 45 days" */
export function sampleText({ average, counted }: Measured, unit: Unit): string {
  if (average === null) return `A median needs ${MIN_SAMPLE} listings`;
  return `Median of ${listingsText(counted.length)}, average ${valueText(unit === "days" ? Math.round(average) : average, unit)}`;
}

export const notCounted = (count: number): string => (count === 0 ? "" : `${countText(count)} not counted`);

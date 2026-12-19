/**
 * lib/demo/demoPriceIndex.ts
 *
 * Illustrative house-price index series for the sample property's area.
 * One quarterly series feeds both the Local market price trend and the
 * valuation report's metro trend, so the two tabs cannot disagree. These
 * are invented shapes, not FHFA figures, and every attribution says so.
 */

import { annualisedPercent, compoundIndex, percentChange, roundDecimals } from "./demoMath";
import { DEMO_ATTRIBUTION_PREFIX } from "./mode";

export const DEMO_PRICE_INDEX_ATTRIBUTION = `${DEMO_ATTRIBUTION_PREFIX} — illustrative price index for the sample property, not published index figures.`;

const INDEX_BASE = 100;
const QUARTERS_PER_YEAR = 4;
const FIVE_YEARS = 5;
const PERCENT_DECIMALS = 2;

/** Quarter-on-quarter change (%) for the 20 quarters after the first point. */
const METRO_QUARTERLY_CHANGE_PERCENT: readonly number[] = [
  1.6, 1.9, 1.4, 1.2, 0.9, 0.4, 0.2, 0.5, 0.8, 1.0, 0.9, 0.7, 0.9, 1.1, 1.0, 0.8, 1.0, 1.1, 0.9, 1.1,
];

const METRO_QUARTER_ENDS: readonly string[] = [
  "2021-09-30", "2021-12-31", "2022-03-31", "2022-06-30", "2022-09-30", "2022-12-31", "2023-03-31",
  "2023-06-30", "2023-09-30", "2023-12-31", "2024-03-31", "2024-06-30", "2024-09-30", "2024-12-31",
  "2025-03-31", "2025-06-30", "2025-09-30", "2025-12-31", "2026-03-31", "2026-06-30", "2026-09-30",
];

/** Year-on-year change (%) for the 6 years after the first point. */
const NEIGHBOURHOOD_ANNUAL_CHANGE_PERCENT: readonly number[] = [6.8, 7.4, 2.1, 3.6, 4.4, 4.6];
const NEIGHBOURHOOD_YEAR_ENDS: readonly string[] = [
  "2019-12-31", "2020-12-31", "2021-12-31", "2022-12-31", "2023-12-31", "2024-12-31", "2025-12-31",
];

export interface DemoIndexPoint {
  period_end: string;
  index_value: number;
}

export interface DemoTrendSeries {
  geography: string;
  points: DemoIndexPoint[];
  yoy_change_pct: number | null;
  annualized_5yr_pct: number | null;
}

function toPoints(periodEnds: readonly string[], changes: readonly number[]): DemoIndexPoint[] {
  const values = compoundIndex(INDEX_BASE, changes);
  return periodEnds.map((period_end, i) => ({ period_end, index_value: values[i] }));
}

function rounded(value: number | null): number | null {
  return value === null ? null : roundDecimals(value, PERCENT_DECIMALS);
}

function summarise(geography: string, points: DemoIndexPoint[], periodsPerYear: number): DemoTrendSeries {
  const last = points[points.length - 1];
  const yearAgo = points[points.length - 1 - periodsPerYear];
  const fiveYearsAgo = points[points.length - 1 - periodsPerYear * FIVE_YEARS];
  return {
    geography,
    points,
    yoy_change_pct: yearAgo ? rounded(percentChange(yearAgo.index_value, last.index_value)) : null,
    annualized_5yr_pct: fiveYearsAgo ? rounded(annualisedPercent(fiveYearsAgo.index_value, last.index_value, FIVE_YEARS)) : null,
  };
}

/** Quarterly metro-level series: 21 points, five years of history. */
export function buildDemoMetroTrend(): DemoTrendSeries {
  return summarise("metro", toPoints(METRO_QUARTER_ENDS, METRO_QUARTERLY_CHANGE_PERCENT), QUARTERS_PER_YEAR);
}

/** Annual neighbourhood-level series: 7 points. */
export function buildDemoNeighbourhoodTrend(): DemoTrendSeries {
  return summarise("tract", toPoints(NEIGHBOURHOOD_YEAR_ENDS, NEIGHBOURHOOD_ANNUAL_CHANGE_PERCENT), 1);
}

/** The demo area's yearly price growth (%), used to bring older listings to today's market. */
export function demoAnnualPriceGrowthPercent(): number {
  return buildDemoMetroTrend().yoy_change_pct ?? 0;
}

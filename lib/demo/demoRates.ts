/**
 * lib/demo/demoRates.ts
 *
 * The two national series the demo reuses from a captured backend response
 * (lib/api/__fixtures__/valuation-report.austin-78704.json): weekly 30-year
 * mortgage rates and the construction cost multiplier. They are national,
 * so they fit the sample property; they are a capture, not live, and the
 * attribution says so. Nothing location-specific is taken from that file.
 */

import type { ValuationReport } from "../api/client";
import captured from "../api/__fixtures__/valuation-report.austin-78704.json";
import { roundDecimals } from "./demoMath";
import { DEMO_ATTRIBUTION_PREFIX } from "./mode";

type DemoMortgageRates = NonNullable<ValuationReport["mortgage_rates"]>;
type DemoConstructionCosts = NonNullable<ValuationReport["construction_costs"]>;

const RATE_DECIMALS = 3;
const WEEKS_IN_30_DAYS = 4;

export const DEMO_MORTGAGE_RATE_ATTRIBUTION = `${DEMO_ATTRIBUTION_PREFIX} — national weekly mortgage rate series (Freddie Mac Primary Mortgage Market Survey) captured December 2026, not live.`;
export const DEMO_CONSTRUCTION_COST_ATTRIBUTION = `${DEMO_ATTRIBUTION_PREFIX} — national construction cost series (U.S. Bureau of Labor Statistics via FRED) captured December 2026, not live.`;
export const DEMO_RATE_TYPE = "30yr_fixed";

/** Weekly 30-year fixed rates, oldest first. Returns a fresh object on every call. */
export function buildDemoMortgageRates(): DemoMortgageRates {
  const source = captured.mortgage_rates;
  return {
    points: source.points.map((point) => ({ week_ending: point.week_ending, rate_percent: Number(point.rate_percent) })),
    current_rate_percent: Number(source.current_rate_percent),
    change_52w_pct_points: Number(source.change_52w_pct_points),
    attribution: DEMO_MORTGAGE_RATE_ATTRIBUTION,
  };
}

export function buildDemoConstructionCosts(): DemoConstructionCosts {
  const source = captured.construction_costs;
  return {
    cost_multiplier_vs_2024: Number(source.cost_multiplier_vs_2024),
    materials_as_of: source.materials_as_of,
    labor_as_of: source.labor_as_of,
    attribution: DEMO_CONSTRUCTION_COST_ATTRIBUTION,
  };
}

export interface DemoRateSnapshot {
  rate_type: string;
  current_rate_percent: number;
  current_as_of: string | null;
  rate_30_days_ago_percent: number | null;
  change_30_days_percent: number | null;
}

/** The latest rate and its move over about 30 days, read from the same series. */
export function buildDemoRateSnapshot(): DemoRateSnapshot {
  const rates = buildDemoMortgageRates();
  const last = rates.points.length > 0 ? rates.points[rates.points.length - 1] : null;
  const earlierIndex = rates.points.length - 1 - WEEKS_IN_30_DAYS;
  const earlier = earlierIndex >= 0 ? rates.points[earlierIndex] : null;
  return {
    rate_type: DEMO_RATE_TYPE,
    current_rate_percent: rates.current_rate_percent,
    current_as_of: last ? last.week_ending : null,
    rate_30_days_ago_percent: earlier ? earlier.rate_percent : null,
    change_30_days_percent: earlier ? roundDecimals(rates.current_rate_percent - earlier.rate_percent, RATE_DECIMALS) : null,
  };
}

/** The demo current 30-year fixed rate (%), the rate the demo investment metrics use. */
export const DEMO_CURRENT_MORTGAGE_RATE_PERCENT = Number(captured.mortgage_rates.current_rate_percent);

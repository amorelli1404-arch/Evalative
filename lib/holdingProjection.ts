/**
 * lib/holdingProjection.ts
 *
 * The investment scenario, year by year. calculateInvestmentScenario answers
 * "where do I stand at the end of the holding period?"; this asks it the same
 * question for every year on the way there, so a chart can show the position
 * building up. It adds no formulas of its own -- each point IS that scenario
 * with the holding period shortened -- so the last point always equals the
 * figures reported everywhere else in the app.
 */

import { calculateInvestmentScenario, type InvestmentScenarioInputs } from "./premiumTypes";

export interface HoldingYearPoint {
  /** Years since purchase. 0 is the day of purchase. */
  year: number;
  propertyValue: number;
  loanBalance: number;
  equity: number;
  /** Rental cash flow collected so far (negative when the property costs money to hold). */
  cumulativeCashFlow: number;
  /** Net profit if sold at this point: sale proceeds after costs, plus cash flow so far, minus cash invested. */
  netIfSold: number;
}

/** Far past any real plan; stops a stray huge figure from building an endless chart. */
const MAX_PROJECTED_YEARS = 100;

function holdingYearMarks(requestedYears: number): number[] {
  const holdingYears = Math.min(requestedYears, MAX_PROJECTED_YEARS);
  if (!Number.isFinite(requestedYears) || holdingYears <= 0) return [0];
  const wholeYears = Array.from({ length: Math.floor(holdingYears) + 1 }, (_, year) => year);
  return Number.isInteger(holdingYears) ? wholeYears : [...wholeYears, holdingYears];
}

export function projectHolding(inputs: InvestmentScenarioInputs): HoldingYearPoint[] {
  return holdingYearMarks(inputs.holdingYears).map((year) => {
    const atYear = calculateInvestmentScenario({ ...inputs, holdingYears: year });
    return {
      year,
      propertyValue: atYear.projectedValueAtExit,
      loanBalance: atYear.remainingLoanBalanceAtExit,
      equity: atYear.totalEquityAtExit,
      cumulativeCashFlow: atYear.cumulativeCashFlow,
      netIfSold: atYear.netProfit,
    };
  });
}

/** The first projected year in which selling would at least return the cash put in; null if none does. */
export function breakEvenSaleYear(points: HoldingYearPoint[]): number | null {
  const first = points.find((point) => point.netIfSold >= 0);
  return first ? first.year : null;
}

const MAX_BREAK_EVEN_YEARS = 40;

/**
 * The first year AFTER the holding period in which selling would return the
 * cash put in, for a plan that has not got there by its end. Null when no
 * year up to `maxYears` does.
 */
export function breakEvenSaleYearBeyondHold(inputs: InvestmentScenarioInputs, maxYears: number = MAX_BREAK_EVEN_YEARS): number | null {
  const later = projectHolding({ ...inputs, holdingYears: maxYears }).filter((point) => point.year > inputs.holdingYears);
  return breakEvenSaleYear(later);
}

// ---------------------------------------------------------------------------
// Series for charts
//
// Selections over projectHolding's points, one value per year. Nothing is
// recalculated: each series is a column of the projection.
// ---------------------------------------------------------------------------

export type HoldingMetric = "propertyValue" | "loanBalance" | "equity" | "cumulativeCashFlow" | "netIfSold";

/** One metric across the projection, in year order. */
export function holdingMetricSeries(points: readonly HoldingYearPoint[], metric: HoldingMetric): number[] {
  return points.map((point) => point[metric]);
}

/** The years of a projection, for the x axis. */
export function projectionYears(points: readonly HoldingYearPoint[]): number[] {
  return points.map((point) => point.year);
}

export type HoldingView = "net_if_sold" | "cash_flow" | "equity" | "value_and_loan";

export const HOLDING_VIEWS: readonly HoldingView[] = ["net_if_sold", "cash_flow", "equity", "value_and_loan"];

/** A projection with the name it is drawn under, e.g. one per scenario case. */
export interface NamedProjection {
  key: string;
  points: readonly HoldingYearPoint[];
}

export interface HoldingSeries {
  /** For the first three views, the projection's key; for "value_and_loan", "propertyValue" or "loanBalance". */
  key: string;
  metric: HoldingMetric;
  values: number[];
}

const VIEW_METRIC: Record<Exclude<HoldingView, "value_and_loan">, HoldingMetric> = {
  net_if_sold: "netIfSold",
  cash_flow: "cumulativeCashFlow",
  equity: "equity",
};

/**
 * The lines a holding-period chart draws for a view. "net_if_sold",
 * "cash_flow" and "equity" give one line per projection passed in (the
 * scenario cases). "value_and_loan" gives two lines for the first projection
 * only -- its value and its loan balance, the gap between them being equity.
 * Empty when there are no projections.
 */
export function holdingSeries(view: HoldingView, projections: readonly NamedProjection[]): HoldingSeries[] {
  if (projections.length === 0) return [];
  if (view === "value_and_loan") {
    const { points } = projections[0];
    return (["propertyValue", "loanBalance"] as const).map((metric) => ({ key: metric, metric, values: holdingMetricSeries(points, metric) }));
  }
  const metric = VIEW_METRIC[view];
  return projections.map((projection) => ({ key: projection.key, metric, values: holdingMetricSeries(projection.points, metric) }));
}

/** Whether a view can go below zero, so the chart should draw a zero line. */
export function holdingViewCrossesZero(view: HoldingView): boolean {
  return view === "net_if_sold" || view === "cash_flow";
}

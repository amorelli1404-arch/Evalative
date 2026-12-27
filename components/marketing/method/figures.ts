import { TAPES } from "../../../lib/calcTape";
import { SAMPLES } from "../../../lib/marketingSamples";
import { DEFAULT_ASSUMPTIONS as A, rentVsBuyBreakdown, toCapitalInputs } from "../../../lib/premiumTypes";

/**
 * components/marketing/method/figures.ts
 *
 * What the sheet of "How it works" on /about shows for each step: the sample home, the
 * rent-or-buy calculation, and the answer. Nothing is typed in here. The
 * rows come from the demo's own inputs and formulas (lib/), so the lines of
 * the calculation add up to the figure below them.
 */

export type Row = [label: string, value: string];

const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

/** What one tells about the home and the plans. */
export const HOME_ROWS: Row[] = [
  ["Home value", usd(A.homeValue)],
  ["Living area", `${A.livingAreaSqft.toLocaleString("en-US")} sq ft`],
  ["Monthly rent", usd(A.monthlyRent)],
  ["Mortgage rate", `${A.interestRatePercent}%`],
  ["Time in the home", `${A.holdingYears} years`],
];

const lines = TAPES.rent_vs_buy;
const result = lines[lines.length - 1];

/** The calculation, line by line, and what it comes to. */
export const SUM_ROWS: Row[] = lines.slice(0, -1).map((l) => [l.label, `${l.op}${l.figure}`]);
export const SUM_RESULT: Row = [result.label, SAMPLES.rent_vs_buy.number];

/** The answer: which of the two costs less, and by how much. */
export const ANSWER = SAMPLES.rent_vs_buy.verdict;
export const ANSWER_FIGURE = SAMPLES.rent_vs_buy.number.replace("+", "");
/** The rent, less what the money kept by renting would earn: the dashboard counts it the same way. */
const costs = rentVsBuyBreakdown(toCapitalInputs(A));
const renting = Math.round(costs.netRentCost);
const buying = Math.round(costs.totalBuyCost);
export const ANSWER_ROWS: Row[] = [
  ["Cost of renting, minus the earnings", usd(renting)],
  ["Cost of buying", usd(buying)],
];
/** How long the cheaper one is beside the dearer one, 0 to 1. */
export const ANSWER_SHARE = Math.min(renting, buying) / Math.max(renting, buying);

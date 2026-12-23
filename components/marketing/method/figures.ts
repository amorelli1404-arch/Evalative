import { TAPES } from "../../../lib/calcTape";
import { SAMPLES } from "../../../lib/marketingSamples";
import { DEFAULT_ASSUMPTIONS as A } from "../../../lib/premiumTypes";

/**
 * components/marketing/method/figures.ts
 *
 * What the sheet of chapter 04 shows for each built step: the sample home,
 * the rent-or-buy calculation, and the score. Nothing is typed in here. The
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

/** The score, and what the demo's formula makes it from: how far the two costs lie apart (calculateRentVsBuy). */
export const CONFIDENCE = SAMPLES.rent_vs_buy.confidence;
const renting = A.monthlyRent * 12 * A.holdingYears;
const buying = renting - result.value;
export const SCORE_ROWS: Row[] = [
  ["Cost of renting", usd(renting)],
  ["Cost of buying", usd(buying)],
  ["The gap between them", `${Math.round((result.value / Math.max(renting, buying)) * 100)}%`],
];

/**
 * lib/salePrice.ts
 *
 * Selling price and appreciation are the same assumption said two ways. The
 * model keeps only the yearly appreciation, so a selling price typed by the
 * user is turned into the rate that reaches it. This file holds that
 * conversion, the price at which a sale neither gains nor loses, and the
 * span of the sliders beside those figures.
 */

import type { InvestmentScenarioOutput } from "./premiumTypes";

const isPositive = (value: number): boolean => Number.isFinite(value) && value > 0;

/** The yearly appreciation (%) that takes the purchase price to the sale price. Not rounded, so the price comes back exactly. */
export function appreciationForSalePrice(purchasePrice: number, salePrice: number, holdingYears: number): number | null {
  if (!isPositive(purchasePrice) || !isPositive(salePrice) || !isPositive(holdingYears)) return null;
  return (Math.pow(salePrice / purchasePrice, 1 / holdingYears) - 1) * 100;
}

/**
 * The sale price that leaves a net profit of zero at the end of the hold,
 * after selling costs, the loan and the cash flow so far. Zero when rent has
 * already returned everything; null when selling costs take the whole price.
 */
export function breakEvenSalePrice(
  output: Pick<InvestmentScenarioOutput, "remainingLoanBalanceAtExit" | "totalCashInvested" | "cumulativeCashFlow">,
  sellingCostPercent: number,
): number | null {
  const shareKept = 1 - sellingCostPercent / 100;
  if (!isPositive(shareKept)) return null;
  const toRecover = output.remainingLoanBalanceAtExit + output.totalCashInvested - output.cumulativeCashFlow;
  return Math.max(0, toRecover / shareKept);
}

export interface NumberRange {
  min: number;
  max: number;
}

/** The whole-dollar sale prices whose appreciation rate stays inside `rateLimits`. */
export function salePriceLimits(purchasePrice: number, holdingYears: number, rateLimits: NumberRange): NumberRange | null {
  if (!isPositive(purchasePrice) || !isPositive(holdingYears)) return null;
  const priceAt = (rate: number) => purchasePrice * Math.pow(1 + rate / 100, holdingYears);
  return { min: Math.ceil(priceAt(rateLimits.min)), max: Math.floor(priceAt(rateLimits.max)) };
}

/** Growth rates the selling-price slider spans. The number box beside it takes any price the model allows. */
const SLIDER_RATES: NumberRange = { min: -5, max: 8 };
/** The slider moves in the round power of ten nearest a hundredth of its span or below. */
const SLIDER_STEP_DIGITS = 2;

/** Round ends and a round step for the selling-price slider; null without a price or a holding period. */
export function salePriceSlider(purchasePrice: number, holdingYears: number): (NumberRange & { step: number }) | null {
  const limits = salePriceLimits(purchasePrice, holdingYears, SLIDER_RATES);
  if (limits === null || limits.max <= limits.min) return null;
  const step = Math.max(1, 10 ** (Math.floor(Math.log10(limits.max - limits.min)) - SLIDER_STEP_DIGITS));
  return { min: Math.ceil(limits.min / step) * step, max: Math.floor(limits.max / step) * step, step };
}

/** A sale price the user chose, with the rate last worked out for it. */
export interface SalePriceTarget {
  salePrice: number;
  rate: number;
}

export type SalePriceStep =
  | { kind: "keep" }
  | { kind: "release" }
  | { kind: "out_of_range" }
  | { kind: "solve"; target: SalePriceTarget };

/** The chosen price with its rate, or null when no rate inside the limits reaches it. */
export function solveSalePrice(salePrice: number, purchasePrice: number, holdingYears: number, rateLimits: NumberRange): SalePriceTarget | null {
  const rate = appreciationForSalePrice(purchasePrice, salePrice, holdingYears);
  return rate === null || rate < rateLimits.min || rate > rateLimits.max ? null : { salePrice, rate };
}

/**
 * What to do with a chosen sale price now that the figures may have changed.
 * A rate other than the one last solved means someone set appreciation
 * directly, so the price is released. Otherwise the same inputs always solve
 * to the same rate, so applying a "solve" is followed by "keep".
 */
export function followSalePrice(
  target: SalePriceTarget,
  now: { purchasePrice: number; holdingYears: number; appreciationPercent: number },
  rateLimits: NumberRange,
): SalePriceStep {
  if (now.appreciationPercent !== target.rate) return { kind: "release" };
  const solved = solveSalePrice(target.salePrice, now.purchasePrice, now.holdingYears, rateLimits);
  if (solved === null) return { kind: "out_of_range" };
  return solved.rate === target.rate ? { kind: "keep" } : { kind: "solve", target: solved };
}

export interface SliderSpec {
  /** Share of the value covered on each side of it. */
  spread: number;
  step: number;
  /** The least distance between the ends, so a value of zero still leaves room to move. */
  minSpan: number;
}

/** Round slider ends around a value, never below zero and never closer than `minSpan`. */
export function sliderRange(value: number, { spread, step, minSpan }: SliderSpec): NumberRange {
  const centre = Number.isFinite(value) ? Math.max(0, value) : 0;
  const min = Math.max(0, Math.floor((centre * (1 - spread)) / step) * step);
  const max = Math.max(min + minSpan, Math.ceil((centre * (1 + spread)) / step) * step);
  return { min, max };
}

/** Whether the slider can show the value. One it could never show (not a number, below zero) counts as inside: there is nowhere better to move it. */
export function isWithinSliderRange(value: number, range: NumberRange): boolean {
  return !Number.isFinite(value) || value < 0 || (value >= range.min && value <= range.max);
}

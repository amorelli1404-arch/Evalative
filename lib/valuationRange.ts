/**
 * lib/valuationRange.ts
 *
 * What a valuation comes to: the adjusted price of each comparable sale, the
 * range from the lowest to the highest of them with the median as midpoint,
 * and how strong the evidence behind it is by rules anyone can read.
 *
 * Only homes that sold count, and it takes three. A price somebody is asking
 * is never part of the range. This is a comparative market analysis by the
 * agent, not an appraisal.
 */

import { totalFor } from "./adjustmentRates";
import { PRICE_OPTION_KEYS, type PriceOption } from "./listings";
import { missingCosts } from "./netSheet";
import { median, type PricingComparable } from "./pricingStrategy";
import { stepIndex, type Valuation, type ValuationComparable, type ValuationStep } from "./valuations";

export const MIN_SALES = 3;

export const totalAdjustment = ({ adjustments }: Pick<ValuationComparable, "adjustments">): number => totalFor(adjustments);
export const adjustedPrice = (comparable: Pick<ValuationComparable, "price" | "adjustments">): number => comparable.price + totalAdjustment(comparable);

/** An included sale whose adjustments take away its whole price: they are wrong, and it says nothing about a value. */
export const isUsedUp = (home: ValuationComparable): boolean => home.kind === "sold" && home.isIncluded && adjustedPrice(home) <= 0;
/** The homes the range is made of. */
export const usedSales = ({ comparables }: Pick<Valuation, "comparables">): ValuationComparable[] => comparables.filter((home) => home.kind === "sold" && home.isIncluded && !isUsedUp(home));
/** Homes for sale now that the agent kept in: what the client competes with, never what a home is worth. */
export const usedAsking = ({ comparables }: Pick<Valuation, "comparables">): ValuationComparable[] => comparables.filter(({ kind, isIncluded }) => kind === "asking" && isIncluded);

export interface ValueRange {
  low: number;
  midpoint: number;
  high: number;
  count: number;
}

export type ValueRangeResult = { status: "ok"; range: ValueRange } | { status: "missing"; count: number };

export function valueRange(valuation: Pick<Valuation, "comparables">): ValueRangeResult {
  const values = usedSales(valuation).map(adjustedPrice);
  const midpoint = median(values);
  if (values.length < MIN_SALES || midpoint === null) return { status: "missing", count: values.length };
  return { status: "ok", range: { low: Math.min(...values), midpoint, high: Math.max(...values), count: values.length } };
}

/** The included sales at their adjusted prices, for setting a list price beside them. */
export const asPricingComparables = (sales: readonly ValuationComparable[]): PricingComparable[] =>
  sales.map((sale) => ({ id: sale.id, address: sale.address, price: adjustedPrice(sale), sqft: sale.sqft, distanceMiles: sale.distanceMiles, daysOnMarket: null, kind: sale.kind, source: "entered" }));

// ---------------------------------------------------------------------------
// How strong the evidence is
// ---------------------------------------------------------------------------

export const EVIDENCE_LEVELS = { strong: "Strong", moderate: "Moderate", limited: "Limited" } as const;
export type EvidenceLevel = keyof typeof EVIDENCE_LEVELS;
const WEAKEST_FIRST: readonly EvidenceLevel[] = ["limited", "moderate", "strong"];

/** The limits are Evalative's own, the same for every valuation. */
export const LIMITS = {
  sales: { strong: 5, moderate: MIN_SALES },
  months: { strong: 6, moderate: 12 },
  sizePercent: { strong: 15, moderate: 25 },
  adjustmentPercent: { strong: 10, moderate: 25 },
  spreadPercent: { strong: 10, moderate: 20 },
} as const;

export interface EvidenceRule {
  key: keyof typeof LIMITS;
  label: string;
  /** What each rating asks for; anything else is Limited. */
  strong: string;
  moderate: string;
  /** What this valuation has. */
  found: string;
  /** The same as a sentence, for when this rule decides the rating. */
  reason: string;
  level: EvidenceLevel;
}

export interface Evidence {
  level: EvidenceLevel;
  rules: EvidenceRule[];
}

const PERCENT = 100;
const percentText = (value: number): string => `${value.toFixed(1)}%`;
/** Null is a figure that is missing, which is never strong evidence. */
const levelUpTo = (value: number | null, limit: { strong: number; moderate: number }): EvidenceLevel => (value === null || value > limit.moderate ? "limited" : value > limit.strong ? "moderate" : "strong");
const countText = (count: number, what: string): string => `${count} ${count === 1 ? "sale has" : "sales have"} no ${what}`;

/** Whole months from one day to another, a started month counted: sold six months ago to the day is six. */
function monthsBetween(from: string, to: string): number {
  const [fromYear, fromMonth, fromDay] = from.split("-").map(Number);
  const [toYear, toMonth, toDay] = to.split("-").map(Number);
  return (toYear - fromYear) * 12 + (toMonth - fromMonth) + (toDay > fromDay ? 1 : 0);
}

function recencyRule(sales: readonly ValuationComparable[], day: string): EvidenceRule {
  const rule = { key: "months", label: "How recent the sales are", strong: `All within ${LIMITS.months.strong} months`, moderate: `All within ${LIMITS.months.moderate} months` } as const;
  const dates = sales.flatMap(({ soldOn }) => (soldOn === null ? [] : [soldOn])).sort();
  if (dates.length < sales.length) return { ...rule, found: countText(sales.length - dates.length, "sale date"), reason: `${countText(sales.length - dates.length, "sale date")}.`, level: "limited" };
  const months = Math.max(0, monthsBetween(dates[0], day));
  return { ...rule, found: `Oldest within ${months} ${months === 1 ? "month" : "months"}`, reason: `The oldest sale goes back ${months} ${months === 1 ? "month" : "months"}.`, level: levelUpTo(months, LIMITS.months) };
}

function sizeRule(sales: readonly ValuationComparable[], subjectSqft: number | null): EvidenceRule {
  const rule = { key: "sizePercent", label: "How close they are in size", strong: `All within ${LIMITS.sizePercent.strong}%`, moderate: `All within ${LIMITS.sizePercent.moderate}%` } as const;
  if (subjectSqft === null) return { ...rule, found: "The size of the property is missing", reason: "The size of the property is missing, so it cannot be compared with the sales.", level: "limited" };
  const sizes = sales.flatMap(({ sqft }) => (sqft === null ? [] : [sqft]));
  if (sizes.length < sales.length) return { ...rule, found: countText(sales.length - sizes.length, "size"), reason: `${countText(sales.length - sizes.length, "size")}.`, level: "limited" };
  const largest = Math.max(...sizes.map((sqft) => (Math.abs(sqft - subjectSqft) / subjectSqft) * PERCENT));
  return { ...rule, found: `Largest difference ${percentText(largest)}`, reason: `One of the sales differs in size by ${percentText(largest)}.`, level: levelUpTo(largest, LIMITS.sizePercent) };
}

const NO_ADJUSTMENTS = "No adjustments";

/** Up and down added together, so two large adjustments that cancel out still count. */
function adjustmentRule(sales: readonly ValuationComparable[]): EvidenceRule {
  const largest = Math.max(...sales.map(({ price, adjustments }) => (adjustments.reduce((sum, { amount }) => sum + Math.abs(amount), 0) / price) * PERCENT));
  return {
    key: "adjustmentPercent", label: "How much was adjusted", strong: `At most ${LIMITS.adjustmentPercent.strong}% of any price`, moderate: `At most ${LIMITS.adjustmentPercent.moderate}% of any price`,
    found: largest === 0 ? NO_ADJUSTMENTS : `Largest ${percentText(largest)}`, reason: `One sale was adjusted by ${percentText(largest)} of its price.`, level: levelUpTo(largest, LIMITS.adjustmentPercent),
  };
}

function spreadRule({ low, midpoint, high }: ValueRange): EvidenceRule {
  const spread = ((high - low) / midpoint) * PERCENT;
  return { key: "spreadPercent", label: "How closely the prices agree", strong: `Range within ${LIMITS.spreadPercent.strong}% of the midpoint`, moderate: `Range within ${LIMITS.spreadPercent.moderate}% of the midpoint`, found: percentText(spread), reason: `The adjusted prices lie ${percentText(spread)} apart.`, level: levelUpTo(spread, LIMITS.spreadPercent) };
}

/** The weakest rule decides. Null until there is a range to rate. `today` counts for one not approved yet. */
export function evidenceOf(valuation: Pick<Valuation, "comparables" | "property" | "approvedOn">, today: string): Evidence | null {
  const result = valueRange(valuation);
  if (result.status !== "ok") return null;
  const sales = usedSales(valuation);
  const rules: EvidenceRule[] = [
    { key: "sales", label: "Number of sales", strong: `${LIMITS.sales.strong} or more`, moderate: `${LIMITS.sales.moderate} or more`, found: `${sales.length} sales`, reason: `There are only ${sales.length} sales behind it.`, level: sales.length >= LIMITS.sales.strong ? "strong" : "moderate" },
    recencyRule(sales, valuation.approvedOn ?? today),
    sizeRule(sales, valuation.property.sqft),
    adjustmentRule(sales),
    spreadRule(result.range),
  ];
  return { rules, level: WEAKEST_FIRST.find((level) => rules.some((rule) => rule.level === level)) ?? "limited" };
}

/** Why the evidence is rated as it is, in a sentence: the first rule that holds it down, or that none does. */
export function evidenceReason({ level, rules }: Evidence): string {
  if (level === "strong") {
    const found = (key: EvidenceRule["key"]): string | undefined => rules.find((rule) => rule.key === key)?.found;
    const start = `${found("sales") ?? "The sales"}, all recent and close in size, with`;
    return found("adjustmentPercent") === NO_ADJUSTMENTS ? `${start} prices that agree. None of them was adjusted.` : `${start} small adjustments and prices that agree.`;
  }
  return rules.find((rule) => rule.level === level)?.reason ?? "";
}

const dollars = (value: number): string => `$${Math.round(value).toLocaleString("en-US")}`;

/** Where a list price stands beside the range, in words. */
export function placeInRange(price: number, { low, high }: Pick<ValueRange, "low" | "high">): string {
  if (price > high) return `${dollars(price - high)} above the highest adjusted sale`;
  if (price < low) return `${dollars(low - price)} below the lowest adjusted sale`;
  return "Inside the value range";
}

/** Asking prices are round, the higher the rounder. */
const PRICE_STEPS = [{ from: 5_000_000, step: 25_000 }, { from: 1_000_000, step: 5_000 }, { from: 0, step: 1_000 }] as const;
/** For a range too narrow for the round step. */
const FINE_STEPS = [100, 1] as const;

/**
 * Three list prices to start from: the ends of the range and its midpoint,
 * rounded into the range so that none lies outside it. In a range too narrow
 * for that they can come out equal. Which one to recommend is not said here.
 */
export function pricesFromRange({ low, midpoint, high }: ValueRange): Record<PriceOption, number> {
  const round = PRICE_STEPS.find(({ from }) => midpoint >= from)?.step ?? 1_000;
  const found = [round, ...FINE_STEPS].flatMap((step) => {
    const [lower, higher] = [Math.ceil(low / step) * step, Math.floor(high / step) * step];
    return lower > higher ? [] : [{ low: lower, middle: Math.min(higher, Math.max(lower, Math.round(midpoint / step) * step)), high: higher }];
  });
  return found.find((prices) => prices.low < prices.middle && prices.middle < prices.high) ?? found[0] ?? { low, middle: midpoint, high };
}

// ---------------------------------------------------------------------------
// What is still to do
// ---------------------------------------------------------------------------

export interface ValuationGap {
  step: ValuationStep;
  text: string;
}

/** Where a missing range is put right: enough homes sold but some are left out, or there are too few. */
export function rangeGapStep({ comparables }: Pick<Valuation, "comparables">): ValuationStep {
  return comparables.filter(({ kind }) => kind === "sold").length >= MIN_SALES ? "adjustments" : "comparables";
}

/** What has to be there before the agent can approve it, in the order of the steps. */
export function approvalGaps(valuation: Valuation): ValuationGap[] {
  const range = valueRange(valuation);
  const missingPrices = PRICE_OPTION_KEYS.filter((key) => valuation.prices[key] === null).length;
  const costs = missingCosts(valuation.costs);
  return [
    ...(valuation.hasDataRights ? [] : [{ step: "comparables" as const, text: "Your confirmation that you may use the comparables' data" }]),
    ...valuation.comparables.filter(isUsedUp).map(({ address }) => ({ step: "adjustments" as const, text: `Smaller adjustments for ${address}. They take away its whole price` })),
    ...(range.status === "ok" ? [] : [{ step: rangeGapStep(valuation), text: `At least ${MIN_SALES} included homes that sold. You have ${range.count}` }]),
    ...(missingPrices === 0 ? [] : [{ step: "prices" as const, text: missingPrices === 1 ? "One more list price" : `${missingPrices} list prices` }]),
    ...(valuation.recommended === null ? [{ step: "prices" as const, text: "The price you recommend" }] : []),
    ...(costs.length === 0 ? [] : [{ step: "proceeds" as const, text: `Costs of the sale: ${costs.join(", ").toLowerCase()}` }]),
  ];
}

/** Whether a step has what it needs. The two that only ask to be looked at count once they were opened. */
export function isStepDone(valuation: Valuation, step: ValuationStep): boolean {
  if (step === "approval") return valuation.approvedOn !== null;
  if (step === "property") return true;
  const hasOpened = stepIndex(valuation.furthestStep) > stepIndex(step);
  if (step === "adjustments" || step === "range") return hasOpened && valueRange(valuation).status === "ok";
  return !approvalGaps(valuation).some((gap) => gap.step === step);
}

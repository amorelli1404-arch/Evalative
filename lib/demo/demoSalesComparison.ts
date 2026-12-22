/**
 * lib/demo/demoSalesComparison.ts
 *
 * Demo stand-in for the valuation report's sales-comparison grid. It
 * applies the same published rules the backend uses
 * (lib/salesComparison.ts SALES_COMPARISON_RULES, mirroring
 * core/sales_comparison.py) to the demo listings, so the adjusted grid
 * shows real arithmetic on demo inputs instead of invented adjustments.
 */

import type { ComparableSale, ValuationReport } from "../api/client";
import { SALES_COMPARISON_RULES } from "../salesComparison";
import { median, monthsBetween, roundDecimals } from "./demoMath";

export type DemoSalesComparison = ValuationReport["sales_comparison"];
export type DemoAdjustedComparable = DemoSalesComparison["comparables"][number];

export interface DemoSalesSubject {
  livingAreaSqft: number;
  bedrooms: number;
  bathrooms: number;
}

export interface DemoSalesComparisonInput {
  subject: DemoSalesSubject;
  comparables: readonly ComparableSale[];
  avmValue: number | null;
  /** 0-1, the backend's scale. */
  avmConfidence: number | null;
  annualPriceGrowthPercent: number;
  asOfDate: string;
}

/** Shown through timeAdjustmentLabel's fallback as "demo price index". */
export const DEMO_TIME_ADJUSTMENT_SOURCE = "demo_price_index";
export const DEMO_SALES_BASIS = "asking_prices";

const R = SALES_COMPARISON_RULES;
const PERCENT = 100;
const MONTHS_PER_YEAR = 12;
const DEFAULT_CORRELATION = 0.9;
const DEFAULT_DISTANCE_MILES = 1;
const FULL_WEIGHT_COMP_COUNT = 3;
const UNKNOWN_AVM_CONFIDENCE = 0.5;
const PCT_DECIMALS = 1;
const WEIGHT_DECIMALS = 4;
const SHARE_DECIMALS = 3;

type PricedComparable = ComparableSale & { listing_price: number };

function isPriced(comp: ComparableSale): comp is PricedComparable {
  return comp.listing_price !== null && comp.listing_price > 0;
}

function localPricePerSqft(comps: readonly PricedComparable[]): number | null {
  const ratios = comps
    .filter((c) => c.square_footage !== null && c.square_footage > 0)
    .map((c) => c.listing_price / (c.square_footage as number));
  return median(ratios);
}

function timeAdjustment(comp: PricedComparable, input: DemoSalesComparisonInput): number {
  if (comp.listed_date === null) return 0;
  const years = monthsBetween(comp.listed_date, input.asOfDate) / MONTHS_PER_YEAR;
  const factor = Math.pow(1 + input.annualPriceGrowthPercent / PERCENT, years);
  return Math.round(comp.listing_price * (factor - 1));
}

function livingAreaAdjustment(comp: PricedComparable, subject: DemoSalesSubject, pricePerSqft: number | null): number {
  if (pricePerSqft === null || comp.square_footage === null || subject.livingAreaSqft <= 0) return 0;
  const difference = subject.livingAreaSqft - comp.square_footage;
  if (Math.abs(difference) < R.glaToleranceSqft) return 0;
  return Math.round(difference * pricePerSqft * (R.glaSharePercentOfPricePerSqft / PERCENT));
}

function roomAdjustment(base: number, sharePercent: number, subjectCount: number, compCount: number | null): number {
  if (compCount === null) return 0;
  return Math.round(base * (sharePercent / PERCENT) * (subjectCount - compCount));
}

function adjustOne(comp: PricedComparable, input: DemoSalesComparisonInput, pricePerSqft: number | null): DemoAdjustedComparable {
  const asking = comp.listing_price;
  const time = timeAdjustment(comp, input);
  const base = asking + time;
  const area = livingAreaAdjustment(comp, input.subject, pricePerSqft);
  const beds = roomAdjustment(base, R.bedroomAdjustmentPercent, input.subject.bedrooms, comp.bedrooms);
  const baths = roomAdjustment(base, R.fullBathAdjustmentPercent, input.subject.bathrooms, comp.bathrooms);
  const all = [time, area, beds, baths];
  const net = roundDecimals((all.reduce((sum, a) => sum + a, 0) / asking) * PERCENT, PCT_DECIMALS);
  const gross = roundDecimals((all.reduce((sum, a) => sum + Math.abs(a), 0) / asking) * PERCENT, PCT_DECIMALS);
  const within = Math.abs(net) <= R.netAdjustmentLimitPercent && gross <= R.grossAdjustmentLimitPercent;
  const distance = comp.distance_miles ?? DEFAULT_DISTANCE_MILES;
  const rawWeight = (comp.correlation ?? DEFAULT_CORRELATION) / (1 + distance);
  return {
    address: comp.formatted_address,
    asking_price: asking,
    time_adjustment: time,
    living_area_adjustment: area,
    bedroom_adjustment: beds,
    bathroom_adjustment: baths,
    adjusted_price: Math.round(base + area + beds + baths),
    net_adjustment_pct: net,
    gross_adjustment_pct: gross,
    within_adjustment_guidelines: within,
    weight: roundDecimals(within ? rawWeight : rawWeight * (R.overLimitWeightPercent / PERCENT), WEIGHT_DECIMALS),
    distance_miles: comp.distance_miles,
    listed_date: comp.listed_date,
  };
}

function emptyComparison(avmValue: number | null): DemoSalesComparison {
  return {
    comparables: [],
    indicated_value: null,
    indicated_value_low: null,
    indicated_value_high: null,
    avm_value: avmValue,
    reconciled_value: avmValue,
    comp_weight_in_reconciliation: 0,
    time_adjustment_source: DEMO_TIME_ADJUSTMENT_SOURCE,
    basis: DEMO_SALES_BASIS,
  };
}

function reconcile(avmValue: number | null, avmConfidence: number | null, indicated: number, compCount: number) {
  if (avmValue === null) return { reconciled: indicated, compShare: 1 };
  const coverage = Math.min(1, compCount / FULL_WEIGHT_COMP_COUNT);
  const confidence = avmConfidence ?? UNKNOWN_AVM_CONFIDENCE;
  const compShare = (R.maxCompReconciliationPercent / PERCENT) * coverage * (1 - confidence / 2);
  return {
    reconciled: Math.round(avmValue * (1 - compShare) + indicated * compShare),
    compShare: roundDecimals(compShare, SHARE_DECIMALS),
  };
}

export function buildDemoSalesComparison(input: DemoSalesComparisonInput): DemoSalesComparison {
  const ranked = input.comparables
    .filter(isPriced)
    .slice()
    .sort((a, b) => (b.correlation ?? DEFAULT_CORRELATION) - (a.correlation ?? DEFAULT_CORRELATION))
    .slice(0, R.maxCompsInGrid);
  const pricePerSqft = localPricePerSqft(ranked);
  const adjusted = ranked.map((comp) => adjustOne(comp, input, pricePerSqft));
  const totalWeight = adjusted.reduce((sum, a) => sum + a.weight, 0);
  if (adjusted.length === 0 || totalWeight <= 0) return emptyComparison(input.avmValue);

  const indicated = Math.round(adjusted.reduce((sum, a) => sum + a.adjusted_price * a.weight, 0) / totalWeight);
  const withinGuidelines = adjusted.filter((a) => a.within_adjustment_guidelines);
  const considered = withinGuidelines.length > 0 ? withinGuidelines : adjusted;
  const prices = considered.map((a) => a.adjusted_price);
  const { reconciled, compShare } = reconcile(input.avmValue, input.avmConfidence, indicated, considered.length);

  return {
    comparables: adjusted,
    indicated_value: indicated,
    indicated_value_low: Math.min.apply(null, prices),
    indicated_value_high: Math.max.apply(null, prices),
    avm_value: input.avmValue,
    reconciled_value: reconciled,
    comp_weight_in_reconciliation: compShare,
    time_adjustment_source: DEMO_TIME_ADJUSTMENT_SOURCE,
    basis: DEMO_SALES_BASIS,
  };
}

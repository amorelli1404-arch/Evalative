/**
 * lib/marketingValuation.ts
 *
 * The one sample valuation the public pages show: 18 Sample Lane, the same
 * record the sample dashboard opens (lib/sampleAgency.ts), worked out by the
 * same formulas as the Valuation Studio. Nothing here is typed in, so a
 * visitor who opens the sample dashboard finds the very same figures.
 */

import { PRICE_OPTIONS, PRICE_OPTION_KEYS } from "./listings";
import { ANALYZABLE_SAMPLE_ID, sampleAgency } from "./sampleAgency";
import { EVIDENCE_LEVELS, adjustedPrice, evidenceOf, totalAdjustment, usedSales, valueRange, type ValueRange } from "./valuationRange";

/** The sales are dated from this day backwards, so no figure depends on the day of the visit. */
const SAMPLE_DAY = "2026-12-01";

export type SamplePriceKey = (typeof PRICE_OPTION_KEYS)[number];

export interface SampleSaleRow {
  address: string;
  soldFor: string;
  /** "+$4,000", "\u2212$12,000" or "None". */
  adjustment: string;
  adjusted: string;
  /** Why it was adjusted, one reason each. */
  reasons: readonly string[];
}

export interface SamplePrice {
  key: SamplePriceKey;
  /** "Lower price". */
  label: string;
  price: string;
  amount: number;
  /** Where it stands beside the value range, as the Valuation Studio says it. */
  place: string;
}

const usd = (value: number): string => `$${Math.round(value).toLocaleString("en-US")}`;
const signed = (value: number): string => (value === 0 ? "None" : `${value > 0 ? "+" : "\u2212"}${usd(Math.abs(value))}`);

function sampleValuation() {
  const agency = sampleAgency(SAMPLE_DAY);
  const valuation = agency.valuations.find(({ propertyId }) => propertyId === ANALYZABLE_SAMPLE_ID);
  const found = valuation === undefined ? null : valueRange(valuation);
  if (valuation === undefined || found === null || found.status !== "ok") throw new Error("The sample valuation has no value range");
  return { valuation, range: found.range };
}

const { valuation, range } = sampleValuation();
const sales = usedSales(valuation);
const evidence = evidenceOf(valuation, SAMPLE_DAY);

export const SAMPLE_VALUATION = {
  address: valuation.property.address,
  low: usd(range.low),
  midpoint: usd(range.midpoint),
  high: usd(range.high),
  /** "$417,000 to $430,000". */
  range: `${usd(range.low)} to ${usd(range.high)}`,
  saleCount: range.count,
  evidence: evidence === null ? null : EVIDENCE_LEVELS[evidence.level],
} as const;

/** The range as numbers, for drawing it. */
export const SAMPLE_RANGE: Readonly<ValueRange> = range;

export const SAMPLE_SALES: readonly SampleSaleRow[] = sales.map((sale) => ({
  address: sale.address,
  soldFor: usd(sale.price),
  adjustment: signed(totalAdjustment(sale)),
  adjusted: usd(adjustedPrice(sale)),
  reasons: sale.adjustments.map(({ reason }) => reason),
}));

function place(price: number): string {
  if (price > range.high) return `${usd(price - range.high)} above the highest adjusted sale`;
  if (price < range.low) return `${usd(range.low - price)} below the lowest adjusted sale`;
  return "Inside the value range";
}

export const SAMPLE_PRICES: readonly SamplePrice[] = PRICE_OPTION_KEYS.flatMap((key) => {
  const amount = valuation.prices[key];
  if (amount === null) return [];
  return [{ key, label: PRICE_OPTIONS[key], price: usd(amount), amount, place: place(amount) }];
});

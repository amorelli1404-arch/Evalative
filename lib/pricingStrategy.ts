/**
 * lib/pricingStrategy.ts
 *
 * Where a list price sits against comparable homes: more or less than their
 * middle price, the same per square foot, and how many are priced below it.
 * It compares and nothing else: no price is recommended, and nothing is said
 * about how fast or for how much a home would sell.
 *
 * Looked-up comparables are listings, so their prices are asking prices. One
 * the agent typed in says itself whether it sold.
 */

export interface PricingComparable {
  id: string;
  address: string;
  price: number;
  sqft: number | null;
  distanceMiles: number | null;
  daysOnMarket: number | null;
  kind: "sold" | "asking";
  source: "lookup" | "entered" | "sample";
}

export interface PriceAgainstComparables {
  price: number;
  /** Comparables priced below, and all of them. */
  belowCount: number;
  count: number;
  medianPrice: number;
  /** Percent above (+) or below (-) the middle comparable price. */
  versusMedianPercent: number;
  /** Null unless the property's size and at least one comparable's are known. */
  pricePerSqft: number | null;
  medianPricePerSqft: number | null;
  versusMedianPerSqftPercent: number | null;
}

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

const percentFrom = (value: number, base: number): number => ((value - base) / base) * 100;

/** Null without a price or without comparables. */
export function comparePrice(price: number | null, sqft: number | null, comparables: readonly PricingComparable[]): PriceAgainstComparables | null {
  const medianPrice = median(comparables.map((comp) => comp.price));
  if (price === null || price <= 0 || medianPrice === null || medianPrice <= 0) return null;
  const medianPricePerSqft = median(comparables.flatMap((comp) => (comp.sqft !== null && comp.sqft > 0 ? [comp.price / comp.sqft] : [])));
  const pricePerSqft = sqft !== null && sqft > 0 ? price / sqft : null;
  return {
    price,
    belowCount: comparables.filter((comp) => comp.price < price).length,
    count: comparables.length,
    medianPrice,
    versusMedianPercent: percentFrom(price, medianPrice),
    pricePerSqft,
    medianPricePerSqft,
    versusMedianPerSqftPercent: pricePerSqft !== null && medianPricePerSqft !== null ? percentFrom(pricePerSqft, medianPricePerSqft) : null,
  };
}

/** What the comparables' prices are, for the line that has to stand beside them. */
export function comparablePriceNote(comparables: readonly PricingComparable[]): string {
  if (comparables.length === 0) return "";
  const sold = comparables.filter((comp) => comp.kind === "sold").length;
  if (sold === 0) return "These are asking prices, not sale prices.";
  if (sold === comparables.length) return "These are sale prices as entered by the agent.";
  return "A mix of sale prices entered by the agent and asking prices. Each one is marked.";
}

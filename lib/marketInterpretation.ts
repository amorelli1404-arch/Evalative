/**
 * lib/marketInterpretation.ts
 *
 * Turns the market evidence Evalative actually has into plain-language,
 * conditional readings. Each finding states its evidence; a signal with no
 * data produces no finding at all, and mixed signals are reported as mixed
 * rather than forced into a conclusion. Thresholds are deliberately simple
 * rules of thumb and are named here so the UI can explain them.
 */

export type FindingTone = "positive" | "neutral" | "caution" | "risk";

export interface MarketFinding {
  key: "supply" | "prices" | "pricing";
  tone: FindingTone;
  title: string;
  meaning: string;
  evidence: string;
  /** Said right beside the title when the reading rests on very little. */
  caution?: string;
}

export interface MarketEvidence {
  medianDaysOnMarket: number | null;
  inventoryLevel: "low" | "medium" | "high" | null;
  /** How many listings those two rest on. */
  listingCount?: number;
  /** Price index points in date order (e.g. FHFA quarterly, state level). */
  priceIndex: { date: string; value: number }[];
  askingPrice: number | null;
  compMedianPricePerSqft: number | null;
  subjectSqft: number | null;
}

export const MARKET_RULES = {
  fastSaleDays: 30,
  slowSaleDays: 60,
  risingIndexPercent: 3,
  fallingIndexPercent: -1,
  /** Asking price this far from comps (either way) is called out. */
  pricingBandPercent: 5,
  quartersPerYear: 4,
  /** With fewer listings than this, one more or less could change the reading. */
  fewListings: 10,
} as const;

const pct = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(1)}%`;

function readSupply(e: MarketEvidence): MarketFinding | null {
  const { inventoryLevel: inv, medianDaysOnMarket: dom } = e;
  if (inv === null && dom === null) return null;
  const evidence = [inv && `${inv} inventory`, dom !== null && `${dom} typical days on market`].filter(Boolean).join(", ");
  const fast = dom !== null && dom <= MARKET_RULES.fastSaleDays;
  const slow = dom !== null && dom >= MARKET_RULES.slowSaleDays;
  if (inv === "low" && fast) {
    return { key: "supply", tone: "caution", title: "A tight market", meaning: "Few homes for sale and they sell quickly. Expect competition and less room to negotiate.", evidence };
  }
  if (inv === "high" && slow) {
    return { key: "supply", tone: "positive", title: "A market that favors buyers", meaning: "Many homes for sale and slow sales usually mean more room to ask for a lower price.", evidence };
  }
  if (inv === null || dom === null) {
    const meaning = dom === null
      ? "Days on market was not reported, and the number of homes for sale is not enough on its own."
      : "The number of homes for sale was not reported, and selling speed is not enough on its own.";
    return { key: "supply", tone: "neutral", title: "No clear supply signal", meaning, evidence };
  }
  return {
    key: "supply",
    tone: "neutral",
    title: "No clear supply signal",
    meaning: "The number of homes for sale and how fast they sell point different ways, so neither buyers nor sellers have a clear advantage.",
    evidence,
  };
}

function readPrices(e: MarketEvidence): MarketFinding | null {
  const n = e.priceIndex.length;
  if (n <= MARKET_RULES.quartersPerYear) return null;
  const latest = e.priceIndex[n - 1].value;
  const yearAgo = e.priceIndex[n - 1 - MARKET_RULES.quartersPerYear].value;
  if (yearAgo <= 0) return null;
  const change = ((latest - yearAgo) / yearAgo) * 100;
  const evidence = `Price index ${pct(change)} over the last year (state level)`;
  if (change >= MARKET_RULES.risingIndexPercent) {
    return { key: "prices", tone: "neutral", title: "Prices are rising across the state", meaning: "Recent growth supports values, but past growth doesn't guarantee future growth, and it is a state-wide measure, not this street.", evidence };
  }
  if (change <= MARKET_RULES.fallingIndexPercent) {
    return { key: "prices", tone: "caution", title: "Prices are falling across the state", meaning: "Falling values raise the risk of buying near a peak; local conditions can still differ.", evidence };
  }
  return { key: "prices", tone: "neutral", title: "Prices are broadly flat across the state", meaning: "Little recent movement either way, so returns will lean more on rent than on home price growth.", evidence };
}

function readPricing(e: MarketEvidence): MarketFinding | null {
  if (e.askingPrice === null || e.compMedianPricePerSqft === null || !e.subjectSqft) return null;
  const compValue = e.compMedianPricePerSqft * e.subjectSqft;
  if (compValue <= 0) return null;
  const gap = ((e.askingPrice - compValue) / compValue) * 100;
  const evidence = `Asking ${pct(gap)} vs the similar homes' typical price per sq ft × this home's size`;
  if (gap > MARKET_RULES.pricingBandPercent) {
    return { key: "pricing", tone: "risk", title: "Asking price is above recent similar homes", meaning: "It may be priced too high, unless this home is better than the similar homes in ways size doesn't capture.", evidence };
  }
  if (gap < -MARKET_RULES.pricingBandPercent) {
    return { key: "pricing", tone: "positive", title: "Asking price is below recent similar homes", meaning: "It could be a good price, but check why: condition, location or a problem the similar homes don't share.", evidence };
  }
  return { key: "pricing", tone: "neutral", title: "Asking price is in line with similar homes", meaning: "Priced close to what similar homes nearby are listed at.", evidence };
}

function withCaution(finding: MarketFinding | null, count: number | undefined): MarketFinding | null {
  if (finding === null || !count || count >= MARKET_RULES.fewListings) return finding;
  return { ...finding, caution: `Based on only ${count} listing${count === 1 ? "" : "s"}` };
}

export function interpretMarket(evidence: MarketEvidence): MarketFinding[] {
  return [withCaution(readSupply(evidence), evidence.listingCount), readPrices(evidence), readPricing(evidence)].filter((f): f is MarketFinding => f !== null);
}

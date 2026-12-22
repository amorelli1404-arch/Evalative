/**
 * lib/marketOverview.ts
 *
 * Words and groupings for the market view: which area an observation is
 * about, how far the comparable listings reach, and the one line of facts
 * every comparable listing is described with. Nothing here computes a value;
 * a fact a listing did not report is named, never filled in.
 */

import type { FindingTone, MarketFinding } from "./marketInterpretation";

export interface FindingsByArea {
  /** About the listings around the address, the strongest reading first. */
  nearby: MarketFinding[];
  /** About the whole state. Kept apart so it is never read as a figure for this street. */
  state: MarketFinding | null;
}

/** What a reader should see first: a warning before something good, and either before "no clear lean". */
const TONE_ORDER: Record<FindingTone, number> = { risk: 0, caution: 1, positive: 2, neutral: 3 };

/** The price reading comes from a state-wide index; the others from the listings around the address. */
const isStateLevel = (finding: MarketFinding): boolean => finding.key === "prices";

export function groupFindingsByArea(findings: readonly MarketFinding[]): FindingsByArea {
  const nearby = findings.filter((finding) => !isStateLevel(finding));
  return {
    nearby: [...nearby].sort((a, b) => TONE_ORDER[a.tone] - TONE_ORDER[b.tone]),
    state: findings.find(isStateLevel) ?? null,
  };
}

/** How far out the farthest listing with a reported distance is, in miles; null when none reports one. */
export function farthestMiles(distances: readonly (number | null)[]): number | null {
  const reported = distances.filter((miles): miles is number => miles !== null && Number.isFinite(miles) && miles >= 0);
  return reported.length > 0 ? Math.max(...reported) : null;
}

/** Null is a fact this listing did not report; undefined is one its source never carries, so it is not mentioned. */
export interface ListingFactsSource {
  bedrooms?: number | null;
  bathrooms?: number | null;
  sqft: number | null;
  daysOnMarket: number | null;
}

export interface ListingFacts {
  /** What was reported, in the same order for every listing. */
  reported: string[];
  /** The names of what was not. */
  missing: string[];
}

const isCount = (value: number | null | undefined): value is number => value !== null && value !== undefined && Number.isFinite(value) && value >= 0;

/** Beds, baths, size and time listed, each either as text or by name as not reported. */
export function listingFacts({ bedrooms, bathrooms, sqft, daysOnMarket }: ListingFactsSource): ListingFacts {
  const facts: { name: string; text: string | null }[] = [
    ...(bedrooms === undefined ? [] : [{ name: "beds", text: isCount(bedrooms) ? `${bedrooms} bd` : null }]),
    ...(bathrooms === undefined ? [] : [{ name: "baths", text: isCount(bathrooms) ? `${bathrooms} ba` : null }]),
    { name: "size", text: isCount(sqft) && sqft > 0 ? `${sqft.toLocaleString("en-US")} sq ft` : null },
    { name: "time listed", text: isCount(daysOnMarket) ? `listed ${daysOnMarket} ${daysOnMarket === 1 ? "day" : "days"}` : null },
  ];
  return {
    reported: facts.flatMap((fact) => (fact.text === null ? [] : [fact.text])),
    missing: facts.filter((fact) => fact.text === null).map((fact) => fact.name),
  };
}

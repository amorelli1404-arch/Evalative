/**
 * lib/mapListings.ts
 *
 * One list of everything the market map can show: the comparable sale
 * listings and the rental listings, nearest first. Each entry keeps a stable
 * id so the list and the map can point at the same listing. A listing
 * RentCast returned no coordinates for stays in the list with no position --
 * it is never placed on the map at a guessed location.
 *
 * Each entry also carries its amount per square foot and, when the caller
 * supplies the subject property, the same factual relevance description the
 * comparable tables use. Both are null when the fields behind them are
 * missing -- neither is ever estimated.
 */

import {
  explainComparable,
  type ComparableRelevance,
  type RelevanceOptions,
  type RelevanceSubject,
} from "./comparableRelevance";

export interface ListingSource {
  formatted_address: string;
  distance_miles: number | null;
  square_footage: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  latitude: number | null;
  longitude: number | null;
  /** Present on real RentCast listings; only read for the relevance description. */
  listed_date?: string | null;
  correlation?: number | null;
}

/** Supplying this makes every listing carry a relevance description. */
export interface MapRelevanceContext {
  subject: RelevanceSubject;
  /** The reader's current date, passed in so the result is repeatable. */
  today: Date;
  options?: RelevanceOptions;
}

export type ListingKind = "sale" | "rental";
export type ListingFilter = "all" | ListingKind;

export interface MapListing {
  /** `${kind}-${index in its source list}`. */
  id: string;
  kind: ListingKind;
  address: string;
  /** Listing price for a sale, monthly rent for a rental. */
  amount: number | null;
  distanceMiles: number | null;
  sqft: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  position: { latitude: number; longitude: number } | null;
  /** Listing price per sq ft for a sale, monthly rent per sq ft for a rental. Null when either part is missing. */
  amountPerSqft: number | null;
  /** Why the listing is comparable to the subject; null when no subject was supplied. */
  relevance: ComparableRelevance | null;
}

/** Amount divided by floor area; null when either is missing or the area is not positive. */
export function amountPerSqft(amount: number | null, sqft: number | null): number | null {
  if (amount === null || sqft === null || !Number.isFinite(amount) || !Number.isFinite(sqft) || sqft <= 0) return null;
  return amount / sqft;
}

function toRelevance(source: ListingSource, context: MapRelevanceContext | undefined): ComparableRelevance | null {
  if (!context) return null;
  const comparable = { ...source, listed_date: source.listed_date ?? null, correlation: source.correlation ?? null };
  return explainComparable(comparable, context.subject, context.today, context.options);
}

function toListing(
  source: ListingSource,
  kind: ListingKind,
  index: number,
  amount: number | null,
  context: MapRelevanceContext | undefined,
): MapListing {
  return {
    id: `${kind}-${index}`,
    kind,
    address: source.formatted_address,
    amount,
    distanceMiles: source.distance_miles,
    sqft: source.square_footage,
    bedrooms: source.bedrooms,
    bathrooms: source.bathrooms,
    position: source.latitude !== null && source.longitude !== null ? { latitude: source.latitude, longitude: source.longitude } : null,
    amountPerSqft: amountPerSqft(amount, source.square_footage),
    relevance: toRelevance(source, context),
  };
}

export function buildMapListings(
  sales: (ListingSource & { listing_price: number | null })[],
  rentals: (ListingSource & { listing_rent: number | null })[],
  relevanceContext?: MapRelevanceContext,
): MapListing[] {
  const all = [
    ...sales.map((s, i) => toListing(s, "sale", i, s.listing_price, relevanceContext)),
    ...rentals.map((r, i) => toListing(r, "rental", i, r.listing_rent, relevanceContext)),
  ];
  return all.sort((a, b) => {
    if (a.distanceMiles === null && b.distanceMiles === null) return 0;
    if (a.distanceMiles === null) return 1;
    if (b.distanceMiles === null) return -1;
    return a.distanceMiles - b.distanceMiles;
  });
}

export function filterMapListings(listings: MapListing[], filter: ListingFilter): MapListing[] {
  return filter === "all" ? listings : listings.filter((listing) => listing.kind === filter);
}

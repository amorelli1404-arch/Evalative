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
 *
 * Every amount is an asking price or asking rent. The source reports no
 * sold price, no earlier price and no listing status.
 */

import { median } from "./chartScale";
import {
  explainComparable,
  type ComparableRelevance,
  type RelevanceOptions,
  type RelevanceSubject,
} from "./comparableRelevance";
import { parseCalendarDate } from "./sourceMeta";

export interface ListingSource {
  formatted_address: string;
  distance_miles: number | null;
  square_footage: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  latitude: number | null;
  longitude: number | null;
  /** Present on real RentCast listings; absent ones read as not reported. */
  listed_date?: string | null;
  days_on_market?: number | null;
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
  /** Null when not reported; a real zero is kept. */
  daysOnMarket: number | null;
  /** The ISO date as the source gave it; null when missing or not a date. */
  listedDate: string | null;
}

/** Fewer priced listings than this and a median says little, so none is given. */
export const MIN_LISTINGS_FOR_MEDIAN = 3;
const PERCENT = 100;

/** Amount divided by floor area; null when either is missing or the area is not positive. */
export function amountPerSqft(amount: number | null, sqft: number | null): number | null {
  if (amount === null || sqft === null || !Number.isFinite(amount) || !Number.isFinite(sqft) || sqft <= 0) return null;
  return amount / sqft;
}

function daysOrNull(days: number | null | undefined): number | null {
  return typeof days === "number" && Number.isFinite(days) && days >= 0 ? days : null;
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
    daysOnMarket: daysOrNull(source.days_on_market),
    listedDate: parseCalendarDate(source.listed_date) ? source.listed_date ?? null : null,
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

export interface MedianSqftDifference {
  /** Median asking price per sq ft of the sale listings, this one included. */
  median: number;
  /** Signed: positive when this listing asks more per sq ft than the median. */
  differencePercent: number;
  /** Sale listings with both a price and a size. */
  count: number;
}

const hasPricePerSqft = (listing: MapListing): listing is MapListing & { amountPerSqft: number } =>
  listing.kind === "sale" && listing.amountPerSqft !== null && listing.amountPerSqft > 0;

/** A sale listing's asking price per sq ft against the median of the sale listings; null for a rental or when too few report both parts. */
export function medianSqftDifference(listing: MapListing, listings: readonly MapListing[]): MedianSqftDifference | null {
  if (!hasPricePerSqft(listing)) return null;
  const amounts = listings.filter(hasPricePerSqft).map((l) => l.amountPerSqft);
  if (amounts.length < MIN_LISTINGS_FOR_MEDIAN) return null;
  const middle = median(amounts);
  if (middle === null) return null;
  return { median: middle, differencePercent: ((listing.amountPerSqft - middle) / middle) * PERCENT, count: amounts.length };
}

/**
 * Identifies one returned set of listings. Ids are only positions in it, so
 * a selection is remembered with this key and dropped when the key changes.
 */
export function listingsKey(listings: readonly Pick<MapListing, "id" | "address" | "amount">[]): string {
  return JSON.stringify(listings.map(({ id, address, amount }) => [id, address, amount]));
}

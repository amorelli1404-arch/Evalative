/**
 * lib/comparableSuggestions.ts
 *
 * Homes that may serve as comparables for a valuation, each with why it
 * matched: sales from the agency's imported records, and listings found when
 * the property was looked up. It only finds them. The agent decides which to
 * add, and nothing is chosen beforehand.
 *
 * A sale matches when it is in the same area, sold within a year and is close
 * in size and rooms. A figure that is missing rules nothing out: it is named
 * as missing instead. The limits for age and size are the ones the evidence
 * rating uses (lib/valuationRange.ts).
 */

import { explainComparable, sizeDifferencePercent, type RelevanceComparable, type RelevanceLine } from "./comparableRelevance";
import { joinComparables } from "./listingComparables";
import { areasOf, areasOfProperty, mayBeHome, monthsBefore, salesIn, type MarketRecord } from "./marketRecords";
import { formatAsOf } from "./sourceMeta";
import { LIMITS, asPricingComparables } from "./valuationRange";
import { addressKey, type NewComparable, type Valuation, type ValuationProperty } from "./valuations";

const MAX_ROOM_GAP = 1;
/** As many as can be looked through; the closest come first. */
export const MAX_SUGGESTIONS = 20;

/** A listing as the lookup returned it (ComparableSale in lib/api/client.ts). */
export interface LookedUpListing extends RelevanceComparable {
  formatted_address: string;
  listing_price: number | null;
}

export interface SuggestedHome {
  /** Its place in the list, for the tick beside it. */
  key: string;
  home: NewComparable;
  /** "In Sampleton, sold 52 days ago, 2% smaller, same bedrooms (3)" */
  why: string;
  /** What could not be compared: "bathrooms". */
  missing: string[];
}

export interface Suggestions {
  sales: SuggestedHome[];
  /** How many sales matched, also those past MAX_SUGGESTIONS. */
  matchCount: number;
  listings: SuggestedHome[];
  /** Why there is no sale to suggest, for the agent. Null when there is one. */
  noSales: string | null;
}

interface SuggestionInput {
  valuation: Pick<Valuation, "property" | "comparables">;
  marketRecords: readonly MarketRecord[];
  lookedUp: readonly LookedUpListing[];
  /** What a looked-up listing is said to come from. */
  lookupSource: string;
  /** YYYY-MM-DD, the agent's own day. */
  today: string;
}

const MS_PER_DAY = 86_400_000;
const daysAgo = (day: string, today: string): number => Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${day}T00:00:00Z`)) / MS_PER_DAY);
const daysText = (days: number): string => (days === 0 ? "today" : days === 1 ? "1 day ago" : `${days} days ago`);

const gap = (a: number | null, b: number | null): number | null => (a === null || b === null ? null : Math.abs(a - b));
const isWithin = (value: number | null, most: number): boolean => value === null || value <= most;

type Facts = Pick<NewComparable, "sqft" | "bedrooms" | "bathrooms">;
type Subject = Pick<ValuationProperty, "sqft" | "bedrooms" | "bathrooms">;

const isClose = (home: Facts, property: Subject): boolean => {
  const size = sizeDifferencePercent(home.sqft, property.sqft);
  return isWithin(size === null ? null : Math.abs(size), LIMITS.sizePercent.moderate) && isWithin(gap(home.bedrooms, property.bedrooms), MAX_ROOM_GAP) && isWithin(gap(home.bathrooms, property.bathrooms), MAX_ROOM_GAP);
};

/** The same for a home in the imported files. */
export const isCloseTo = (record: Pick<MarketRecord, "sqft" | "bedrooms" | "bathrooms">, property: Subject): boolean =>
  isClose({ sqft: record.sqft, bedrooms: record.bedrooms ?? null, bathrooms: record.bathrooms ?? null }, property);

/** How far a home is from the property, for the order only. A missing figure counts as the farthest that still matches. */
function farness(home: Facts, property: ValuationProperty, age: number): number {
  const size = sizeDifferencePercent(home.sqft, property.sqft);
  return (size === null ? 1 : Math.abs(size) / LIMITS.sizePercent.moderate) + (gap(home.bedrooms, property.bedrooms) ?? 1) + (gap(home.bathrooms, property.bathrooms) ?? 1) + age;
}

const SHARED_FACTS: readonly RelevanceLine["key"][] = ["size", "bedrooms", "bathrooms"];
/** The words for size and rooms are the ones the looked-up listings already have. */
function factsText(home: RelevanceComparable, property: ValuationProperty, today: string, keys: readonly RelevanceLine["key"][]): { facts: string[]; missing: string[] } {
  const lines = explainComparable(home, property, new Date(`${today}T12:00:00`)).lines.filter(({ key }) => keys.includes(key));
  return { facts: lines.filter(({ standing }) => standing !== "missing").map(({ text }) => text), missing: lines.filter(({ standing }) => standing === "missing").map(({ key }) => (key === "recency" ? "list date" : key)) };
}

const sentence = (facts: readonly string[]): string => { const text = facts.join(", "); return `${text.charAt(0).toUpperCase()}${text.slice(1)}`; };

function suggestSale(record: MarketRecord, property: ValuationProperty, today: string): SuggestedHome {
  const home: NewComparable = { address: record.address, kind: "sold", price: record.price, soldOn: record.soldOn, sqft: record.sqft, bedrooms: record.bedrooms ?? null, bathrooms: record.bathrooms ?? null, distanceMiles: null, source: record.source };
  const about = { distance_miles: null, square_footage: home.sqft, bedrooms: home.bedrooms, bathrooms: home.bathrooms, listed_date: null, correlation: null };
  const { facts, missing } = factsText(about, property, today, SHARED_FACTS);
  return { key: record.id, home, why: sentence([`in ${record.area}`, `sold ${daysText(daysAgo(record.soldOn ?? today, today))}`, ...facts]), missing };
}

/** One sale for each home: the latest. */
function latestSales(records: readonly MarketRecord[]): MarketRecord[] {
  const latest = new Map<string, MarketRecord>();
  records.forEach((record) => {
    const key = addressKey(record.address);
    const other = latest.get(key);
    if (other === undefined || (record.soldOn ?? "") > (other.soldOn ?? "")) latest.set(key, record);
  });
  return Array.from(latest.values());
}

/** "None of your 12 sales" reads wrong for a single one. */
const noneOf = (count: number, where: string): string => (count === 1 ? `Your one sale on record is not in ${where}.` : `None of your ${salesText(count)} on record is in ${where}.`);
const salesText = (count: number): string => `${count.toLocaleString("en-US")} ${count === 1 ? "sale" : "sales"}`;

function whyNoSales({ sold, areas, inArea, ownSales, close }: { sold: number; areas: readonly string[]; inArea: number; ownSales: number; close: number }, property: ValuationProperty): string {
  if (sold === 0) return "There are no imported sales to look through yet.";
  if (areas.length === 0) return property.locality.trim() === "" ? "The property has no city or ZIP code yet. Add it in the first step to find sales near it." : noneOf(sold, property.locality);
  if (inArea === 0 && ownSales > 0) return "The only recent sale in your records near this property is of the property itself.";
  if (inArea === 0) return `None of your sales in ${areas.join(" or ")} is from the last ${LIMITS.months.moderate} months.`;
  if (close === 0) return `Your records have ${salesText(inArea)} in ${areas.join(" or ")} from the last ${LIMITS.months.moderate} months. None is close enough in size and rooms.`;
  return "Every sale that matches is in this valuation already.";
}

function suggestListings({ valuation, lookedUp, lookupSource, today }: SuggestionInput, sales: readonly MarketRecord[]): SuggestedHome[] {
  const { property, comparables } = valuation;
  const known = asPricingComparables([...comparables]);
  const found = lookedUp.flatMap((listing, index) => (listing.listing_price === null || listing.listing_price <= 0 ? [] : [{ listing, index, price: listing.listing_price }]));
  const rest = joinComparables(known, found.map(({ listing, index, price }) => ({ id: String(index), address: listing.formatted_address, price, sqft: listing.square_footage, distanceMiles: listing.distance_miles, daysOnMarket: null, kind: "asking", source: "lookup" }))).comparables;
  const left = new Set(rest.filter(({ source }) => source === "lookup").map(({ id }) => id));
  const taken = new Set([addressKey(property.address), ...sales.map(({ address }) => addressKey(address))]);
  return found.flatMap(({ listing, index, price }): SuggestedHome[] => {
    const home: NewComparable = { address: listing.formatted_address, kind: "asking", price, soldOn: null, sqft: listing.square_footage || null, bedrooms: listing.bedrooms, bathrooms: listing.bathrooms, distanceMiles: listing.distance_miles, source: lookupSource };
    if (!left.has(String(index)) || taken.has(addressKey(listing.formatted_address)) || !isClose(home, property)) return [];
    const { facts, missing } = factsText({ ...listing, square_footage: home.sqft }, property, today, ["distance", ...SHARED_FACTS, "recency"]);
    return [{ key: `lookup-${index}`, home, why: sentence(facts), missing }];
  }).slice(0, MAX_SUGGESTIONS);
}

export function suggestComparables(input: SuggestionInput): Suggestions {
  const { valuation: { property, comparables }, marketRecords, today } = input;
  const subject = { title: property.address, locality: property.locality };
  const sold = marketRecords.filter(({ kind }) => kind === "sold");
  const areas = areasOfProperty(subject, areasOf(sold));
  const recent = latestSales(areas.flatMap((area) => salesIn(sold, area, LIMITS.months.moderate, today)));
  const inArea = recent.filter((sale) => !mayBeHome(subject, sale));
  const factsOf = (sale: MarketRecord): Facts => ({ sqft: sale.sqft, bedrooms: sale.bedrooms ?? null, bathrooms: sale.bathrooms ?? null });
  const close = inArea.filter((sale) => isClose(factsOf(sale), property));
  const there = new Set(comparables.map(({ address }) => addressKey(address)));
  const yearDays = daysAgo(monthsBefore(today, LIMITS.months.moderate), today);
  const order = (sale: MarketRecord): number => farness(factsOf(sale), property, daysAgo(sale.soldOn ?? today, today) / yearDays);
  const fresh = close.filter(({ address }) => !there.has(addressKey(address))).sort((a, b) => order(a) - order(b));
  return {
    sales: fresh.slice(0, MAX_SUGGESTIONS).map((sale) => suggestSale(sale, property, today)),
    matchCount: fresh.length,
    listings: suggestListings(input, inArea),
    noSales: fresh.length > 0 ? null : whyNoSales({ sold: sold.length, areas, inArea: inArea.length, ownSales: recent.length - inArea.length, close: close.length }, property),
  };
}

/** Every imported sale that matches a valuation's property, and those the agent already has in it, for the map. */
export function matchingSales({ property, comparables }: Pick<Valuation, "property" | "comparables">, marketRecords: readonly MarketRecord[], today: string): MarketRecord[] {
  const subject = { title: property.address, locality: property.locality };
  const sold = marketRecords.filter(({ kind }) => kind === "sold");
  const used = new Set(comparables.filter(({ kind }) => kind === "sold").map(({ address }) => addressKey(address)));
  return latestSales(areasOfProperty(subject, areasOf(sold)).flatMap((area) => salesIn(sold, area, LIMITS.months.moderate, today)))
    .filter((sale) => !mayBeHome(subject, sale) && (used.has(addressKey(sale.address)) || isCloseTo(sale, property)));
}

/** What "matches" means, in words, for the page. */
export const MATCH_RULE = `A sale matches when it is in the same ZIP code or town, sold in the last ${LIMITS.months.moderate} months, and is within ${LIMITS.sizePercent.moderate}% in size and one bedroom and one bathroom of the property.`;

/** "RentCast listings, looked up Dec 3, 2026": as it is kept with the home and printed in the sources. */
export const lookupSourceText = (asOf: string | null | undefined): string => `RentCast listings, ${formatAsOf(asOf) === null ? "date not reported" : `looked up ${formatAsOf(asOf)}`}`;

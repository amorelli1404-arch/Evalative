/**
 * lib/comparableSuggestions.ts
 *
 * Homes that may serve as comparables for a valuation, each with why it
 * matched: sales and homes for sale from the agency's imported records, and
 * listings found when the property was looked up. It only finds them. The
 * agent decides which to add, and nothing is chosen beforehand. The same
 * order and the same words serve the sales that are in the valuation.
 *
 * What matches is said in lib/similarHomes.ts. A figure that is missing rules
 * nothing out: it is named as missing instead, and it counts against a home
 * in the order. There is no score: the order and the facts are all there is.
 */

import { COMPARABLE_RELEVANCE_RULES, explainComparable, sizeDifferencePercent, type RelevanceComparable, type RelevanceLine } from "./comparableRelevance";
import { joinComparables } from "./listingComparables";
import { areaKey, homeAreaOf, mayBeHome, monthsBefore, zipIn, type MarketRecord } from "./marketRecords";
import type { PropertyType } from "./propertyTypes";
import { CONFIRMED_DAYS, competingHomes, factsOf, isSimilar, missingFacts, nearbySales, type CompetingHome, type HomeSubject } from "./similarHomes";
import { formatAsOf } from "./sourceMeta";
import { LIMITS, MIN_SALES, asPricingComparables } from "./valuationRange";
import { MAX_SOURCE_LENGTH, addressKey, type NewComparable, type Valuation, type ValuationProperty } from "./valuations";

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
  /** Homes for sale in the agency's own files, confirmed lately. */
  forSale: SuggestedHome[];
  /** How many of them matched, also those past MAX_SUGGESTIONS. */
  forSaleCount: number;
  /** What keeps homes for sale out of the list, for the agent. Null when nothing does. */
  forSaleNote: string | null;
  /** Why there is no sale to suggest, for the agent. Null when there is one. */
  noSales: string | null;
  /** Similar sales on file from before the time limit, said when few match inside it. */
  olderSales: string | null;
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

type Compared = Pick<NewComparable, "sqft" | "bedrooms" | "bathrooms" | "propertyType" | "soldOn" | "distanceMiles">;

/** Another type is further away than one that is not known. */
const typeGap = (type: PropertyType | undefined, ownType: PropertyType | undefined): number => (ownType === undefined || type === ownType ? 0 : type === undefined ? 1 : 2);

/** How far a home is from the property, for the order only. A missing figure counts as the farthest that still matches, a missing sale date as a year. */
function farness(home: Compared, property: ValuationProperty, today: string): number {
  const size = sizeDifferencePercent(home.sqft, property.sqft);
  const yearDays = daysAgo(monthsBefore(today, LIMITS.months.moderate), today);
  return (size === null ? 1 : Math.abs(size) / LIMITS.sizePercent.moderate)
    + (gap(home.bedrooms, property.bedrooms) ?? 1)
    + (gap(home.bathrooms, property.bathrooms) ?? 1)
    + (home.soldOn === null ? 1 : daysAgo(home.soldOn, today) / yearDays)
    + (home.distanceMiles === null ? 1 : home.distanceMiles / COMPARABLE_RELEVANCE_RULES.farMiles)
    + typeGap(home.propertyType, property.propertyType);
}

/** Homes in the order of how close they are to the property, the closest first. */
export function closestFirst<Home extends Compared>(homes: readonly Home[], property: ValuationProperty, today: string): Home[] {
  return homes.map((home) => ({ home, far: farness(home, property, today) })).sort((a, b) => a.far - b.far).map(({ home }) => home);
}

/** What the order goes by, in words, for the page. */
export const ORDER_RULE = "The sale closest to the property comes first: by size, bedrooms, bathrooms, property type, sale date and distance. A missing figure counts against a sale.";

const lower = (type: PropertyType): string => `${type.charAt(0).toLowerCase()}${type.slice(1)}`;
/** "same property type (condo)", or "condo against townhouse". Null when the home's own type is not known. */
export function typeText(type: PropertyType | undefined, ownType: PropertyType | undefined): string | null {
  if (type === undefined) return null;
  if (ownType === undefined) return lower(type);
  return type === ownType ? `same property type (${lower(type)})` : `${lower(type)} against ${lower(ownType)}`;
}

const SHARED_FACTS: readonly RelevanceLine["key"][] = ["size", "bedrooms", "bathrooms"];
/** The words for size and rooms are the ones the looked-up listings already have. */
function factsText(home: RelevanceComparable, property: ValuationProperty, today: string, keys: readonly RelevanceLine["key"][]): { facts: string[]; missing: string[] } {
  const lines = explainComparable(home, property, new Date(`${today}T12:00:00`)).lines.filter(({ key }) => keys.includes(key));
  return { facts: lines.filter(({ standing }) => standing !== "missing").map(({ text }) => text), missing: lines.filter(({ standing }) => standing === "missing").map(({ key }) => (key === "recency" ? "list date" : key)) };
}

const sentence = (facts: readonly string[]): string => { const text = facts.join(", "); return `${text.charAt(0).toUpperCase()}${text.slice(1)}`; };

/** Size, rooms and type beside the property's, and what cannot be compared. */
function comparisonOf(home: Compared, property: ValuationProperty, today: string): { facts: string[]; missing: string[] } {
  const about = { distance_miles: null, square_footage: home.sqft, bedrooms: home.bedrooms, bathrooms: home.bathrooms, listed_date: null, correlation: null };
  const { facts, missing } = factsText(about, property, today, SHARED_FACTS);
  const type = typeText(home.propertyType, property.propertyType);
  return { facts: type === null ? facts : [...facts, type], missing: type === null && property.propertyType !== undefined ? [...missing, "property type"] : missing };
}

/** How a home in the valuation compares with the property, in one line. Its sale date and distance stand beside it. */
export function comparisonText(home: Compared & Pick<NewComparable, "kind">, property: ValuationProperty, today: string): string {
  const { facts, missing } = comparisonOf(home, property, today);
  const unknown = [...missing, ...(home.kind === "sold" && home.soldOn === null ? ["sale date"] : [])];
  return [...(facts.length === 0 ? [] : [`${sentence(facts)}.`]), ...(unknown.length === 0 ? [] : [`Not compared: ${unknown.join(", ")}.`])].join(" ");
}

const homeOfRecord = (record: MarketRecord): Omit<NewComparable, "kind" | "source"> => ({
  address: record.address, price: record.price, soldOn: record.soldOn, sqft: record.sqft, bedrooms: record.bedrooms ?? null, bathrooms: record.bathrooms ?? null, distanceMiles: null, ...(record.propertyType !== undefined && { propertyType: record.propertyType }),
});

function suggestSale(record: MarketRecord, property: ValuationProperty, today: string): SuggestedHome {
  const home: NewComparable = { ...homeOfRecord(record), kind: "sold", source: record.source };
  const { facts, missing } = comparisonOf(home, property, today);
  return { key: record.id, home, why: sentence([`in ${record.area}`, `sold ${daysText(daysAgo(record.soldOn ?? today, today))}`, ...facts]), missing };
}

const dayText = (day: string): string => formatAsOf(day) ?? day;
/** The day stays with the home: a home for sale then may be gone when the paper is read. */
function sourceOn(source: string, day: string): string {
  const end = `, as of ${dayText(day)}`;
  return `${(source || "Imported file").slice(0, MAX_SOURCE_LENGTH - end.length)}${end}`;
}
/** Where the agent typed or imported from last. A source that names its day was filled in here, for one home. */
export const lastTypedSource = (homes: readonly Pick<NewComparable, "source">[]): string =>
  [...homes].reverse().find(({ source }) => !/, (as of [A-Z]|looked up [A-Z]|date not reported)/.test(source))?.source ?? "";

function suggestForSale({ record, asOf, cut }: CompetingHome, property: ValuationProperty, today: string): SuggestedHome {
  const home: NewComparable = { ...homeOfRecord(record), kind: "asking", soldOn: null, source: sourceOn(record.source, asOf) };
  const { facts, missing } = comparisonOf(home, property, today);
  return { key: record.id, home, why: sentence([`in ${record.area}`, `for sale as of ${dayText(asOf)}`, ...facts, ...(cut === null ? [] : [`asked $${cut.from.toLocaleString("en-US")} before`])]), missing };
}

/** Homes for sale in the agency's files that are not in the valuation yet. One no file has named lately may be gone, so it is only counted. */
function findForSale(records: readonly MarketRecord[], subject: HomeSubject & ValuationProperty, there: ReadonlySet<string>, today: string): Pick<Suggestions, "forSale" | "forSaleCount" | "forSaleNote"> {
  const found = competingHomes(records, subject, today);
  if (found === null) return { forSale: [], forSaleCount: 0, forSaleNote: records.some(({ kind }) => kind === "asking") ? `Add the ${missingFacts(subject).join(" and ")} of the property in the first step to find similar homes for sale in your records.` : null };
  const isNew = ({ record }: CompetingHome): boolean => !there.has(addressKey(record.address));
  const old = found.unconfirmed.filter(isNew).length;
  // The rivals come by price. The list is cut, so the closest have to come first.
  const closest = closestFirst(found.current.filter(isNew).map((rival) => ({ ...homeOfRecord(rival.record), rival })), subject, today);
  return {
    forSale: closest.slice(0, MAX_SUGGESTIONS).map(({ rival }) => suggestForSale(rival, subject, today)),
    forSaleCount: closest.length,
    forSaleNote: old === 0 ? null : `${old} similar ${old === 1 ? "home was" : "homes were"} for sale in a file from more than ${CONFIRMED_DAYS} days ago. ${old === 1 ? "It is" : "They are"} not offered here, because ${old === 1 ? "it" : "they"} may be gone. Import a newer file to check.`,
  };
}

/** "None of your 12 sales" reads wrong for a single one. */
const noneOf = (count: number, where: string): string => (count === 1 ? `Your one sale on record is not in ${where}.` : `None of your ${salesText(count)} on record is in ${where}.`);
const salesText = (count: number): string => `${count.toLocaleString("en-US")} ${count === 1 ? "sale" : "sales"}`;

const filedBy = (count: number, what: string): string => (count === 1 ? `Your one sale on record is filed by ${what}` : `Your ${salesText(count)} on record are filed by ${what}`);
const isZip = (area: string): boolean => zipIn(area) === area;

/** Why no area of the records is the property's. A town and a ZIP code cannot be matched, so one of the two may only be missing. */
function whyNoArea(sold: readonly MarketRecord[], property: ValuationProperty): string {
  const where = property.locality.trim() || property.address.split(",").slice(1).join(",").trim();
  if (where === "") return "The property has no city or ZIP code yet. Add it in the first step to find sales near it.";
  const byZip = sold.filter(({ area }) => isZip(area)).length;
  const hasZip = zipIn(where) !== null;
  const hasTown = homeAreaOf({ title: "", locality: where.replace(/[,\s]*\d{5}(-\d{4})?$/, "") }) !== null;
  if (!hasZip && byZip === sold.length) return `${filedBy(byZip, "ZIP code")}, and the property has only a town. Add its ZIP code after the state in the first step.`;
  if (!hasTown && byZip === 0) return `${filedBy(sold.length, "town")}, and the property has only a ZIP code. Add its city and state in the first step.`;
  if (!hasZip && byZip > 0) return `${noneOf(sold.length, where)} ${byZip === 1 ? "One of them is" : `${byZip.toLocaleString("en-US")} of them are`} filed by ZIP code only. Add the property's ZIP code after the state in the first step to look through ${byZip === 1 ? "it" : "those"} too.`;
  if (!hasTown && byZip < sold.length) return `${noneOf(sold.length, where)} Some are filed by town only. Add the property's city and state in the first step to look through those too.`;
  return noneOf(sold.length, where);
}

interface Found {
  sold: readonly MarketRecord[];
  areas: readonly string[];
  inArea: number;
  ownSales: number;
  close: number;
}

function whyNoSales({ sold, areas, inArea, ownSales, close }: Found, property: ValuationProperty): string {
  if (sold.length === 0) return "There are no imported sales to look through yet.";
  if (areas.length === 0) return whyNoArea(sold, property);
  if (inArea === 0 && ownSales > 0) return "The only recent sale in your records near this property is of the property itself.";
  if (inArea === 0) return `None of your sales in ${areas.join(" or ")} is from the last ${LIMITS.months.moderate} months.`;
  if (close === 0) return `Your records have ${salesText(inArea)} in ${areas.join(" or ")} from the last ${LIMITS.months.moderate} months. None is close enough in size and rooms${property.propertyType === undefined ? "" : " and of the same property type"}.`;
  return "Every sale that matches is in this valuation already.";
}

/** Said when fewer sales match than a value range takes: the limit is kept, and the agent knows what it leaves out. */
function olderSalesText(sold: readonly MarketRecord[], areas: readonly string[], subject: HomeSubject, left: ReadonlySet<string>, today: string): string | null {
  const since = monthsBefore(today, LIMITS.months.moderate);
  const near = new Set(areas.map(areaKey));
  const older = sold.filter((sale) => sale.soldOn !== null && sale.soldOn < since && near.has(areaKey(sale.area)) && !left.has(addressKey(sale.address)) && !mayBeHome(subject, sale) && isSimilar(factsOf(sale), subject));
  const homes = new Set(older.map(({ address }) => addressKey(address))).size;
  if (homes === 0) return null;
  const latest = older.map(({ soldOn }) => soldOn ?? "").sort().pop() ?? "";
  return `Your records also have ${homes === 1 ? "a similar home" : `${homes} similar homes`} nearby that sold more than ${LIMITS.months.moderate} months ago, ${homes === 1 ? "" : "the latest "}on ${dayText(latest)}. ${homes === 1 ? "It is" : "They are"} not suggested. You can still add one by hand.`;
}

function suggestListings({ valuation, lookedUp, lookupSource, today }: SuggestionInput, sales: readonly MarketRecord[], forSale: readonly SuggestedHome[]): SuggestedHome[] {
  const { property, comparables } = valuation;
  const fromRecords = forSale.map(({ key, home: { address, price, sqft } }) => ({ id: key, address, price, sqft, distanceMiles: null, daysOnMarket: null, kind: "asking", source: "entered" } as const));
  const known = [...asPricingComparables(comparables), ...fromRecords];
  const found = lookedUp.flatMap((listing, index) => (listing.listing_price === null || listing.listing_price <= 0 ? [] : [{ listing, index, price: listing.listing_price }]));
  const rest = joinComparables(known, found.map(({ listing, index, price }) => ({ id: String(index), address: listing.formatted_address, price, sqft: listing.square_footage, distanceMiles: listing.distance_miles, daysOnMarket: null, kind: "asking", source: "lookup" }))).comparables;
  const left = new Set(rest.filter(({ source }) => source === "lookup").map(({ id }) => id));
  const taken = new Set([addressKey(property.address), ...sales.map(({ address }) => addressKey(address))]);
  return found.flatMap(({ listing, index, price }): SuggestedHome[] => {
    const home: NewComparable = { address: listing.formatted_address, kind: "asking", price, soldOn: null, sqft: listing.square_footage || null, bedrooms: listing.bedrooms, bathrooms: listing.bathrooms, distanceMiles: listing.distance_miles, source: lookupSource };
    if (!left.has(String(index)) || taken.has(addressKey(listing.formatted_address)) || !isSimilar(home, property)) return [];
    const { facts, missing } = factsText({ ...listing, square_footage: home.sqft }, property, today, ["distance", ...SHARED_FACTS, "recency"]);
    return [{ key: `lookup-${index}`, home, why: sentence(facts), missing: property.propertyType === undefined ? missing : [...missing, "property type"] }];
  }).slice(0, MAX_SUGGESTIONS);
}

export function suggestComparables(input: SuggestionInput): Suggestions {
  const { valuation: { property, comparables }, marketRecords, today } = input;
  const subject = { ...property, title: property.address };
  const { areas, inArea, ownCount, similar: close } = nearbySales(marketRecords, subject, today);
  const sold = marketRecords.filter(({ kind }) => kind === "sold");
  const there = new Set(comparables.map(({ address }) => addressKey(address)));
  const sales = closestFirst(close.filter(({ address }) => !there.has(addressKey(address))).map((sale) => ({ ...homeOfRecord(sale), sale })), property, today).map(({ sale }) => suggestSale(sale, property, today));
  const { forSale, forSaleCount, forSaleNote } = findForSale(marketRecords, subject, there, today);
  return {
    sales: sales.slice(0, MAX_SUGGESTIONS),
    matchCount: sales.length,
    listings: suggestListings(input, inArea, forSale),
    forSale,
    forSaleCount,
    forSaleNote,
    noSales: sales.length > 0 ? null : whyNoSales({ sold, areas, inArea: inArea.length, ownSales: ownCount, close: close.length }, property),
    olderSales: close.length >= MIN_SALES ? null : olderSalesText(sold, areas, subject, new Set([...Array.from(there), ...inArea.map(({ address }) => addressKey(address))]), today),
  };
}

/** Every imported sale that matches a valuation's property, and those the agent already has in it, for the map. */
export function matchingSales({ property, comparables }: Pick<Valuation, "property" | "comparables">, marketRecords: readonly MarketRecord[], today: string): MarketRecord[] {
  const { inArea, similar } = nearbySales(marketRecords, { ...property, title: property.address }, today);
  const [used, matching] = [new Set(comparables.filter(({ kind }) => kind === "sold").map(({ address }) => addressKey(address))), new Set(similar)];
  return inArea.filter((sale) => matching.has(sale) || used.has(addressKey(sale.address)));
}

/** What "matches" means, in words, for the page. */
export const MATCH_RULE = `A sale matches when it is in the same ZIP code or town, sold in the last ${LIMITS.months.moderate} months, and is within ${LIMITS.sizePercent.moderate}% in size and one bedroom and one bathroom of the property. A home known to be another property type does not match.`;

/** "RentCast listings, looked up Dec 3, 2026": as it is kept with the home and printed in the sources. */
export const lookupSourceText = (asOf: string | null | undefined): string => `RentCast listings, ${formatAsOf(asOf) === null ? "date not reported" : `looked up ${formatAsOf(asOf)}`}`;

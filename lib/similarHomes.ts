/**
 * lib/similarHomes.ts
 *
 * The one meaning of "a similar home nearby", for a valuation's suggestions,
 * for how long similar homes took to sell and for the homes a listing competes
 * with: in the same ZIP code or town, within a quarter in size, within one
 * bedroom and one bathroom, and not known to be another type of home. A figure
 * that is missing rules nothing out; whoever shows the home says it is missing.
 *
 * Everything comes from the agency's own imported files. They are not the
 * whole market, and nothing here says they are.
 */

import { sizeDifferencePercent } from "./comparableRelevance";
import { areAreasApart, areaKey, areasOf, areasOfProperty, daysBefore, figureOf, lastConfirmed, listedSince, mayBeHome, mayBeListed, salesIn, type MarketFigure, type MarketRecord } from "./marketRecords";
import { isOtherType } from "./propertyTypes";
import { LIMITS } from "./valuationRange";
import { addressKey } from "./valuations";

export const MAX_ROOM_GAP = 1;
/** A home for sale that no file has named for this long may have sold or been withdrawn since. */
export const CONFIRMED_DAYS = 30;

export interface HomeFacts {
  sqft: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  propertyType?: string | null;
}

export interface HomeSubject extends HomeFacts {
  title: string;
  locality: string;
}

const gapOf = (a: number | null, b: number | null): number | null => (a === null || b === null ? null : Math.abs(a - b));
const isWithin = (value: number | null, most: number): boolean => value === null || value <= most;

export function isSimilar(home: HomeFacts, subject: HomeFacts): boolean {
  const size = sizeDifferencePercent(home.sqft, subject.sqft);
  return !isOtherType(home.propertyType, subject.propertyType)
    && isWithin(size === null ? null : Math.abs(size), LIMITS.sizePercent.moderate)
    && isWithin(gapOf(home.bedrooms, subject.bedrooms), MAX_ROOM_GAP)
    && isWithin(gapOf(home.bathrooms, subject.bathrooms), MAX_ROOM_GAP);
}

/** What "similar" means, for the page. */
export const SIMILAR_RULE = `Similar means in the same ZIP code or town, within ${LIMITS.sizePercent.moderate}% in size, one bedroom and one bathroom, and not known to be another type of home.`;

export const factsOf = ({ sqft, bedrooms, bathrooms, propertyType }: Pick<MarketRecord, "sqft" | "bedrooms" | "bathrooms" | "propertyType">): HomeFacts =>
  ({ sqft, bedrooms: bedrooms ?? null, bathrooms: bathrooms ?? null, propertyType });

/** One record for each home: the one the most recent day speaks for. */
function newestOf(records: readonly MarketRecord[], dayOf: (record: MarketRecord) => string): MarketRecord[] {
  const newest = new Map<string, MarketRecord>();
  records.forEach((record) => {
    const other = newest.get(addressKey(record.address));
    if (other === undefined || dayOf(record) > dayOf(other)) newest.set(addressKey(record.address), record);
  });
  return Array.from(newest.values());
}

export interface NearbySales {
  /** The areas with records the home lies in. */
  areas: readonly string[];
  /** Every sale in the records, wherever it was. */
  soldCount: number;
  /** One sale for each home that sold nearby within the year, this home left out. */
  inArea: MarketRecord[];
  /** How many of the recent ones are of this home itself. */
  ownCount: number;
  similar: MarketRecord[];
}

export function nearbySales(records: readonly MarketRecord[], subject: HomeSubject, today: string): NearbySales {
  const sold = records.filter(({ kind }) => kind === "sold");
  const areas = areasOfProperty(subject, areasOf(sold));
  const recent = newestOf(areas.flatMap((area) => salesIn(sold, area, LIMITS.months.moderate, today)), ({ soldOn }) => soldOn ?? "");
  const inArea = recent.filter((sale) => !mayBeHome(subject, sale));
  return { areas, soldCount: sold.length, inArea, ownCount: recent.length - inArea.length, similar: inArea.filter((sale) => isSimilar(factsOf(sale), subject)) };
}

/** What the home needs before anything can be called similar to it. Empty when it is known well enough. */
export const missingFacts = ({ sqft, bedrooms }: HomeFacts): string[] => [...(sqft === null ? ["living area"] : []), ...(bedrooms === null ? ["bedrooms"] : [])];

export interface SimilarDays {
  /** The median days on market; its value is null below MIN_SAMPLE. */
  figure: MarketFigure;
  /** Similar sales left out because their size or their days are not in the file. */
  leftOut: number;
  sources: string[];
}

/** How long similar homes took to sell in the last year. Only homes with a known size count: one without could be of any. Null while the home's own size is not known. */
export function similarDays(records: readonly MarketRecord[], subject: HomeSubject, today: string): SimilarDays | null {
  if (subject.sqft === null) return null;
  const { similar } = nearbySales(records, subject, today);
  const counted = similar.filter(({ sqft, daysOnMarket }) => sqft !== null && daysOnMarket !== null);
  return { figure: figureOf(counted, ({ daysOnMarket }) => daysOnMarket), leftOut: similar.length - counted.length, sources: Array.from(new Set(counted.map(({ source }) => source))) };
}

export interface CompetingHome {
  record: MarketRecord;
  /** The last day a file had it for sale. */
  asOf: string;
  /** It asked more before. `seenOn` is the day of the file that showed the lower price, or null where the file only names an original price. */
  cut: { from: number; seenOn: string | null } | null;
  /** What could not be compared. */
  missing: string[];
}

export interface CompetingHomes {
  /** For sale in a file of the last CONFIRMED_DAYS days. */
  current: CompetingHome[];
  /** Not in any file since: they may be gone. Never counted as competition. */
  unconfirmed: CompetingHome[];
  /** The newest day any of the current ones was confirmed. */
  asOf: string | null;
}

/** The price it asked before, from what the records still know. */
export function cutOf({ price, lastCut, previousPrice, originalPrice, importedOn }: Pick<MarketRecord, "price" | "lastCut" | "previousPrice" | "originalPrice" | "importedOn">): CompetingHome["cut"] {
  if (lastCut !== undefined && price < lastCut.from) return lastCut;
  if (previousPrice !== undefined && price < previousPrice) return { from: previousPrice, seenOn: importedOn };
  return originalPrice !== undefined && price < originalPrice ? { from: originalPrice, seenOn: null } : null;
}

const missingOf = ({ sqft, bedrooms, bathrooms }: HomeFacts, subject: HomeFacts): string[] => [
  ...(sqft === null && subject.sqft !== null ? ["size"] : []),
  ...(bedrooms === null && subject.bedrooms !== null ? ["bedrooms"] : []),
  ...(bathrooms === null && subject.bathrooms !== null ? ["bathrooms"] : []),
];

/**
 * What a record of the same street address says of a listing: that it is over.
 * A sale or an ending from before it was listed says nothing about it, and
 * neither does one in another town with a street of that name.
 */
export function hasEnded(listed: MarketRecord, later: MarketRecord): boolean {
  if (later.kind === "asking" || areAreasApart(listed.area, later.area)) return false;
  if (later.kind === "sold") return (later.soldOn ?? "") >= listedSince(listed);
  return later.importedOn > lastConfirmed(listed) && (later.offOn ?? later.importedOn) >= lastConfirmed(listed);
}

/** Similar homes for sale in the agency's files, the lowest price first. Null while too little is known of the home itself: every home would be similar. */
export function competingHomes(records: readonly MarketRecord[], subject: HomeSubject, today: string): CompetingHomes | null {
  if (missingFacts(subject).length > 0) return null;
  const asking = records.filter(({ kind }) => kind === "asking");
  // Two files can write one town in different capitals.
  const near = new Set(areasOfProperty(subject, areasOf(asking)).map(areaKey));
  const nearby = asking.filter((record) => near.has(areaKey(record.area)) && !mayBeListed(subject, record) && isSimilar(factsOf(record), subject));
  const nearbyKeys = new Set(nearby.map(({ address }) => addressKey(address)));
  const later = records.filter(({ kind, address }) => (kind === "sold" || kind === "off" || kind === "held") && nearbyKeys.has(addressKey(address)));
  // The same home can be on file under its ZIP code and under its town: a sale or an ending under one ends it under the other.
  const isGone = (home: MarketRecord): boolean => later.some((record) => addressKey(record.address) === addressKey(home.address) && hasEnded(home, record));
  const homes = newestOf(nearby.filter((home) => !isGone(home)), lastConfirmed)
    .map((record): CompetingHome => ({ record, asOf: lastConfirmed(record), cut: cutOf(record), missing: missingOf(factsOf(record), subject) }))
    .sort((a, b) => a.record.price - b.record.price || a.record.address.localeCompare(b.record.address));
  const since = daysBefore(today, CONFIRMED_DAYS);
  const current = homes.filter(({ asOf }) => asOf >= since);
  return { current, unconfirmed: homes.filter(({ asOf }) => asOf < since), asOf: current.map(({ asOf }) => asOf).sort().pop() ?? null };
}

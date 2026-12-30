/**
 * lib/marketOffices.ts
 *
 * Who lists what in an area, from the listing office the agency's files name:
 * each office's homes for sale, prices, reductions, sales and days on market,
 * and its share of the area. A share counts only homes whose office is known,
 * and says how many those are. It is the listing side alone: files rarely
 * name the buyer's office.
 */

import type { Listing } from "./listings";
import { MIN_SAMPLE, areaKey, daysBefore, mayBeListed, monthsBefore, salesIn, type MarketRecord, type PropertyAddress } from "./marketRecords";
import { median } from "./pricingStrategy";
import type { PropertyRecord } from "./propertyRecords";
import { addressKey } from "./valuations";

/** A listing in no newer file than this may be long gone, so it is not counted as for sale now. */
export const CURRENT_DAYS = 90;
/** A share made of fewer sales in either period moves too much with each one to be called a change. */
export const MIN_SHARE_SALES = 10;

const LEGAL_WORDS = /\b(llc|inc|incorporated|corp|corporation|co|company|ltd|lp|llp|the)\b/g;
/** "Sample Realty Group, LLC" and "SAMPLE REALTY GROUP" are one office. */
export const officeKey = (name: string): string => {
  const plain = name.toLowerCase().replace(/&/g, " and ").replace(/['’.]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  return plain.replace(LEGAL_WORDS, " ").replace(/\s+/g, " ").trim() || plain;
};

/** Every office the files name, as first written, in order. */
export function officesIn(records: readonly MarketRecord[]): string[] {
  const names = new Map<string, string>();
  records.forEach(({ office }) => { if (office !== undefined && !names.has(officeKey(office))) names.set(officeKey(office), office); });
  return Array.from(names.values()).sort((a, b) => a.localeCompare(b, "en-US", { sensitivity: "base" }));
}

/** The offices of the files that are the agency's own: those it chose, else the one with the agency's name. */
export function ownOfficesIn(records: readonly MarketRecord[], chosen: readonly string[], agencyName: string): string[] {
  const wanted = new Set((chosen.length > 0 ? chosen : [agencyName]).map(officeKey).filter((key) => key !== ""));
  return officesIn(records).filter((office) => wanted.has(officeKey(office)));
}

export type Owner = "ours" | "other" | "unknown";

export interface Ownership {
  ownerOf: (record: MarketRecord) => Owner;
  /** The agency's listing that a record is of. */
  listingOf: (record: Pick<MarketRecord, "address" | "area">) => Listing | null;
  /** An office of the files is known to be the agency's, so a share can be worked out. */
  isKnown: boolean;
}

interface OwnershipInput {
  ownOffices: readonly string[];
  listings: readonly Listing[];
  recordOf: (propertyId: string | null) => PropertyRecord | null;
}

const isWithAgency = ({ stage }: Listing): boolean => stage !== "lead" && stage !== "appointment";

export function ownershipOf({ ownOffices, listings, recordOf }: OwnershipInput): Ownership {
  const own = new Set(ownOffices.map(officeKey));
  const byAddress = new Map<string, { listing: Listing; property: PropertyAddress }[]>();
  listings.filter(isWithAgency).forEach((listing) => {
    const property = recordOf(listing.propertyId);
    if (property !== null) byAddress.set(addressKey(property.title), [...(byAddress.get(addressKey(property.title)) ?? []), { listing, property }]);
  });
  const listingOf: Ownership["listingOf"] = (record) => (byAddress.get(addressKey(record.address)) ?? []).find(({ property }) => mayBeListed(property, record))?.listing ?? null;
  const isOpenHere = (record: MarketRecord): boolean => { const listing = listingOf(record); return listing !== null && (listing.stage !== "closed" || record.kind === "sold"); };
  return {
    isKnown: own.size > 0,
    listingOf,
    // An office the file names says more than an address, once the agency's own is known.
    ownerOf: (record) => {
      if (record.office !== undefined && own.has(officeKey(record.office))) return "ours";
      if ((record.office === undefined || own.size === 0) && isOpenHere(record)) return "ours";
      return record.office === undefined ? "unknown" : "other";
    },
  };
}

/** Homes for sale as the newest files have them. */
export const forSaleNow = (records: readonly MarketRecord[], today: string): MarketRecord[] => {
  const oldest = daysBefore(today, CURRENT_DAYS);
  return records.filter(({ kind, importedOn }) => kind === "asking" && importedOn >= oldest);
};

/** The latest price reduction a file shows for a home for sale: against the file before, else against its original list price. */
export function reductionOf(record: MarketRecord): { from: number; basis: "file" | "original" } | null {
  if (record.kind !== "asking") return null;
  if (record.previousPrice !== undefined && record.previousPrice > record.price) return { from: record.previousPrice, basis: "file" };
  return record.originalPrice !== undefined && record.originalPrice > record.price ? { from: record.originalPrice, basis: "original" } : null;
}

export interface Share {
  ours: number;
  /** Homes whose office is known: what the share is of. */
  known: number;
  total: number;
  /** In percent; null where the agency's office is not known, or too few homes name theirs. */
  percent: number | null;
}

export function shareOf(records: readonly MarketRecord[], { ownerOf, isKnown }: Ownership, least = MIN_SAMPLE): Share {
  const owners = records.map(ownerOf);
  const [ours, known] = [owners.filter((owner) => owner === "ours").length, owners.filter((owner) => owner !== "unknown").length];
  return { ours, known, total: records.length, percent: isKnown && known >= least ? (ours / known) * 100 : null };
}

export interface ShareChange {
  area: string;
  now: Share & { percent: number };
  before: Share & { percent: number };
  /** In percentage points. */
  points: number;
  /** The last day of the newer period: the day the newest file with sales here came in. */
  to: string;
  source: string;
}

const dayBefore = (day: string): string => daysBefore(day, 1);

/**
 * The agency's share of an area's sales over some months against the same number of months before. The periods end on the
 * day of the newest file, not today: days without a file say nothing about a share. Null with too few sales in either.
 */
export function shareChange(records: readonly MarketRecord[], area: string, months: number, ownership: Ownership): ShareChange | null {
  const sold = records.filter((record) => record.kind === "sold" && areaKey(record.area) === areaKey(area));
  const newest = sold.reduce<MarketRecord | null>((last, sale) => (last === null || sale.importedOn > last.importedOn ? sale : last), null);
  if (newest === null) return null;
  const to = newest.importedOn;
  const [now, before] = [shareOf(salesIn(sold, area, months, to), ownership, MIN_SHARE_SALES), shareOf(salesIn(sold, area, months, dayBefore(monthsBefore(to, months))), ownership, MIN_SHARE_SALES)];
  if (now.percent === null || before.percent === null) return null;
  return { area, now: { ...now, percent: now.percent }, before: { ...before, percent: before.percent }, points: now.percent - before.percent, to, source: newest.source };
}

/** A median with how many homes it is of; null below MIN_SAMPLE. */
export interface OfficeFigure { value: number | null; count: number }
const figure = (values: readonly (number | null)[]): OfficeFigure => {
  const known = values.filter((value): value is number => value !== null);
  return { value: known.length < MIN_SAMPLE ? null : median(known), count: known.length };
};

export interface OfficeRow {
  key: string;
  office: string;
  isOurs: boolean;
  forSale: number;
  forSaleShare: number | null;
  asking: OfficeFigure;
  askingPerSqft: OfficeFigure;
  /** Homes for sale at a lower price than before, or than first asked. */
  reduced: number;
  sales: number;
  salesBefore: number;
  salesShare: number | null;
  salesShareBefore: number | null;
  soldPrice: OfficeFigure;
  days: OfficeFigure;
}

export interface AreaOffices {
  area: string;
  rows: OfficeRow[];
  /** How many homes name their office, of how many. */
  forSaleKnown: number;
  forSaleTotal: number;
  salesKnown: number;
  salesTotal: number;
  /** Too few sales the period before for a trend. */
  hasTrend: boolean;
  importedOn: string | null;
  sources: string[];
}

const isNamed = (record: MarketRecord): record is MarketRecord & { office: string } => record.office !== undefined;
const percentOf = (part: number, whole: number): number | null => (whole < MIN_SAMPLE ? null : (part / whole) * 100);

/** Every listing office in an area, the one with most homes for sale and sales first. `records` can be of one kind of home. */
export function areaOffices(records: readonly MarketRecord[], area: string, months: number, today: string, ownOffices: readonly string[]): AreaOffices {
  const here = records.filter((record) => areaKey(record.area) === areaKey(area));
  const own = new Set(ownOffices.map(officeKey));
  const [listed, sold, soldBefore] = [forSaleNow(here, today), salesIn(here, area, months, today), salesIn(here, area, months, dayBefore(monthsBefore(today, months)))];
  const [namedListed, namedSold, namedBefore] = [listed.filter(isNamed), sold.filter(isNamed), soldBefore.filter(isNamed)];
  const of = <T extends { office: string }>(list: readonly T[], key: string): T[] => list.filter(({ office }) => officeKey(office) === key);
  const rows = officesIn([...namedListed, ...namedSold, ...namedBefore]).map((office): OfficeRow => {
    const key = officeKey(office);
    const [forSale, sales, before] = [of(namedListed, key), of(namedSold, key), of(namedBefore, key)];
    return {
      key, office, isOurs: own.has(key),
      forSale: forSale.length, forSaleShare: percentOf(forSale.length, namedListed.length),
      asking: figure(forSale.map(({ price }) => price)), askingPerSqft: figure(forSale.map(({ price, sqft }) => (sqft === null ? null : price / sqft))),
      reduced: forSale.filter((record) => reductionOf(record) !== null).length,
      sales: sales.length, salesBefore: before.length, salesShare: percentOf(sales.length, namedSold.length), salesShareBefore: percentOf(before.length, namedBefore.length),
      soldPrice: figure(sales.map(({ price }) => price)), days: figure(sales.map(({ daysOnMarket }) => daysOnMarket)),
    };
  }).sort((a, b) => (b.forSale + b.sales) - (a.forSale + a.sales) || a.office.localeCompare(b.office));
  const used = [...listed, ...sold];
  return {
    area, rows, forSaleKnown: namedListed.length, forSaleTotal: listed.length, salesKnown: namedSold.length, salesTotal: sold.length,
    hasTrend: namedSold.length >= MIN_SAMPLE && namedBefore.length >= MIN_SAMPLE,
    importedOn: used.map(({ importedOn }) => importedOn).sort().pop() ?? null,
    sources: Array.from(new Set(used.map(({ source }) => source).filter((source) => source !== ""))),
  };
}

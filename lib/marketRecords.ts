/**
 * lib/marketRecords.ts
 *
 * The agency's own market records, imported from files it has the right to
 * use: homes that sold and homes for sale, by area. From them come the local
 * medians, each with how many homes it is made of and the days they sold
 * between. A median of too few homes is not shown at all.
 *
 * An area is a ZIP code or a town as the file names it. Records say what a
 * home cost and how long it took to sell, never anything about who lives there.
 *
 * Stored data is external data: every field is checked on the way in, and a
 * damaged record is left out without costing the rest.
 */

import { MAX_KEPT } from "./keptLimit";
import { isStateCode } from "./kitchenRenovation/stateLabor";
import { amount, asRecord, asText, isDay, price, tidy, type TypicalDays } from "./listings";
import { median } from "./pricingStrategy";
import { formatAsOf } from "./sourceMeta";
import { MAX_ADDRESS_LENGTH, MAX_SOURCE_LENGTH, MAX_SQFT, addressKey } from "./valuations";

/** Fewer homes than this and a median says more about them than about the area. */
export const MIN_SAMPLE = 5;
export const MAX_MARKET_RECORDS = 2000;
export const MAX_AREA_LENGTH = 60;
export const MAX_MARKET_DAYS = 10_000;
/** How far back the local typical days on market looks. */
export const TYPICAL_MONTHS = 12;

export const MARKET_PERIODS = [3, 6, 12] as const;
export type MarketPeriod = (typeof MARKET_PERIODS)[number];

export interface NewMarketRecord {
  address: string;
  area: string;
  kind: "sold" | "asking";
  /** What it sold for, or what it asks. */
  price: number;
  /** YYYY-MM-DD. Every sold home has one; a home for sale never does. */
  soldOn: string | null;
  sqft: number | null;
  /** For a home for sale, as it stood on the day of the import. */
  daysOnMarket: number | null;
  /** Where the file comes from, as the agent named it. */
  source: string;
}

export interface MarketRecord extends NewMarketRecord {
  id: string;
  /** The file it came in with, so a whole file can be taken out again. */
  importId: string;
  /** YYYY-MM-DD */
  importedOn: string;
}

// ---------------------------------------------------------------------------
// Areas
// ---------------------------------------------------------------------------

const ZIP = /^(\d{5})(?:-?\d{4})?$/;
/** A spreadsheet drops the first zero of a ZIP code in the Northeast. */
const SHORT_ZIP = /^\d{4}$/;

/** The area as it is kept: a ZIP code in five digits, anything else as written. */
export function areaName(text: string): string {
  const typed = tidy(text, MAX_AREA_LENGTH);
  if (SHORT_ZIP.test(typed)) return `0${typed}`;
  return ZIP.exec(typed)?.[1] ?? typed;
}

interface Place {
  city: string;
  state: string;
}

/** "Austin, TX 78701" is the city Austin in TX. */
function placeOf(text: string): Place {
  const withoutZip = text.trim().replace(/[,\s]*\d{5}(-\d{4})?$/, "");
  const state = /(?:^|[,\s])([A-Za-z]{2})$/.exec(withoutZip);
  // SANTA FE is a town: only a real state counts as one.
  const hasState = state !== null && isStateCode(state[1].toUpperCase()) && (state[1] === state[1].toUpperCase() || withoutZip.includes(","));
  const rest = hasState ? withoutZip.slice(0, state.index) : withoutZip;
  const parts = rest.split(",").map((part) => part.trim()).filter((part) => part !== "");
  return { city: (parts[parts.length - 1] ?? "").toLowerCase(), state: hasState ? state[1].toLowerCase() : "" };
}

const isSamePlace = (a: Place, b: Place): boolean => a.city !== "" && a.city === b.city && (a.state === "" || b.state === "" || a.state === b.state);
const areaKey = (area: string): string => area.toLowerCase();

/** Every area with a record, as first written, in order. */
export function areasOf(records: readonly Pick<MarketRecord, "area">[]): string[] {
  const names = new Map<string, string>();
  records.forEach(({ area }) => { if (!names.has(areaKey(area))) names.set(areaKey(area), area); });
  return Array.from(names.values()).sort((a, b) => a.localeCompare(b, "en-US", { numeric: true }));
}

/** The areas with records a property lies in, the closest first: its ZIP code, then its town however it is written. */
export function areasOfProperty(property: { title: string; locality: string }, areas: readonly string[]): string[] {
  const locality = property.locality.trim();
  // An address typed as one line has its town after the street.
  const where = locality !== "" ? locality : property.title.split(",").slice(1).join(",");
  const zip = /(\d{5})(?:-\d{4})?\s*$/.exec(where)?.[1] ?? null;
  const place = placeOf(where);
  return [...areas.filter((area) => area === zip), ...areas.filter((area) => !ZIP.test(area) && isSamePlace(placeOf(area), place))];
}

// ---------------------------------------------------------------------------
// Adding records
// ---------------------------------------------------------------------------

const homeKey = ({ address, area }: Pick<NewMarketRecord, "address" | "area">): string => `${addressKey(address)}|${areaKey(area)}`;
/** One sale of one home, or its being for sale. A home that sold twice has two. */
export const recordKey = (record: Pick<NewMarketRecord, "address" | "area" | "kind" | "soldOn">): string => `${homeKey(record)}|${record.kind}|${record.soldOn ?? ""}`;

const MS_PER_DAY = 86_400_000;
const daysBefore = (day: string, days: number): string => new Date(Date.parse(`${day}T00:00:00Z`) - days * MS_PER_DAY).toISOString().slice(0, 10);

/** A home for sale gives way to newer word of that listing: how it stands now, or its sale. A sale from before it was listed says nothing about it. */
const endsListing = (home: NewMarketRecord, listing: MarketRecord): boolean =>
  home.kind === "asking" || (home.soldOn !== null && home.soldOn >= daysBefore(listing.importedOn, listing.daysOnMarket ?? 0));

/** The homes for sale in the list that a new record takes the place of. */
export const replacedBy = (home: NewMarketRecord, list: readonly MarketRecord[]): MarketRecord[] =>
  list.filter((record) => record.kind === "asking" && homeKey(record) === homeKey(home) && endsListing(home, record));

/** The list with a file's homes added. */
export function addMarketRecords(list: readonly MarketRecord[], homes: readonly NewMarketRecord[], importId: string, importedOn: string): MarketRecord[] {
  const forSale = list.filter(({ kind }) => kind === "asking");
  const replaced = new Set(homes.flatMap((home) => replacedBy(home, forSale)).map(({ id }) => id));
  const kept = list.filter(({ id }) => !replaced.has(id));
  return [...kept, ...homes.map((home, index) => ({ ...home, id: `${importId}-${index + 1}`, importId, importedOn }))];
}

export interface MarketImport {
  importId: string;
  importedOn: string;
  source: string;
  soldCount: number;
  askingCount: number;
}

/** The files that were imported, the newest first. */
export function importsOf(records: readonly MarketRecord[]): MarketImport[] {
  const imports = records.reduce((found, { importId, importedOn, source, kind }) => {
    const entry = found.get(importId) ?? { importId, importedOn, source, soldCount: 0, askingCount: 0 };
    return new Map(found.set(importId, kind === "sold" ? { ...entry, soldCount: entry.soldCount + 1 } : { ...entry, askingCount: entry.askingCount + 1 }));
  }, new Map<string, MarketImport>());
  return Array.from(imports.values()).reverse().sort((a, b) => b.importedOn.localeCompare(a.importedOn));
}

export const withoutImport = (records: readonly MarketRecord[], importId: string): MarketRecord[] => records.filter((record) => record.importId !== importId);

// ---------------------------------------------------------------------------
// The medians
// ---------------------------------------------------------------------------

/** A median with what it rests on. `value` is null below MIN_SAMPLE: there is too little to say. */
export interface MarketFigure {
  value: number | null;
  count: number;
  /** The first and the last day the homes behind it sold. */
  from: string | null;
  to: string | null;
}

export interface AreaFigures {
  area: string;
  price: MarketFigure;
  pricePerSqft: MarketFigure;
  days: MarketFigure;
}

/** The same day `months` months earlier, or the last day of that month where it has no such day. */
export function monthsBefore(today: string, months: number): string {
  const [year, month, day] = today.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month - months, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 - months, Math.min(day, lastDay))).toISOString().slice(0, 10);
}

function figureOf(sales: readonly MarketRecord[], read: (sale: MarketRecord) => number | null): MarketFigure {
  const used = sales.flatMap((sale) => { const value = read(sale); return value === null ? [] : [{ value, soldOn: sale.soldOn ?? "" }]; });
  const days = used.map(({ soldOn }) => soldOn).sort();
  return { value: used.length < MIN_SAMPLE ? null : median(used.map(({ value }) => value)), count: used.length, from: days[0] ?? null, to: days[days.length - 1] ?? null };
}

/** The homes in an area that sold in the last `months` months. */
export function salesIn(records: readonly MarketRecord[], area: string, months: number, today: string): MarketRecord[] {
  const since = monthsBefore(today, months);
  return records.filter((record) => record.kind === "sold" && areaKey(record.area) === areaKey(area) && record.soldOn !== null && record.soldOn >= since && record.soldOn <= today);
}

/** What homes sold for and how long they took. Homes still for sale are left out: their price is asked and their days are not over. */
export function areaFigures(records: readonly MarketRecord[], area: string, months: number, today: string): AreaFigures {
  const sales = salesIn(records, area, months, today);
  return {
    area,
    price: figureOf(sales, (sale) => sale.price),
    pricePerSqft: figureOf(sales, (sale) => (sale.sqft === null ? null : sale.price / sale.sqft)),
    days: figureOf(sales, (sale) => sale.daysOnMarket),
  };
}

const dayText = (day: string | null): string => formatAsOf(day) ?? "a day not given";
/** "14 sales, Jan 5, 2026 to Dec 10, 2026" */
export function sampleText({ count, from, to }: MarketFigure): string {
  if (count === 0) return "No sales";
  return `${count} ${count === 1 ? "sale" : "sales"}, ${from === to ? dayText(from) : `${dayText(from)} to ${dayText(to)}`}`;
}

/** The local typical days on market around a property, from the agency's records. Null when there are too few. */
export function typicalFromRecords(records: readonly MarketRecord[], property: { title: string; locality: string } | null, today: string, isSample: boolean): TypicalDays | null {
  // A ZIP code with too few sales gives way to the town around it.
  const areas = property === null ? [] : areasOfProperty(property, areasOf(records));
  const found = areas.map((name) => areaFigures(records, name, TYPICAL_MONTHS, today)).find((figures) => figures.days.value !== null);
  if (found === undefined || found.days.value === null) return null;
  const { area, days } = found;
  const sources = Array.from(new Set(salesIn(records, area, TYPICAL_MONTHS, today).filter((sale) => sale.daysOnMarket !== null).map(({ source }) => source))).join(", ");
  return { days: found.days.value, basis: `median in ${area} from ${sampleText(days)}, ${sources}`, kind: isSample ? "sample" : "records" };
}

export interface PastMedianHome {
  record: MarketRecord;
  days: number;
  typical: MarketFigure & { value: number };
}

/** Homes for sale in the records that had been listed longer than the median in their area on the day of the import, the longest over it first. */
export function pastMedian(records: readonly MarketRecord[], today: string): PastMedianHome[] {
  const typical = new Map(areasOf(records).map((area) => [areaKey(area), areaFigures(records, area, TYPICAL_MONTHS, today).days] as const));
  return records.flatMap((record): PastMedianHome[] => {
    const figure = typical.get(areaKey(record.area));
    if (record.kind !== "asking" || record.daysOnMarket === null || figure === undefined || figure.value === null || record.daysOnMarket <= figure.value) return [];
    return [{ record, days: record.daysOnMarket, typical: { ...figure, value: figure.value } }];
  }).sort((a, b) => (b.days - b.typical.value) - (a.days - a.typical.value));
}

// ---------------------------------------------------------------------------
// Stored records
// ---------------------------------------------------------------------------

function parseMarketRecord(raw: unknown): MarketRecord | null {
  const r = asRecord(raw);
  const address = tidy(asText(r.address), MAX_ADDRESS_LENGTH);
  const area = areaName(asText(r.area));
  const value = price(r.price);
  const kind = r.kind === "sold" || r.kind === "asking" ? r.kind : null;
  const soldOn = kind === "sold" && isDay(r.soldOn) ? r.soldOn : null;
  const [id, importId] = [asText(r.id), asText(r.importId)];
  if (id === "" || importId === "" || address === "" || area === "" || value === null || kind === null || !isDay(r.importedOn)) return null;
  if (kind === "sold" && soldOn === null) return null;
  return {
    id, importId, importedOn: r.importedOn, address, area, kind, price: value, soldOn,
    sqft: amount(r.sqft, MAX_SQFT, 1), daysOnMarket: amount(r.daysOnMarket, MAX_MARKET_DAYS), source: tidy(asText(r.source), MAX_SOURCE_LENGTH),
  };
}

export function parseMarketRecords(raw: string | null): MarketRecord[] {
  try {
    const stored: unknown = JSON.parse(raw ?? "null");
    if (!Array.isArray(stored)) return [];
    const seen = new Set<string>();
    return stored
      .map(parseMarketRecord)
      .filter((record): record is MarketRecord => record !== null && !seen.has(record.id) && Boolean(seen.add(record.id)))
      .slice(0, MAX_KEPT);
  } catch {
    return [];
  }
}

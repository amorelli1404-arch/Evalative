/**
 * lib/marketRecords.ts
 *
 * The agency's own market records, imported from files it has the right to
 * use: homes that sold, homes for sale and listings that ended unsold, by area. From them come the local
 * medians, each with how many homes it is made of and the days they sold
 * between. A median of too few homes is not shown at all. Homes under contract
 * or not on the market yet are kept only to know that a broker has them.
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
import { readPropertyType, type PropertyType } from "./propertyTypes";
import { remember } from "./remember";
import { formatAsOf } from "./sourceMeta";
import { MAX_ADDRESS_LENGTH, MAX_ROOMS, MAX_SOURCE_LENGTH, MAX_SQFT, addressKey } from "./valuations";

/** Fewer homes than this and a median says more about them than about the area. */
export const MIN_SAMPLE = 5;
export const MAX_MARKET_RECORDS = MAX_KEPT;
export const MAX_AREA_LENGTH = 60;
export const MAX_OFFICE_LENGTH = 80;
export const MAX_MARKET_DAYS = 10_000;
/** How far back the local typical days on market looks. */
export const TYPICAL_MONTHS = 12;

export const MARKET_PERIODS = [3, 6, 12] as const;
export type MarketPeriod = (typeof MARKET_PERIODS)[number];

/** How a listing ended without a sale. */
export const OFF_STATUSES = { expired: "Expired", withdrawn: "Withdrawn", cancelled: "Cancelled" } as const;
export type OffStatus = keyof typeof OFF_STATUSES;

export interface NewMarketRecord {
  address: string;
  area: string;
  /** "held" is under contract, coming soon or on hold; "off" is a listing that ended without a sale. */
  kind: "sold" | "asking" | "held" | "off";
  /** What it sold for, or what it asks or last asked. */
  price: number;
  /** YYYY-MM-DD. Every sold home has one; a home for sale never does. */
  soldOn: string | null;
  sqft: number | null;
  /** Only where the file has the columns. */
  bedrooms?: number;
  bathrooms?: number;
  /** Only where the file names a type that is recognized. */
  propertyType?: PropertyType;
  /** For a home for sale, as it stood on the day of the import. */
  daysOnMarket: number | null;
  /** Where the file comes from, as the agent named it. */
  source: string;
  /** The last list price of a home that sold, and what a home was first listed for. Only where the file has the column. */
  listPrice?: number;
  originalPrice?: number;
  /** How and when an unsold listing ended. */
  offStatus?: OffStatus;
  offOn?: string;
  /** The listing office or broker and where the home stands, as the file gives them. Only where it has the columns; a place is never guessed. */
  office?: string;
  latitude?: number;
  longitude?: number;
}

export interface MarketRecord extends NewMarketRecord {
  id: string;
  /** The file it came in with, so a whole file can be taken out again. */
  importId: string;
  /** YYYY-MM-DD */
  importedOn: string;
  /** What a home for sale asked in the file before. Left out when it was not in one. */
  previousPrice?: number;
  /** For a home for sale: the last time its price was lower than in the file before, what it asked until then and the day of the file that showed it. */
  lastCut?: { from: number; seenOn: string };
  /** The last import that still had this home for sale and said nothing new about it, YYYY-MM-DD. */
  confirmedOn?: string;
  /** The files that confirmed it (fileKeyOf), so that one of them imported again is not taken for a newer one. */
  confirmedIn?: string[];
  /** The files whose word of this home it took the place of, by what is in them (fileKeyOf). */
  olderFiles?: string[];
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
export const areaKey = (area: string): string => area.toLowerCase();

interface Whereabouts {
  zip: string | null;
  place: Place;
}

export const zipIn = (text: string): string | null => /(\d{5})(?:-\d{4})?\s*$/.exec(text)?.[1] ?? null;
/** An address typed as one line has its town after the street. */
const localityOf = ({ title, locality }: PropertyAddress): string => (locality.trim() !== "" ? locality.trim() : title.split(",").slice(1).join(","));
const areaWhereabouts = (area: string): Whereabouts => (ZIP.test(area) ? { zip: area, place: { city: "", state: "" } } : { zip: null, place: placeOf(area) });

/** Both are known and they differ: two homes in two towns. */
function isElsewhere(a: Whereabouts, b: Whereabouts): boolean {
  if (a.zip !== null && b.zip !== null) return a.zip !== b.zip;
  return a.place.city !== "" && b.place.city !== "" && !isSamePlace(a.place, b.place);
}

/** The same for the areas of two records. A ZIP code and a town can be one place, so they are not apart. */
export const areAreasApart = (a: string, b: string): boolean => isElsewhere(areaWhereabouts(a), areaWhereabouts(b));

export interface PropertyAddress {
  title: string;
  locality: string;
}

/** The area a home is counted under when nothing has to be imported for it: its own ZIP code, else its town. Null when its address names neither. */
export function homeAreaOf(property: PropertyAddress): string | null {
  const where = localityOf(property);
  const { city, state } = placeOf(where);
  return zipIn(where) ?? (city === "" ? null : `${city.replace(/(^|[\s-])[a-z]/g, (letter) => letter.toUpperCase())}${state === "" ? "" : `, ${state.toUpperCase()}`}`);
}

const whereaboutsOf = (property: PropertyAddress): Whereabouts => ({ zip: zipIn(localityOf(property)), place: placeOf(localityOf(property)) });

/** Two ZIP codes or two cities that are both known and differ. */
export const isInAnotherPlace = (a: PropertyAddress, b: PropertyAddress): boolean => isElsewhere(whereaboutsOf(a), whereaboutsOf(b));

/** Whether a home is surely not in an area somebody named. A name alone can be a neighborhood of the home's town, so it takes two ZIP codes that differ or a town named with its state. */
export function isOutsideArea(home: PropertyAddress, area: string): boolean {
  const [a, b] = [whereaboutsOf(home), whereaboutsOf({ title: "", locality: area })];
  return ((a.zip !== null && b.zip !== null) || b.place.state !== "") && isElsewhere(a, b);
}

/** Whether a record can be of this property. Where one has a ZIP code and the other a town, the street address decides. */
export const mayBeHome = (property: PropertyAddress, record: Pick<MarketRecord, "address" | "area">): boolean =>
  addressKey(property.title) === addressKey(record.address)
  && !isElsewhere(whereaboutsOf(property), areaWhereabouts(record.area));

/**
 * The same, for the question whether a broker has it listed. A file may name a
 * neighborhood where the property has its town, so only two ZIP codes or two
 * states that differ tell two homes with one street address apart.
 */
export function mayBeListed(property: PropertyAddress, record: Pick<MarketRecord, "address" | "area">): boolean {
  if (addressKey(property.title) !== addressKey(record.address)) return false;
  const [a, b] = [whereaboutsOf(property), areaWhereabouts(record.area)];
  if (a.zip !== null && b.zip !== null) return a.zip === b.zip;
  return a.place.state === "" || b.place.state === "" || a.place.state === b.place.state;
}

const AREA_ORDER = new Intl.Collator("en-US", { numeric: true });
/** Every area with a record, as first written, in order. */
export function areasOf(records: readonly Pick<MarketRecord, "area">[]): string[] {
  const names = new Map<string, string>();
  records.forEach(({ area }) => { if (!names.has(areaKey(area))) names.set(areaKey(area), area); });
  return Array.from(names.values()).sort(AREA_ORDER.compare);
}

/** For many properties: the areas with records each one lies in, the closest first: its ZIP code, then its town however it is written. */
export function areaFinder(areas: readonly string[]): (property: PropertyAddress) => readonly string[] {
  const towns = areas.filter((area) => !ZIP.test(area)).map((area) => ({ area, place: placeOf(area) }));
  const known = new Map<string, readonly string[]>();
  return (property) => {
    const where = localityOf(property);
    const found = known.get(where);
    if (found !== undefined) return found;
    const [zip, place] = [zipIn(where), placeOf(where)];
    const around = [...areas.filter((area) => area === zip), ...towns.filter((town) => isSamePlace(town.place, place)).map(({ area }) => area)];
    known.set(where, around);
    return around;
  };
}

/** The same for one property. */
export const areasOfProperty = (property: PropertyAddress, areas: readonly string[]): readonly string[] => areaFinder(areas)(property);

// ---------------------------------------------------------------------------
// Adding records
// ---------------------------------------------------------------------------

export const homeKey = ({ address, area }: Pick<NewMarketRecord, "address" | "area">): string => `${addressKey(address)}|${areaKey(area)}`;
/** One sale of one home, its being for sale, or its listing having ended. A home that sold twice has two. */
export const recordKey = (record: Pick<NewMarketRecord, "address" | "area" | "kind" | "soldOn">): string => `${homeKey(record)}|${record.kind}|${record.soldOn ?? ""}`;

/** What there is one of in the records: each sale of a home, and how its listing stands. */
export const standingKey = (record: Pick<NewMarketRecord, "address" | "area" | "kind" | "soldOn">): string => (record.kind === "sold" ? recordKey(record) : `${homeKey(record)}|listing`);

const MS_PER_DAY = 86_400_000;
export const daysBefore = remember((day: string, days: number): string => new Date(Date.parse(`${day}T00:00:00Z`) - days * MS_PER_DAY).toISOString().slice(0, 10));

/** The first day a listing can have been on the market, as far as its record says. */
export const listedSince = (listing: Pick<MarketRecord, "importedOn" | "daysOnMarket">): string => daysBefore(listing.importedOn, listing.daysOnMarket ?? 0);

/** A listing gives way to newer word of it: how it stands now, or its sale. A sale from before it was listed says nothing about it. */
const endsListing = (home: NewMarketRecord, listing: MarketRecord): boolean =>
  home.kind !== "sold" || (home.soldOn !== null && home.soldOn >= listedSince(listing));

/** The listings in the list, whatever became of them, that a new record takes the place of. */
export const replacedBy = (home: NewMarketRecord, list: readonly MarketRecord[]): MarketRecord[] =>
  list.filter((record) => record.kind !== "sold" && homeKey(record) === homeKey(home) && endsListing(home, record));

/** Coordinates in the United States; "0, 0" is how a file leaves them out. Both or neither. */
export function placeIn(latitude: unknown, longitude: unknown): { latitude: number; longitude: number } | null {
  const [north, west] = [typeof latitude === "number" ? amount(latitude, 72, 13) : null, typeof longitude === "number" ? amount(longitude, 180, -180) : null];
  return north === null || west === null || (west > -64 && west < 144) ? null : { latitude: north, longitude: west };
}

/** Where a home stands and what kind it is do not change with its listing: a newer file without the columns keeps them. */
function lastingFacts(home: NewMarketRecord, before: readonly MarketRecord[]): Pick<MarketRecord, "propertyType" | "latitude" | "longitude"> {
  const typed = home.propertyType ?? before.find(({ propertyType }) => propertyType !== undefined)?.propertyType;
  const placed = home.latitude !== undefined ? home : before.find(({ latitude }) => latitude !== undefined);
  return { ...(typed !== undefined && { propertyType: typed }), ...(placed?.latitude !== undefined && { latitude: placed.latitude, longitude: placed.longitude }) };
}
/** What is known of a home's last price cut once a newer file has it. Back at the old price or above, there is no cut any more. */
function cutAfter(home: NewMarketRecord, before: readonly MarketRecord[], importedOn: string): Pick<MarketRecord, "lastCut"> {
  if (home.kind !== "asking") return {};
  const asked = before.find(({ kind }) => kind === "asking" || kind === "held")?.price;
  if (asked !== undefined && home.price < asked) return { lastCut: { from: asked, seenOn: importedOn } };
  const known = before.find(({ lastCut }) => lastCut !== undefined)?.lastCut;
  return known !== undefined && home.price < known.from ? { lastCut: known } : {};
}

/** Homes for sale that a newer file still has, with nothing new about them: `keys` is their homeKey. The file is kept with them also on a day they were confirmed on before. */
export const confirmListed = (list: readonly MarketRecord[], keys: ReadonlySet<string>, day: string, fileKey: string): MarketRecord[] =>
  list.map((record) => (record.kind === "asking" && keys.has(homeKey(record))
    ? { ...record, ...(day > (record.confirmedOn ?? record.importedOn) && { confirmedOn: day }), confirmedIn: Array.from(new Set([...(record.confirmedIn ?? []), fileKey])).slice(-MAX_OLDER_FILES) }
    : record));
/** The last day the records can say this home was for sale. */
export const lastConfirmed = ({ importedOn, confirmedOn }: Pick<MarketRecord, "importedOn" | "confirmedOn">): string => (confirmedOn !== undefined && confirmedOn > importedOn ? confirmedOn : importedOn);

/** The list with a file's homes added. */
export function addMarketRecords(list: readonly MarketRecord[], homes: readonly NewMarketRecord[], importId: string, importedOn: string): MarketRecord[] {
  const listed = list.filter(({ kind }) => kind !== "sold");
  const added = homes.map((home, index) => {
    const before = replacedBy(home, listed);
    // Back on the market after a contract that fell through is no new listing.
    const asked = home.kind === "asking" ? before.find(({ kind }) => kind === "asking" || kind === "held")?.price : undefined;
    const olderFiles = Array.from(new Set(before.flatMap((record) => [...(record.olderFiles ?? []), fileKeyIn(record.importId) ?? "", ...(record.confirmedIn ?? [])]))).filter((key) => key !== "").slice(-MAX_OLDER_FILES);
    const record: MarketRecord = { ...home, ...lastingFacts(home, before), id: `${importId}-${index + 1}`, importId, importedOn, ...(asked !== undefined && { previousPrice: asked }), ...cutAfter(home, before, importedOn), ...(olderFiles.length > 0 && { olderFiles }) };
    return { record, before };
  });
  const replaced = new Set(added.flatMap(({ before }) => before.map(({ id }) => id)));
  return [...list.filter(({ id }) => !replaced.has(id)), ...added.map(({ record }) => record)];
}

export interface MarketImport {
  importId: string;
  importedOn: string;
  source: string;
  soldCount: number;
  askingCount: number;
  /** Homes under contract, coming soon or on hold. */
  heldCount: number;
  /** Listings that ended without a sale. */
  offCount: number;
}

const COUNT_OF = { sold: "soldCount", asking: "askingCount", held: "heldCount", off: "offCount" } as const;

const IMPORT_STAMP = /^import-(\d{13})-/;
const FILE_KEY = /^import-\d{13}-(k[0-9a-z]+)-/;
/** As many as a home for sale can meet in a year of weekly files, and a few more. */
const MAX_OLDER_FILES = 60;
/** The name of a new file: the time is in it, so two files of one day keep their order wherever they are read, and so is its fileKeyOf. */
export const newImportId = (now: Date, fileKey: string): string => `import-${now.getTime()}-${fileKey}-${crypto.randomUUID().slice(0, 8)}`;
/** What tells a file that is imported again, whatever it is called. */
export const fileKeyIn = (importId: string): string | null => FILE_KEY.exec(importId)?.[1] ?? null;
const stampOf = ({ importId }: Pick<MarketRecord, "importId">): number => Number(IMPORT_STAMP.exec(importId)?.[1] ?? 0);

/** The files that were imported, the newest first. */
export function importsOf(records: readonly MarketRecord[]): MarketImport[] {
  const imports = records.reduce((found, { importId, importedOn, source, kind }) => {
    const entry = found.get(importId) ?? { importId, importedOn, source, soldCount: 0, askingCount: 0, heldCount: 0, offCount: 0 };
    return new Map(found.set(importId, { ...entry, [COUNT_OF[kind]]: entry[COUNT_OF[kind]] + 1 }));
  }, new Map<string, MarketImport>());
  return Array.from(imports.values()).reverse().sort((a, b) => b.importedOn.localeCompare(a.importedOn) || stampOf(b) - stampOf(a));
}

export const withoutImport = (records: readonly MarketRecord[], importId: string): MarketRecord[] => records.filter((record) => record.importId !== importId);

/** What takes one import or removal back without touching what came in since, from a colleague for example. */
export interface MarketUndo {
  /** The import to take out; null when a file was removed. */
  importId: string | null;
  /** What it took away. */
  removed: readonly MarketRecord[];
}

export function undoOf(before: readonly MarketRecord[], after: readonly MarketRecord[], importId: string | null): MarketUndo {
  const kept = new Set(after.map(({ id }) => id));
  return { importId, removed: before.filter(({ id }) => !kept.has(id)) };
}

export function withUndone(list: readonly MarketRecord[], { importId, removed }: MarketUndo): MarketRecord[] {
  const rest = importId === null ? [...list] : withoutImport(list, importId);
  const there = new Set(rest.map(({ id }) => id));
  return [...removed.filter(({ id }) => !there.has(id)), ...rest];
}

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
export const monthsBefore = remember((today: string, months: number): string => {
  const [year, month, day] = today.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month - months, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 - months, Math.min(day, lastDay))).toISOString().slice(0, 10);
});

export function figureOf(sales: readonly MarketRecord[], read: (sale: MarketRecord) => number | null): MarketFigure {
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

export interface ListPriceFigures {
  /** The sold price as a percentage of the last list price, the median. */
  saleToList: MarketFigure;
  /** How many of `count` sold homes had their list price lowered; `value` is their share in percent. */
  priceCuts: MarketFigure & { cut: number };
}

/** What sold homes made against their list price. Only from sales whose file has the columns; the counts say how many those are. */
export function listPriceFigures(records: readonly MarketRecord[], area: string, months: number, today: string): ListPriceFigures {
  const sales = salesIn(records, area, months, today);
  const wasCut = ({ listPrice, originalPrice }: MarketRecord): boolean | null => (listPrice === undefined || originalPrice === undefined ? null : listPrice < originalPrice);
  const known = figureOf(sales, (sale) => (wasCut(sale) === null ? null : 0));
  const cut = sales.filter((sale) => wasCut(sale) === true).length;
  return {
    saleToList: figureOf(sales, ({ price: paid, listPrice }) => (listPrice === undefined ? null : (paid / listPrice) * 100)),
    priceCuts: { ...known, value: known.value === null ? null : (cut / known.count) * 100, cut },
  };
}

const dayText = (day: string | null): string => formatAsOf(day) ?? "a day not given";
/** "14 sales, Jan 5, 2026 to Dec 10, 2026" */
export function sampleText({ count, from, to }: MarketFigure): string {
  if (count === 0) return "No sales";
  return `${count} ${count === 1 ? "sale" : "sales"}, ${from === to ? dayText(from) : `${dayText(from)} to ${dayText(to)}`}`;
}

/** The typical days on market in one area, from the agency's records. Null when there are too few. */
function typicalInArea(records: readonly MarketRecord[], name: string, today: string, isSample: boolean): TypicalDays | null {
  const { area, days } = areaFigures(records, name, TYPICAL_MONTHS, today);
  if (days.value === null) return null;
  const sources = Array.from(new Set(salesIn(records, area, TYPICAL_MONTHS, today).filter((sale) => sale.daysOnMarket !== null).map(({ source }) => source))).join(", ");
  const [file] = importsOf(records.filter((record) => record.kind === "sold" && areaKey(record.area) === areaKey(area)));
  return { days: days.value, basis: `median in ${area} from ${sampleText(days)}, ${sources}`, kind: isSample ? "sample" : "records", version: file?.importId };
}

/** The local typical days on market around each property that is asked about. An area is worked out once, however many properties are in it. */
export function typicalAround(records: readonly MarketRecord[], today: string, isSample: boolean): (property: { title: string; locality: string } | null) => TypicalDays | null {
  const areasAround = areaFinder(areasOf(records));
  const known = new Map<string, TypicalDays | null>();
  const typicalOf = (name: string): TypicalDays | null => {
    const typical = known.has(name) ? known.get(name) ?? null : typicalInArea(records, name, today, isSample);
    known.set(name, typical);
    return typical;
  };
  // A ZIP code with too few sales gives way to the town around it.
  return (property) => (property === null ? null : areasAround(property).reduce<TypicalDays | null>((found, name) => found ?? typicalOf(name), null));
}

/** The same for one property. */
export const typicalFromRecords = (records: readonly MarketRecord[], property: { title: string; locality: string } | null, today: string, isSample: boolean): TypicalDays | null =>
  typicalAround(records, today, isSample)(property);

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

const readFileKeys = (raw: unknown): string[] => (Array.isArray(raw) ? raw.filter((key): key is string => typeof key === "string" && key !== "").slice(-MAX_OLDER_FILES) : []);

function parseMarketRecord(raw: unknown): MarketRecord | null {
  const r = asRecord(raw);
  const address = tidy(asText(r.address), MAX_ADDRESS_LENGTH);
  const area = areaName(asText(r.area));
  const value = price(r.price);
  const kind = r.kind === "sold" || r.kind === "asking" || r.kind === "held" || r.kind === "off" ? r.kind : null;
  const soldOn = kind === "sold" && isDay(r.soldOn) ? r.soldOn : null;
  const [id, importId] = [asText(r.id), asText(r.importId)];
  if (id === "" || importId === "" || address === "" || area === "" || value === null || kind === null || !isDay(r.importedOn)) return null;
  if (kind === "sold" && soldOn === null) return null;
  const [listPrice, originalPrice, previousPrice] = [price(r.listPrice), price(r.originalPrice), price(r.previousPrice)];
  const offStatus = (Object.keys(OFF_STATUSES) as OffStatus[]).find((status) => status === r.offStatus);
  if (kind === "off" && offStatus === undefined) return null;
  const [bedrooms, bathrooms] = [amount(r.bedrooms, MAX_ROOMS), amount(r.bathrooms, MAX_ROOMS)];
  const [office, propertyType, place] = [tidy(asText(r.office), MAX_OFFICE_LENGTH), readPropertyType(asText(r.propertyType)), placeIn(r.latitude, r.longitude)];
  const cut = asRecord(r.lastCut);
  const cutFrom = price(cut.from);
  const [olderFiles, confirmedIn] = [readFileKeys(r.olderFiles), readFileKeys(r.confirmedIn)];
  return {
    id, importId, importedOn: r.importedOn, address, area, kind, price: value, soldOn,
    sqft: amount(r.sqft, MAX_SQFT, 1), daysOnMarket: amount(r.daysOnMarket, MAX_MARKET_DAYS), source: tidy(asText(r.source), MAX_SOURCE_LENGTH),
    ...(bedrooms !== null && { bedrooms }),
    ...(bathrooms !== null && { bathrooms }),
    ...(propertyType !== null && { propertyType }),
    ...(kind === "sold" && listPrice !== null && { listPrice }),
    ...(originalPrice !== null && { originalPrice }),
    ...(kind === "asking" && previousPrice !== null && { previousPrice }),
    ...(kind === "asking" && cutFrom !== null && isDay(cut.seenOn) && { lastCut: { from: cutFrom, seenOn: cut.seenOn } }),
    ...(kind === "asking" && isDay(r.confirmedOn) && { confirmedOn: r.confirmedOn }),
    ...(kind === "asking" && confirmedIn.length > 0 && { confirmedIn }),
    ...(kind === "off" && { offStatus, ...(isDay(r.offOn) && { offOn: r.offOn }) }),
    ...(office !== "" && { office }),
    ...place,
    ...(olderFiles.length > 0 && { olderFiles }),
  };
}

const isImportedBefore = (a: MarketRecord, b: MarketRecord): boolean => (a.importedOn.localeCompare(b.importedOn) || stampOf(a) - stampOf(b) || a.importId.localeCompare(b.importId)) < 0;

/** Two colleagues who import one file at the same moment both add its homes. Each sale counts once, as it first came in, and each listing as it came in last. */
function withoutTwins(list: readonly MarketRecord[]): MarketRecord[] {
  const kept = new Map<string, MarketRecord>();
  list.forEach((record) => {
    const key = standingKey(record);
    const other = kept.get(key);
    if (other === undefined || (record.kind === "sold" ? isImportedBefore(record, other) : isImportedBefore(other, record))) kept.set(key, record);
  });
  return list.filter((record) => kept.get(standingKey(record)) === record);
}

export function parseMarketRecords(raw: string | null): MarketRecord[] {
  try {
    const stored: unknown = JSON.parse(raw ?? "null");
    if (!Array.isArray(stored)) return [];
    const seen = new Set<string>();
    return withoutTwins(stored
      .map(parseMarketRecord)
      .filter((record): record is MarketRecord => record !== null && !seen.has(record.id) && Boolean(seen.add(record.id))))
      .slice(0, MAX_KEPT);
  } catch {
    return [];
  }
}

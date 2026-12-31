/**
 * lib/marketImport.ts
 *
 * A CSV file of homes sold, for sale and off the market in the agency's area, checked row by
 * row before anything is added. It reads the file, the statuses, prices and
 * dates the way comparables are read (lib/csvImport.ts) and adds what the
 * local medians need: the area, the days on market and the list prices.
 *
 * A listing that ended unsold is only taken when nothing in the file or the
 * records says the home is with a broker again or has sold: an owner whose
 * home is listed with another broker must never look like one who has none.
 * Homes under contract, coming soon or on hold are taken for that reason.
 *
 * A file that is imported again, or an older one after a newer one, brings
 * nothing back that the records have newer word of. A new file that says
 * nothing new about a home for sale still says that it is for sale.
 */

import { endedStatus, guessColumns, isHeld, mayHaveBroker, readDay, readRow, type CheckedRow, type CsvTable } from "./csvImport";
import { amount, price, readAmount, tidy } from "./listings";
import { MAX_MARKET_DAYS, MAX_OFFICE_LENGTH, areaName, confirmListed, daysBefore, fileKeyIn, homeKey, monthsBefore, placeIn, recordKey, replacedBy, standingKey, type MarketRecord, type NewMarketRecord } from "./marketRecords";
import { readPropertyType } from "./propertyTypes";
import { formatAsOf } from "./sourceMeta";

export const MARKET_FIELDS = [
  { key: "address", label: "Address", isRequired: true },
  { key: "price", label: "Sold price", isRequired: true },
  { key: "soldOn", label: "Sale date", isRequired: true },
  { key: "unit", label: "Unit number", isRequired: false },
  { key: "area", label: "ZIP code or town", isRequired: false },
  { key: "daysOnMarket", label: "Days on market", isRequired: false },
  { key: "sqft", label: "Living area (sq ft)", isRequired: false },
  { key: "bedrooms", label: "Bedrooms", isRequired: false },
  { key: "bathrooms", label: "Bathrooms", isRequired: false },
  { key: "propertyType", label: "Property type", isRequired: false },
  { key: "status", label: "Status: sold, for sale, pending or expired", isRequired: false },
  { key: "askingPrice", label: "List price", isRequired: false },
  { key: "originalPrice", label: "Original list price", isRequired: false },
  { key: "listedOn", label: "List date, for homes not sold", isRequired: false },
  { key: "offOn", label: "Date it expired or was withdrawn", isRequired: false },
  { key: "office", label: "Listing office or broker", isRequired: false },
  { key: "latitude", label: "Latitude", isRequired: false },
  { key: "longitude", label: "Longitude", isRequired: false },
] as const;
export type MarketField = (typeof MARKET_FIELDS)[number]["key"];
export type MarketMapping = Record<MarketField, number | null>;

const EXTRA_NAMES = {
  unit: [/^(unit|apt|apartment|suite)( ?(#|no|num|number))?$/],
  area: [/^(zip|zip ?code|postal ?code|postcode)$/, /^(city|town|municipality)$/, /^(area|neighborhood|subdivision|mls area.*)$/],
  daysOnMarket: [/^(dom|adom|days on (market|mls))$/, /^(cdom|cumulative (dom|days on market))$/, /days on (market|mls)/],
  askingPrice: [/^(list|asking|listing) ?price$/, /^current ?price$/],
  originalPrice: [/^(original|orig) ?(list|listing|asking)? ?price$/, /^olp$/],
  offOn: [/^(expired|expiration|withdrawn|withdrawal|cancell?ed|cancellation|off market|status change) ?date$/, /^(date expired|expired on|withdrawn on)$/],
  listedOn: [/^(list|listing|listed|on market) ?date$/, /^(listing contract date|date listed|listed on)$/],
  office: [/^(list|listing) ?(office|broker|brokerage|firm)( ?name)?$/, /^(office|broker|brokerage)( ?name)?$/, /^listed by$/],
  propertyType: [/^property ?sub ?type$/, /^(property|prop|home|dwelling) ?type$/, /^style of home$/],
  latitude: [/^(lat|latitude)$/, /^geo ?lat(itude)?$/],
  longitude: [/^(lon|lng|long|longitude)$/, /^geo ?(lon|lng|long)(gitude)?$/],
} as const;

export const guessMarketMapping = (headers: readonly string[]): MarketMapping => guessColumns(headers, MARKET_FIELDS.map(({ key }) => key), EXTRA_NAMES);

export interface MarketCheckOptions {
  mapping: MarketMapping;
  /** What a row without a status is. Null until the agent says so. */
  defaultKind: "sold" | "asking" | null;
  /** The area of rows that name none. */
  defaultArea: string;
  source: string;
  existing: readonly MarketRecord[];
  today: string;
}

const HASH_SEEDS = [0x811c9dc5, 0x1b873593] as const;
/** A short text that is the same for the same file, whatever it is called and whenever it is read. */
export function fileKeyOf({ headers, rows }: CsvTable): string {
  const text = JSON.stringify([headers, rows.map(({ cells }) => cells)]);
  const parts = HASH_SEEDS.map((seed) => {
    let hash = seed as number;
    for (let index = 0; index < text.length; index += 1) hash = Math.imul(hash ^ text.charCodeAt(index), 0x01000193);
    return (hash >>> 0).toString(36);
  });
  return `k${parts.join("")}`;
}

const MS_PER_DAY = 86_400_000;
const daysBetween = (from: string, to: string): number => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / MS_PER_DAY);

/** The days as the file gives them. For a home still for sale they can be counted from its list date; a sold home's sale date is its closing, weeks after the market. */
function readDays(cell: (field: MarketField) => string, until: string | null): { days: number | null; notes: string[] } {
  const typed = readAmount(cell("daysOnMarket"), null);
  const days = typed === null || typed === undefined ? null : amount(typed, MAX_MARKET_DAYS);
  if (days !== null) return { days, notes: [] };
  const notes = typed === null ? [] : [`Days on market "${cell("daysOnMarket")}" cannot be read and is left blank.`];
  const listedOn = until === null ? null : readDay(cell("listedOn"));
  return { days: until !== null && listedOn && listedOn <= until ? daysBetween(listedOn, until) : null, notes };
}

const CURRENT_PRICE = /^\s*current[\s_-]*price\s*$/i;
type ReadOptions = MarketCheckOptions & { headers: readonly string[] };

/** The list prices beside the price itself, where the file has the columns. */
function readListPrices(cell: (field: MarketField) => string, { mapping, headers }: ReadOptions, isSold: boolean): { prices: Pick<NewMarketRecord, "listPrice" | "originalPrice">; notes: string[] } {
  const read = (field: "askingPrice" | "originalPrice", what: string): { value: number | null; notes: string[] } => {
    const typed = readAmount(cell(field), "$");
    const value = typed === undefined ? null : price(typed);
    return { value, notes: typed !== null && value === null ? [`${what} "${cell(field)}" cannot be read and is left blank.`] : [] };
  };
  // The "current price" of a home that sold is what it sold for.
  const hasListPrice = mapping.askingPrice !== null && !CURRENT_PRICE.test(headers[mapping.askingPrice] ?? "");
  const list = isSold && hasListPrice ? read("askingPrice", "List price") : { value: null, notes: [] };
  // Alone in a file, the original price stands in for the list price and says nothing about a change.
  const original = mapping.askingPrice === null ? { value: null, notes: [] } : read("originalPrice", "Original list price");
  return { prices: { ...(list.value !== null && { listPrice: list.value }), ...(original.value !== null && { originalPrice: original.value }) }, notes: [...list.notes, ...original.notes] };
}

/** The office, the kind of home and its place on the map. What cannot be read is said and left blank. */
function readMarketFacts(cell: (field: MarketField) => string): { facts: Pick<NewMarketRecord, "office" | "propertyType" | "latitude" | "longitude">; notes: string[] } {
  const [office, typed, north, west] = [tidy(cell("office"), MAX_OFFICE_LENGTH), cell("propertyType").trim(), cell("latitude").trim(), cell("longitude").trim()];
  const propertyType = readPropertyType(typed);
  const place = north === "" || west === "" ? null : placeIn(Number(north), Number(west));
  return {
    facts: { ...(office !== "" && { office }), ...(propertyType !== null && { propertyType }), ...place },
    notes: [
      ...(typed !== "" && !/^residential$/i.test(typed) && propertyType === null ? [`Property type "${typed}" is not one Evalative knows and is left blank.`] : []),
      ...(place === null && north + west !== "" && Number(north) !== 0 ? ["Its coordinates cannot be read, so it is not placed on the map."] : []),
    ],
  };
}

const HAS_UNIT = /(\b(unit|apt|apartment|suite|ste)\b|#)\s*\S/i;
const NO_UNIT = /^(0|n\/?a|none|-*)$/i;

/** "100 Congress Ave, Austin" with 1204 in the unit column is "100 Congress Ave Unit 1204, Austin". Without it every unit of a building would be one home. */
function withUnit(address: string, unit: string): string {
  const number = unit.trim().replace(/^(unit|apt|apartment|suite|ste)\b\.?|#/gi, "").trim();
  if (address.trim() === "" || NO_UNIT.test(number) || HAS_UNIT.test(address)) return address;
  const [street, ...rest] = address.split(",");
  return [`${street.trimEnd()} Unit ${number}`, ...rest].join(",");
}

interface Reading extends Pick<CheckedRow<NewMarketRecord>, "address" | "comparable" | "notes"> {
  /** The home the row names, also where the rest cannot be read. */
  home: string;
  /** The row says, or does not rule out, that a broker has it. */
  isWithBroker: boolean;
}

function readMarketRow(row: readonly string[], options: ReadOptions): Reading {
  const { mapping, defaultArea, defaultKind, source, today } = options;
  const statusText = mapping.status === null ? "" : row[mapping.status] ?? "";
  const unit = mapping.unit === null ? "" : row[mapping.unit] ?? "";
  const offStatus = endedStatus(statusText);
  const isHeldRow = isHeld(statusText);
  // Both are read as homes for sale: the price is what was asked last.
  const cells = row.map((text, index) => (index === mapping.address ? withUnit(text, unit) : index === mapping.status && (offStatus !== null || isHeldRow) ? "Active" : text));
  const cell = (field: MarketField): string => { const at = mapping[field]; return at === null ? "" : cells[at] ?? ""; };
  const { address, comparable: home, notes } = readRow(cells, { ...options, mapping: { ...mapping, askingPrice: mapping.askingPrice ?? mapping.originalPrice, distanceMiles: null } });
  const area = areaName(cell("area")) || areaName(defaultArea);
  const about = { address, home: homeKey({ address, area }), isWithBroker: mayHaveBroker(statusText, defaultKind) };
  if (home === null) return { ...about, comparable: null, notes };
  const errors = [
    ...(area === "" ? ["No area. Under Check the columns, name the area of rows without one."] : []),
    ...(home.kind === "sold" && home.soldOn === null ? ["No sale date, so it cannot be placed in a period."] : []),
  ];
  if (errors.length > 0) return { ...about, comparable: null, notes: [...errors, ...notes] };
  const isSold = home.kind === "sold";
  const endedOn = offStatus === null ? null : readDay(cell("offOn")) ?? null;
  const offOn = endedOn !== null && endedOn <= today ? endedOn : null;
  const { days, notes: dayNotes } = readDays(cell, isSold ? null : offStatus === null ? today : offOn);
  const { prices, notes: priceNotes } = readListPrices(cell, options, isSold);
  const { facts, notes: factNotes } = readMarketFacts(cell);
  const base = { address, area, ...facts, price: home.price, soldOn: home.soldOn, sqft: home.sqft, daysOnMarket: days, source, ...prices, ...(home.bedrooms !== null && { bedrooms: home.bedrooms }), ...(home.bathrooms !== null && { bathrooms: home.bathrooms }) };
  const comparable: NewMarketRecord = offStatus === null ? { ...base, kind: isHeldRow ? "held" : home.kind } : { ...base, kind: "off", offStatus, ...(offOn !== null && { offOn }) };
  return { ...about, comparable, notes: [...notes, ...dayNotes, ...priceNotes, ...factNotes] };
}

/** How far back a sale speaks against an ended listing without a date. */
const UNDATED_MONTHS = 12;

/** Why an ended listing cannot be added: a broker has the home again, or it has sold since. Null when nothing says so. */
function goneOnSince(home: NewMarketRecord, brokerLines: ReadonlyMap<string, number>, sales: readonly NewMarketRecord[], listed: readonly MarketRecord[], today: string): string | null {
  const key = homeKey(home);
  const line = brokerLines.get(key);
  if (line !== undefined) return `Row ${line} has this home for sale, under contract or with another status.`;
  const endedOn = home.offOn ?? monthsBefore(today, UNDATED_MONTHS);
  if (sales.some((sale) => sale.soldOn !== null && sale.soldOn >= endedOn && homeKey(sale) === key)) return "This home has sold since.";
  const listing = listed.find((record) => record.kind !== "off" && homeKey(record) === key);
  if (listing === undefined) return null;
  if (home.offOn === undefined) return "This home is listed in your records. Add the date the listing ended to replace it.";
  return home.offOn < listing.importedOn ? `This home was still listed in the file you imported ${formatAsOf(listing.importedOn) ?? "later"}, after that date.` : null;
}

const OPTIONAL_FIELDS = ["bedrooms", "bathrooms", "office", "propertyType", "latitude", "longitude"] as const;
const OPTIONAL_NAMES = [["bedrooms", "bedrooms"], ["bathrooms", "bathrooms"], ["office", "listing office"], ["propertyType", "property type"], ["latitude", "place on the map"]] as const;
const SAME_FIELDS = ["kind", "price", "sqft", "daysOnMarket", "originalPrice", "offStatus", "offOn"] as const;
/** The same file read on a later day counts more days on market from the same list date, and says nothing new. */
const isUnchanged = (home: NewMarketRecord, before: MarketRecord, fileKey: string): boolean =>
  // A file without these columns says nothing about them.
  OPTIONAL_FIELDS.every((field) => home[field] === undefined || home[field] === before[field]) && SAME_FIELDS.every((field) => (field === "daysOnMarket" && fileKeyIn(before.importId) === fileKey) || (home[field] ?? null) === (before[field] ?? null));

/** Why a home that is listed in the file is not any more, by the sales on record. */
function soldSince(home: NewMarketRecord, sales: readonly MarketRecord[], today: string): string | null {
  const since = home.daysOnMarket === null ? monthsBefore(today, UNDATED_MONTHS) : daysBefore(today, home.daysOnMarket);
  const sale = sales.find(({ soldOn, ...record }) => soldOn !== null && soldOn >= since && homeKey(record) === homeKey(home));
  if (sale === undefined) return null;
  return `Your records have this home sold on ${formatAsOf(sale.soldOn) ?? "a later day"}.${home.daysOnMarket === null ? " Add its list date if it is for sale again." : ""}`;
}

/** Why a row says nothing new next to what is on record. Null when it does. */
function knownAlready(home: NewMarketRecord, existing: readonly MarketRecord[], before: MarketRecord | undefined, fileKey: string): string | null {
  if (existing.some((record) => homeKey(record) === homeKey(home) && record.olderFiles?.includes(fileKey))) return "Your records have newer word of this home.";
  if (before === undefined) return null;
  if (home.kind === "off" && before.kind === "off" && (home.offOn ?? "") < (before.offOn ?? "")) return "Your records have a later listing of this home.";
  return isUnchanged(home, before, fileKey) ? "This listing is in your records already, and nothing about it changed." : null;
}

/** A sale does not change, so it is never replaced. What its file left out can only be added with a whole file. */
function knownSale(home: NewMarketRecord, before: MarketRecord | undefined): string | null {
  if (before === undefined) return null;
  const added = OPTIONAL_NAMES.filter(([field]) => home[field] !== undefined && before[field] === undefined).map(([, name]) => name);
  return `This sale is in your records already.${added.length > 0 ? ` To add its ${added.join(", ")}, remove the file it came in with and import this one.` : ""}`;
}

const IS_LISTED_NOW = "9999";
/** The row that speaks for a home the file has more than once: the one that is listed now, then the listing that ended last, then the first. */
function rowsThatCount(readings: readonly (Reading & { line: number })[]): Map<string, number> {
  const best = new Map<string, { line: number; offOn: string }>();
  readings.forEach(({ line, comparable }) => {
    if (comparable === null) return;
    const [key, offOn] = [standingKey(comparable), comparable.kind === "off" ? comparable.offOn ?? "" : IS_LISTED_NOW];
    const other = best.get(key);
    if (other === undefined || offOn > other.offOn) best.set(key, { line, offOn });
  });
  return new Map(Array.from(best, ([key, { line }]) => [key, line]));
}

/** What a listing in the records becomes with this row. */
function replacingNotes(home: NewMarketRecord, before: MarketRecord): string[] {
  const change = home.kind === "asking" && before.kind === "asking" && home.price !== before.price ? [`Price changed from $${before.price.toLocaleString("en-US")}.`] : [];
  return [`Takes the place of this home${before.kind === "asking" ? " for sale" : ""}, imported ${formatAsOf(before.importedOn) ?? "before"}.`, ...change];
}

/** Every row of the file, checked and in its order. A sale that is there already is a duplicate; a listing is brought up to date, and left alone when nothing about it changed. */
export function checkMarketRows(table: CsvTable, options: MarketCheckOptions): CheckedRow<NewMarketRecord>[] {
  const { existing, today } = options;
  const fileKey = fileKeyOf(table);
  const onRecord = existing.filter(({ kind }) => kind === "sold");
  const salesByKey = new Map(onRecord.map((sale) => [recordKey(sale), sale]));
  const listed = existing.filter(({ kind }) => kind !== "sold");
  const readings = table.rows.map(({ line, cells }) => ({ line, ...readMarketRow(cells, { ...options, headers: table.headers }) }));
  const brokerLines = new Map(readings.flatMap(({ line, home, isWithBroker }) => (isWithBroker ? [[home, line] as const] : [])));
  const allSales = [...onRecord, ...readings.flatMap(({ comparable }) => (comparable?.kind === "sold" ? [comparable] : []))];
  const counted = rowsThatCount(readings);

  return readings.map(({ line, address, comparable, notes }) => {
    if (comparable === null) return { line, status: "error", comparable, address, notes };
    const gone = comparable.kind === "sold" ? null
      : comparable.kind === "off" ? goneOnSince(comparable, brokerLines, allSales, listed, today) : soldSince(comparable, onRecord, today);
    if (gone !== null) return { line, status: "error", comparable: null, address, notes: [gone] };
    const [before] = replacedBy(comparable, listed);
    const countedLine = counted.get(standingKey(comparable)) ?? line;
    const duplicate = countedLine !== line ? `Same home as row ${countedLine}.`
      : comparable.kind === "sold" ? knownSale(comparable, salesByKey.get(recordKey(comparable)))
      : knownAlready(comparable, existing, before, fileKey);
    if (duplicate !== null) return { line, status: "duplicate", comparable, address, notes: [duplicate, ...notes] };
    return { line, status: "ready", comparable, address, notes: before === undefined ? notes : [...replacingNotes(comparable, before), ...notes] };
  });
}

/** The file was read before, so what it says of a home is not newer than what is on record. */
const isKnownFile = (existing: readonly MarketRecord[], fileKey: string): boolean =>
  existing.some(({ importId, olderFiles, confirmedIn }) => fileKeyIn(importId) === fileKey || olderFiles?.includes(fileKey) || confirmedIn?.includes(fileKey));

/** The homes for sale that a new file has just as the records do. It adds nothing to them, and it says they are still for sale. */
export function stillListed(rows: readonly CheckedRow<NewMarketRecord>[], existing: readonly MarketRecord[], fileKey: string): ReadonlySet<string> {
  if (isKnownFile(existing, fileKey)) return new Set();
  const asking = new Map(existing.flatMap((record) => (record.kind === "asking" ? [[homeKey(record), record] as const] : [])));
  return new Set(rows.flatMap(({ status, comparable }) => {
    if (status !== "duplicate" || comparable?.kind !== "asking") return [];
    const before = asking.get(homeKey(comparable));
    return before !== undefined && isUnchanged(comparable, before, fileKey) ? [homeKey(comparable)] : [];
  }));
}

/** What takes a confirmation back: the day each home had been confirmed on before, and the files that did. */
export type ConfirmedBefore = ReadonlyMap<string, Pick<MarketRecord, "confirmedOn" | "confirmedIn">>;

export function confirmedBefore(list: readonly MarketRecord[], keys: ReadonlySet<string>, day: string, fileKey: string): ConfirmedBefore {
  const after = confirmListed(list, keys, day, fileKey);
  return new Map(list.flatMap((record, index) => (after[index] === record ? [] : [[record.id, { ...(record.confirmedOn !== undefined && { confirmedOn: record.confirmedOn }), ...(record.confirmedIn !== undefined && { confirmedIn: record.confirmedIn }) }] as const])));
}

export const withoutConfirming = (list: readonly MarketRecord[], before: ConfirmedBefore): MarketRecord[] =>
  list.map((record) => {
    const was = before.get(record.id);
    if (was === undefined) return record;
    const { confirmedOn: _on, confirmedIn: _in, ...rest } = record;
    return { ...rest, ...was };
  });

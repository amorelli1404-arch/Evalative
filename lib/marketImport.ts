/**
 * lib/marketImport.ts
 *
 * A CSV file of homes sold and for sale in the agency's market, checked row by
 * row before anything is added. It reads the file, the statuses, prices and
 * dates the way comparables are read (lib/csvImport.ts) and adds what the
 * local medians need: the area and the days on market.
 */

import { guessColumns, readDay, readRow, type CheckedRow, type CsvTable } from "./csvImport";
import { amount, readAmount } from "./listings";
import { MAX_MARKET_DAYS, areaName, recordKey, replacedBy, type MarketRecord, type NewMarketRecord } from "./marketRecords";
import { formatAsOf } from "./sourceMeta";

export const MARKET_FIELDS = [
  { key: "address", label: "Address", isRequired: true },
  { key: "price", label: "Sold price", isRequired: true },
  { key: "soldOn", label: "Sale date", isRequired: true },
  { key: "unit", label: "Unit number", isRequired: false },
  { key: "area", label: "ZIP code or town", isRequired: false },
  { key: "daysOnMarket", label: "Days on market", isRequired: false },
  { key: "sqft", label: "Living area (sq ft)", isRequired: false },
  { key: "status", label: "Status: sold or for sale", isRequired: false },
  { key: "askingPrice", label: "List price, for homes not sold", isRequired: false },
  { key: "listedOn", label: "List date, for homes not sold", isRequired: false },
] as const;
export type MarketField = (typeof MARKET_FIELDS)[number]["key"];
export type MarketMapping = Record<MarketField, number | null>;

const EXTRA_NAMES = {
  unit: [/^(unit|apt|apartment|suite)( ?(#|no|num|number))?$/],
  area: [/^(zip|zip ?code|postal ?code|postcode)$/, /^(city|town|municipality)$/, /^(area|neighborhood|subdivision|mls area.*)$/],
  daysOnMarket: [/^(dom|adom|days on (market|mls))$/, /^(cdom|cumulative (dom|days on market))$/, /days on (market|mls)/],
  listedOn: [/^(list|listing|listed|on market) ?date$/, /^(listing contract date|date listed|listed on)$/],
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

const MS_PER_DAY = 86_400_000;
const daysBetween = (from: string, to: string): number => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / MS_PER_DAY);

/** The days as the file gives them. For a home still for sale they can be counted from its list date; a sold home's sale date is its closing, weeks after the market. */
function readDays(cell: (field: MarketField) => string, isSold: boolean, today: string): { days: number | null; notes: string[] } {
  const typed = readAmount(cell("daysOnMarket"), null);
  const days = typed === null || typed === undefined ? null : amount(typed, MAX_MARKET_DAYS);
  if (days !== null) return { days, notes: [] };
  const notes = typed === null ? [] : [`Days on market "${cell("daysOnMarket")}" cannot be read and is left blank.`];
  const listedOn = isSold ? null : readDay(cell("listedOn"));
  return { days: listedOn && listedOn <= today ? daysBetween(listedOn, today) : null, notes };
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

function readMarketRow(row: readonly string[], options: MarketCheckOptions): Pick<CheckedRow<NewMarketRecord>, "address" | "comparable" | "notes"> {
  const { mapping, defaultArea, source, today } = options;
  const unit = mapping.unit === null ? "" : row[mapping.unit] ?? "";
  const cells = row.map((text, index) => (index === mapping.address ? withUnit(text, unit) : text));
  const cell = (field: MarketField): string => { const at = mapping[field]; return at === null ? "" : cells[at] ?? ""; };
  const { address, comparable: home, notes } = readRow(cells, { ...options, mapping: { ...mapping, bedrooms: null, bathrooms: null, distanceMiles: null } });
  if (home === null) return { address, comparable: null, notes };
  const area = areaName(cell("area")) || areaName(defaultArea);
  const errors = [
    ...(area === "" ? ["No area. Under Check the columns, name the area of rows without one."] : []),
    ...(home.kind === "sold" && home.soldOn === null ? ["No sale date, so it cannot be placed in a period."] : []),
  ];
  if (errors.length > 0) return { address, comparable: null, notes: [...errors, ...notes] };
  const { days, notes: dayNotes } = readDays(cell, home.kind === "sold", today);
  return { address, comparable: { address, area, kind: home.kind, price: home.price, soldOn: home.soldOn, sqft: home.sqft, daysOnMarket: days, source }, notes: [...notes, ...dayNotes] };
}

/** Every row of the file, checked and in its order. A sale that is there already is a duplicate; a home for sale before is brought up to date. */
export function checkMarketRows(table: CsvTable, options: MarketCheckOptions): CheckedRow<NewMarketRecord>[] {
  const sales = new Set(options.existing.filter(({ kind }) => kind === "sold").map(recordKey));
  const forSale = options.existing.filter(({ kind }) => kind === "asking");
  const seen = new Map<string, number>();
  return table.rows.map(({ line, cells }) => {
    const { address, comparable, notes } = readMarketRow(cells, options);
    if (comparable === null) return { line, status: "error", comparable, address, notes };
    const key = recordKey(comparable);
    const earlier = seen.get(key);
    if (earlier === undefined) seen.set(key, line);
    const duplicate = earlier !== undefined ? `Same home as row ${earlier}.` : sales.has(key) ? "This sale is in your records already." : null;
    if (duplicate !== null) return { line, status: "duplicate", comparable, address, notes: [duplicate, ...notes] };
    const [before] = replacedBy(comparable, forSale);
    return { line, status: "ready", comparable, address, notes: before === undefined ? notes : [`Takes the place of this home for sale, imported ${formatAsOf(before.importedOn) ?? "before"}.`, ...notes] };
  });
}

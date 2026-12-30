/**
 * lib/csvImport.ts
 *
 * Comparable homes from a CSV file the agent chose, for example an MLS
 * export: reading the text, matching its columns, and checking every row
 * before anything is added. A row that cannot be used says why, a home that
 * is there already is marked, and nothing is corrected or filled in by guess.
 *
 * The file is read in the browser and goes nowhere else.
 */

import { amount, isDay, price, readAmount, tidy } from "./listings";
import { readPropertyType } from "./propertyTypes";
import { MAX_ADDRESS_LENGTH, MAX_DISTANCE_MILES, MAX_ROOMS, MAX_SQFT, addressKey, type NewComparable } from "./valuations";

export const MAX_FILE_BYTES = 2_000_000;
export const MAX_ROWS = 500;

// ---------------------------------------------------------------------------
// The text
// ---------------------------------------------------------------------------

const DELIMITERS = [",", ";", "\t"] as const;

/** The separator the first line uses most, outside quotes. */
function delimiterOf(text: string): string {
  const line = text.split(/\r?\n/, 1)[0].replace(/"[^"]*"/g, "");
  return DELIMITERS.reduce((best, sign) => (line.split(sign).length > line.split(best).length ? sign : best));
}

/** Whether the quote at `start` has a closing one that ends its cell. Copied or typed rows can hold a stray quote, which would swallow every row after it. */
function closesItsCell(text: string, start: number, delimiter: string): boolean {
  let at = text.indexOf('"', start + 1);
  while (at >= 0 && text[at + 1] === '"') at = text.indexOf('"', at + 2);
  if (at < 0) return false;
  let next = at + 1;
  while (text[next] === " ") next += 1;
  return next === text.length || [delimiter, "\r", "\n"].includes(text[next]);
}

/** Rows of cells. A quoted cell may hold the separator, line breaks and doubled quotes. `known` is the separator where it is known, and `isTyped` is for rows that no program wrote. */
export function parseCsv(raw: string, known?: string, isTyped = false): string[][] {
  const text = raw.replace(/^\uFEFF/, "");
  const delimiter = known ?? delimiterOf(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let isQuoted = false;
  const endCell = () => { row.push(cell.trim()); cell = ""; };
  const endRow = () => { endCell(); rows.push(row); row = []; };
  for (let i = 0; i < text.length; i += 1) {
    const sign = text[i];
    if (isQuoted) {
      if (sign !== '"') cell += sign;
      else if (text[i + 1] === '"') { cell += '"'; i += 1; }
      else isQuoted = false;
    } else if (sign === '"' && cell.trim() === "" && ((delimiter !== "\t" && !isTyped) || closesItsCell(text, i, delimiter))) { cell = ""; isQuoted = true; }
    else if (sign === delimiter) endCell();
    else if (sign === "\n" || sign === "\r") { if (sign === "\r" && text[i + 1] === "\n") i += 1; endRow(); }
    else cell += sign;
  }
  if (cell !== "" || row.length > 0) endRow();
  return rows;
}

export interface CsvTable {
  headers: string[];
  /** `line` is the row's place in the file as a spreadsheet numbers it, the headings being row 1. */
  rows: { line: number; cells: string[] }[];
}

export const EXCEL_FILE = "This is an Excel workbook. Open it and save it as CSV first.";

/** Why this is not the text of a CSV file, or null. */
export function fileProblem(text: string): string | null {
  if (text.startsWith("PK")) return EXCEL_FILE;
  return text.includes("\u0000") ? "This file is not a CSV file that can be read." : null;
}

/** The headings and the rows under them, or why the file cannot be used. */
export function readTable(text: string): CsvTable | { error: string } {
  const problem = fileProblem(text);
  if (problem !== null) return { error: problem };
  const [headers, ...body] = parseCsv(text);
  if (headers === undefined || headers.filter((header) => header !== "").length < 2) return { error: "No columns were found. The first row has to hold the column names." };
  const rows = body.map((cells, index) => ({ line: index + 2, cells })).filter(({ cells }) => cells.some((cell) => cell !== ""));
  if (rows.length === 0) return { error: "There are no rows under the column names." };
  if (rows.length > MAX_ROWS) return { error: `The file has ${rows.length} rows. Up to ${MAX_ROWS} can be read at once.` };
  return { headers: headers.map((header, index) => header || `Column ${index + 1}`), rows };
}

// ---------------------------------------------------------------------------
// The columns
// ---------------------------------------------------------------------------

export const CSV_FIELDS = [
  { key: "address", label: "Address", isRequired: true },
  { key: "price", label: "Sold price", isRequired: true },
  { key: "status", label: "Status: sold or for sale", isRequired: false },
  { key: "askingPrice", label: "List price, for homes not sold", isRequired: false },
  { key: "soldOn", label: "Sale date", isRequired: false },
  { key: "sqft", label: "Living area (sq ft)", isRequired: false },
  { key: "bedrooms", label: "Bedrooms", isRequired: false },
  { key: "bathrooms", label: "Bathrooms", isRequired: false },
  { key: "distanceMiles", label: "Distance (miles)", isRequired: false },
  { key: "propertyType", label: "Property type", isRequired: false },
] as const;
export type CsvField = (typeof CSV_FIELDS)[number]["key"];
/** The column each field is read from; null when the file has none. */
export type CsvMapping = Record<CsvField, number | null>;

/** Column names as MLS exports and spreadsheets write them, the closest first. */
const NAMES: Record<CsvField, readonly RegExp[]> = {
  address: [/^(full |property |street |unparsed )?address$/, /address/],
  price: [/^(sold|close|closed|closing|sale|sales) ?price$/, /^sold for$/, /^price$/],
  status: [/^(standard |mls |listing )?status$/, /status/],
  askingPrice: [/^(list|asking|current|listing) ?price$/, /^original list price$/],
  soldOn: [/^(sold|close|closed|closing|sale|sales) ?date$/, /^(date sold|sold on|sold)$/],
  sqft: [/^(sq ?ft|sqft|square feet|living area|living area sq ?ft|heated sq ?ft|gla)$/, /^(approx|total|finished|building area).*(sq ?ft|area|feet)|^living ?area/],
  bedrooms: [/^(beds?|bedrooms?|br|bedrooms total|total bedrooms|# ?beds?)$/, /^bed/],
  bathrooms: [/^(baths?|bathrooms?|ba|total baths|baths total|bathrooms total( integer| decimal)?|# ?baths?)$/, /^bath/],
  distanceMiles: [/^(distance|miles|distance ?\(?mi(les)?\)?)$/, /distance/],
  // The type of an MLS is often only "Residential"; its subtype names the kind of home.
  propertyType: [/^((property|prop) )?sub ?type$/, /^(property|prop|home|dwelling|structure) ?type$/, /^type$/],
};

export const headerKey = (header: string): string => header.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().replace(/[_\-./]+/g, " ").replace(/\s+/g, " ").trim();

/** A first match by name, for the agent to check. One column is never used twice. `extra` names the fields of another kind of file. */
export function guessColumns<Field extends string>(headers: readonly string[], fields: readonly Field[], extra: Partial<Record<Field, readonly RegExp[]>> = {}): Record<Field, number | null> {
  const names = headers.map(headerKey);
  const used = new Set<number>();
  const known: Partial<Record<string, readonly RegExp[]>> = { ...NAMES, ...extra };
  const find = (field: Field): number | null => {
    for (const pattern of known[field] ?? []) {
      const at = names.findIndex((name, index) => !used.has(index) && pattern.test(name));
      if (at >= 0) { used.add(at); return at; }
    }
    return null;
  };
  return fields.reduce((mapping, field) => ({ ...mapping, [field]: find(field) }), {} as Record<Field, number | null>);
}

export const guessMapping = (headers: readonly string[]): CsvMapping => guessColumns(headers, CSV_FIELDS.map(({ key }) => key));

// ---------------------------------------------------------------------------
// The rows
// ---------------------------------------------------------------------------

/** "C" is not here: some systems use it for closed, others for cancelled or contingent. */
const SOLD = /^(sold|closed|close|sld|cls|s)$/;
/** Looked for first, because "Active Under Contract" is one of these. */
const UNDER_CONTRACT = /pending|contingent|under contract|option|kick ?out|^(pnd|p)$/;
const NOT_YET = /^coming soon/;
const FOR_SALE = /^(for sale|active.*|act|a|listed|asking|new)$/;
/** Neither sold nor for sale: such a price says nothing about either. */
const OFF_MARKET = /^(expired|withdrawn|cancell?ed|terminated|off market|temporarily off market|hold)$/;

/** How a listing ended without a sale, where the status says so. One on hold still has its broker, so it has not ended. */
export function endedStatus(text: string): "expired" | "withdrawn" | "cancelled" | null {
  const status = headerKey(text);
  if (/^(expired|exp)$/.test(status)) return "expired";
  if (/^(withdrawn|wth)$/.test(status)) return "withdrawn";
  return /^(cancell?ed|terminated)$/.test(status) ? "cancelled" : null;
}

/** Under contract, coming soon or on hold: not for sale to a buyer, and still with its broker. */
export function isHeld(text: string): boolean {
  const status = headerKey(text);
  return !SOLD.test(status) && (UNDER_CONTRACT.test(status) || NOT_YET.test(status) || /^(on hold|hold|temporarily off market)$/.test(status));
}

/** Whether a row with this status speaks of a home a broker has. A status nobody knows counts too: it cannot say that the home is free. */
export function mayHaveBroker(text: string, defaultKind: "sold" | "asking" | null): boolean {
  const status = headerKey(text);
  if (status === "") return defaultKind === "asking";
  return !SOLD.test(status) && endedStatus(text) === null && status !== "off market";
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const pad = (value: string | number): string => String(value).padStart(2, "0");

/** A date as US files write it: 8/4/2026, 2026-08-04, Aug 4, 2026 or 4-Aug-26, with or without a time. Blank is null, unreadable undefined. */
export function readDay(text: string): string | null | undefined {
  const typed = text.trim();
  if (typed === "") return null;
  const iso = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})(?:[T ].*)?$/.exec(typed);
  const us = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4}|\d{2})(?: .*)?$/.exec(typed);
  const named = /^([a-z]{3})[a-z]*\.? (\d{1,2}),? (\d{4})$/i.exec(typed);
  const short = /^(\d{1,2})-([a-z]{3})-(\d{4}|\d{2})$/i.exec(typed);
  // As spreadsheets read them: 29 is 2029, 30 is 1930.
  const inFull = (year: string): string => (year.length === 2 ? `${Number(year) < 30 ? 20 : 19}${year}` : year);
  const monthOf = (name: string): string => pad(MONTHS.indexOf(name.toLowerCase()) + 1);
  const day = iso ? `${iso[1]}-${pad(iso[2])}-${pad(iso[3])}`
    : us ? `${inFull(us[3])}-${pad(us[1])}-${pad(us[2])}`
    : named ? `${named[3]}-${monthOf(named[1])}-${pad(named[2])}`
    : short ? `${inFull(short[3])}-${monthOf(short[2])}-${pad(short[1])}` : "";
  return isDay(day) ? day : undefined;
}

export type RowStatus = "ready" | "duplicate" | "error";

export interface CheckedRow<Home = NewComparable> {
  line: number;
  status: RowStatus;
  /** Null when the row cannot be added. */
  comparable: Home | null;
  /** What the file has for the address, for a row that cannot be read. */
  address: string;
  /** Why it cannot be added or is a duplicate, and what was left blank. */
  notes: string[];
}

export interface CheckOptions {
  mapping: CsvMapping;
  /** What a row without a status is. Null until the agent says so: it is never assumed. */
  defaultKind: "sold" | "asking" | null;
  source: string;
  /** The home being valued and the comparables already there. */
  subjectAddress: string;
  existing: readonly { address: string }[];
  today: string;
}

/** Whether a cell says nothing about the status, a lone dash included. */
export const isBlankStatus = (cell: string | undefined): boolean => headerKey(cell ?? "") === "";

type Reading = Pick<CheckedRow, "address" | "comparable" | "notes">;
/** Another kind of import may have no column for the property type. */
type RowMapping = Omit<CsvMapping, "propertyType"> & Partial<Pick<CsvMapping, "propertyType">>;

function readKind(text: string, defaultKind: CheckOptions["defaultKind"]): { kind: "sold" | "asking" } | { error: string } {
  const status = headerKey(text);
  if (status === "") return defaultKind === null ? { error: "No status. Under Check the columns, choose what rows without a status are." } : { kind: defaultKind };
  if (SOLD.test(status)) return { kind: "sold" };
  if (UNDER_CONTRACT.test(status)) return { error: `Status "${text}": under contract, so neither sold nor for sale.` };
  if (NOT_YET.test(status)) return { error: `Status "${text}": not on the market yet.` };
  if (FOR_SALE.test(status)) return { kind: "asking" };
  if (OFF_MARKET.test(status)) return { error: `Status "${text}": neither sold nor for sale.` };
  return { error: `Status "${text}" is not known.` };
}

/** One home as the file has it, or why it cannot be used. */
export function readRow(cells: readonly string[], { mapping, defaultKind, source, today }: Pick<CheckOptions, "defaultKind" | "source" | "today"> & { mapping: RowMapping }): Reading {
  const cell = (field: CsvField): string => { const at = mapping[field] ?? null; return at === null ? "" : cells[at] ?? ""; };
  const address = tidy(cell("address"), MAX_ADDRESS_LENGTH);
  const errors: string[] = [];
  const notes: string[] = [];
  if (address === "") errors.push("No address.");
  const kind = readKind(cell("status"), defaultKind);
  if ("error" in kind) errors.push(kind.error);
  const isSold = "kind" in kind && kind.kind === "sold";
  const priceText = isSold ? cell("price") : cell("askingPrice") || cell("price");
  const paid = readAmount(priceText, "$");
  if (paid === null && "kind" in kind) errors.push(isSold ? "No sold price." : "No price.");
  else if (paid !== null && price(paid) === null) errors.push(`Price "${priceText}" cannot be read.`);

  const soldOn = isSold ? readDay(cell("soldOn")) : null;
  if (soldOn === undefined) notes.push(`Sale date "${cell("soldOn")}" cannot be read and is left blank.`);
  else if (soldOn !== null && soldOn > today) errors.push("The sale date is in the future.");
  const figure = (field: "sqft" | "bedrooms" | "bathrooms" | "distanceMiles", what: string, max: number, min = 0): number | null => {
    const read = readAmount(cell(field), null);
    const value = read === null ? null : amount(read, max, min);
    if (read !== null && value === null) notes.push(`${what} "${cell(field)}" cannot be read and is left blank.`);
    return value;
  };
  const rest = {
    sqft: figure("sqft", "Living area", MAX_SQFT, 1),
    bedrooms: figure("bedrooms", "Bedrooms", MAX_ROOMS),
    bathrooms: figure("bathrooms", "Bathrooms", MAX_ROOMS),
    distanceMiles: figure("distanceMiles", "Distance", MAX_DISTANCE_MILES),
  };
  const propertyType = readPropertyType(cell("propertyType"));
  const value = price(paid);
  if (errors.length > 0 || "error" in kind || value === null) return { address, comparable: null, notes: errors };
  return { address, comparable: { address, kind: kind.kind, price: value, soldOn: soldOn ?? null, source, ...rest, ...(propertyType !== null && { propertyType }) }, notes };
}

/** Every row of the file, checked and in its order. */
export function checkRows(table: CsvTable, options: CheckOptions): CheckedRow[] {
  const subject = addressKey(options.subjectAddress);
  const existing = new Set(options.existing.map(({ address }) => addressKey(address)));
  const seen = new Map<string, number>();
  return table.rows.map(({ line, cells }) => {
    const { address, comparable, notes } = readRow(cells, options);
    if (comparable === null) return { line, status: "error", comparable, address, notes };
    const key = addressKey(address);
    const earlier = seen.get(key);
    if (earlier === undefined) seen.set(key, line);
    const duplicate = key === subject ? "The property being valued."
      : existing.has(key) ? "Already in this valuation."
      : earlier !== undefined ? `Same address as row ${earlier}.` : null;
    return duplicate === null ? { line, status: "ready", comparable, address, notes } : { line, status: "duplicate", comparable, address, notes: [duplicate, ...notes] };
  });
}

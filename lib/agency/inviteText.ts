/**
 * lib/agency/inviteText.ts
 *
 * The rows of a list of people as it was pasted or read from a file: rows of
 * a spreadsheet, a CSV file, or addresses one after the other as an email
 * program writes them. Which column is what is decided in inviteList.ts.
 */

import { parseCsv } from "../csvImport";
import { tidy } from "../listings";

export interface InviteRow {
  /** Its place in the list, the first line being 1. */
  line: number;
  cells: string[];
}

export interface InviteRows {
  /** Loose addresses come as rows of two cells: the address, and the name that stood with it. */
  kind: "table" | "loose";
  /** The column names; null when the list has none. */
  headers: string[] | null;
  rows: InviteRow[];
}

/** Longer than any name or address: only to keep one strange line from filling the screen. */
const MAX_TEXT = 200;
/** What copying from a web page or a phone can leave behind, which nobody sees. */
const INVISIBLE = /[\u200B-\u200F\u2060\uFEFF]/g;
/** Whatever is written around an @, right or wrong, so that a mistyped address is shown and not lost. Limited, so that a file of something else is read as fast. */
const ADDRESS = /[^\s,;<>"()[\]]{0,200}@[^\s,;<>"()[\]]*/g;
const EMAIL_SHAPE = /^[^@\s<>(),;:"\\[\]]+@[^@\s<>(),;:"\\[\]]+\.[^@\s<>(),;:"\\[\]]+$/;
const MAX_EMAIL = 200;

/** The same rule as the server's. */
export const isEmail = (text: string): boolean => text.length <= MAX_EMAIL && EMAIL_SHAPE.test(text);

const addressesIn = (text: string): string[] => text.match(ADDRESS) ?? [];
const hasAddress = (cells: readonly string[]): boolean => cells.some((cell) => cell.includes("@"));
const isBlank = (cells: readonly string[]): boolean => cells.every((cell) => cell === "");
const tidyAddress = (text: string): string => text.replace(/^['\u2018]*(mailto:)?/i, "").replace(/[.:'\u2019]+$/, "").toLowerCase();

export const hasLetters = (text: string): boolean => /[a-z\u00C0-\uFFFC]/i.test(text);
/** Words, as names are: no digits and no signs of an address. */
export const isWords = (text: string): boolean => hasLetters(text) && !/[\d@<>/\\]/.test(text);

/** A name without the commas, quotes, dashes and numbering around it, or "" where there is none. */
function nameIn(text: string): string {
  const name = text.replace(/^[\s\d.]*\d[.)]\s/, "").replace(/^[\s,;:<>"'()[\]\-\u2013\u2014\u2022*|]+|[\s,;:<>"'()[\]\-\u2013\u2014\u2022*|]+$/g, "");
  return isWords(name) ? tidy(name, MAX_TEXT) : "";
}

/** The one address of a cell with the name beside it, as in `Ann Smith <ann@example.com>`. What cannot be read comes back as it was. */
export function readCell(cell: string): { address: string; name: string } {
  const found = addressesIn(cell);
  if (found.length !== 1) return { address: tidy(cell, MAX_TEXT), name: "" };
  const at = cell.indexOf(found[0]);
  return { address: tidyAddress(found[0]), name: nameIn(cell.slice(0, at)) || nameIn(cell.slice(at + found[0].length)) };
}

/**
 * Every address of a line. Words that belong to none come back as rows of their
 * own, so that nobody on the list is dropped without a word. A name may hold a
 * comma where its address stands in brackets: `Lee, Bob <bob@example.com>`.
 */
function readLine(text: string): string[][] {
  const found = Array.from(text.matchAll(ADDRESS));
  if (found.length === 0) return [[tidy(text, MAX_TEXT), ""]];
  const endOf = (at: number): number => (at < 0 ? 0 : (found[at].index ?? 0) + found[at][0].length);
  const alone = (parts: readonly string[]): string[][] => parts.map(nameIn).filter((name) => name !== "").map((name) => [name, ""]);
  if (found.length === 1 && !text.includes(";")) {
    const { address, name } = readCell(text);
    const hasNameBefore = nameIn(text.slice(0, found[0].index)) !== "";
    return [[address, name], ...(hasNameBefore ? alone(text.slice(endOf(0)).split(",")) : [])];
  }
  const read = found.flatMap((match, at) => {
    const before = text.slice(endOf(at - 1), match.index);
    const parts = before.split(/<\s*$/.test(before) ? ";" : /[,;]/);
    return [...alone(parts.slice(0, -1)), [tidyAddress(match[0]), nameIn(parts[parts.length - 1])]];
  });
  return [...read, ...alone(text.slice(endOf(found.length - 1)).split(/[,;]/))];
}

function looseRows(text: string, after: number): InviteRow[] {
  return text.split(/\r\n|\r|\n/).flatMap((line, index) => (index < after || line.trim() === "" ? [] : readLine(line).map((cells) => ({ line: index + 1, cells }))));
}

/** Rows copied out of a spreadsheet have tabs between the cells, on every line. */
function isTabbed(text: string): boolean {
  const lines = text.split(/\r\n|\r|\n/).filter((line) => line.trim() !== "");
  return lines.filter((line) => line.includes("\t")).length * 2 >= lines.length;
}

const addressAt = (cells: readonly string[]): number => cells.findIndex((cell) => cell.includes("@"));

/** Whether every row holds one address at most, always in the same place. Then a shorter row only lacks its last cells. */
function isAligned(rows: readonly InviteRow[]): boolean {
  const places = rows.map(({ cells }) => addressAt(cells)).filter((at) => at >= 0);
  return places.length > 1 && new Set(places).size === 1 && rows.every(({ cells }) => cells.filter((cell) => cell.includes("@")).length <= 1);
}

/** Whether rows with commas are a table, or addresses that only have commas between them. */
function isTable(rows: readonly InviteRow[]): boolean {
  const width = Math.max(...rows.map(({ cells }) => cells.length));
  if (width < 2 || (rows.some(({ cells }) => cells.length !== width) && !isAligned(rows))) return false;
  if (rows.some(({ cells }) => cells.some((cell) => /<[^>]*@/.test(cell)))) return false;
  return !hasAddress(rows[0].cells) || rows.every(({ cells }) => cells.filter((cell) => cell.includes("@")).length <= 1);
}

/** "No email yet" and "ask Bob" are said of a person and are no name of a column. */
export const isRemark = (cell: string): boolean => /\b(no|not|none|na|nil|tbd|tba|yet|missing|unknown|pending|ask|later)\b/i.test(cell);

/**
 * Names nobody knows are still names of columns when several stand together
 * above the first address, one of them over the addresses. Anything else there,
 * like "ann(at)example.com", or one of the agency's teams, is about somebody
 * whose address cannot be read, and who has to be shown.
 */
function isUnknownHeading({ cells }: InviteRow, addresses: InviteRow, isTeam: (cell: string) => boolean): boolean {
  const above = cells[addressAt(addresses.cells)] ?? "";
  return cells.filter((cell) => cell !== "").length > 1 && isWords(above) && !/[.?()]/.test(above) && !isRemark(above) && !cells.some(isTeam);
}

/**
 * The rows of a list. `isHeading` knows the usual column names, and strictly
 * where one stands alone. They stand above the first address, perhaps under a
 * title, which is left out.
 */
export function readRows(raw: string, isHeading: (cell: string, isAlone: boolean) => boolean, isTeam: (cell: string) => boolean): InviteRows {
  const text = raw.replace(INVISIBLE, "");
  const tabbed = isTabbed(text);
  const rows = parseCsv(text, tabbed ? "\t" : undefined, true).map((cells, index) => ({ line: index + 1, cells })).filter(({ cells }) => !isBlank(cells));
  const firstAddress = rows.findIndex(({ cells }) => hasAddress(cells));
  const above = firstAddress < 0 ? rows : rows.slice(0, firstAddress);
  const known = above.findIndex(({ cells }) => { const filled = cells.filter((cell) => cell !== ""); return filled.some((cell) => isHeading(cell, filled.length === 1)); });
  // One heading over a list of addresses says nothing that the addresses do not.
  if (known >= 0 && !tabbed && above[known].cells.filter((cell) => cell !== "").length < 2) return { kind: "loose", headers: null, rows: looseRows(text, above[known].line) };
  if (known < 0 && !tabbed && (rows.length === 0 || !isTable(rows))) return { kind: "loose", headers: null, rows: looseRows(text, 0) };
  const heading = known >= 0 ? known : above.length > 0 && firstAddress > 0 && isUnknownHeading(above[0], rows[firstAddress], isTeam) ? 0 : -1;
  const body = rows.slice(heading + 1);
  if (heading < 0) return { kind: "table", headers: null, rows: body };
  const width = Math.max(...rows.slice(heading, heading + 2).map(({ cells }) => cells.length));
  return { kind: "table", headers: Array.from({ length: width }, (_, at) => rows[heading].cells[at] || `Column ${at + 1}`), rows: body };
}

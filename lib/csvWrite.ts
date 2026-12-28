/**
 * lib/csvWrite.ts
 *
 * Writes a table as a CSV file that a spreadsheet opens as it was meant.
 * Text is what people typed or imported, so text a spreadsheet would run as a
 * formula is marked as text. Reading CSV is lib/csvImport.ts.
 */

export type CsvValue = string | number | boolean | null | undefined;

/** The signs a spreadsheet takes for a formula, in their full-width form too, also behind spaces. */
const FORMULA = /^\s*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20]|^[\t\r\n]/;
/** Tells Excel that the file is UTF-8, so accents survive. */
const BYTE_ORDER_MARK = "\uFEFF";
const LINE_END = "\r\n";

function textCell(text: string): string {
  const safe = FORMULA.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** An unknown value is an empty cell, never a zero. A number is written plain, so -5000 can still be added up. */
export function csvCell(value: CsvValue): string {
  if (value === null || value === undefined || value === "") return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  if (typeof value === "boolean") return value ? "yes" : "no";
  return textCell(value);
}

export function toCsv(headers: readonly string[], rows: readonly (readonly CsvValue[])[]): string {
  return BYTE_ORDER_MARK + [headers, ...rows].map((row) => row.map(csvCell).join(",") + LINE_END).join("");
}

import { expect, test } from "vitest";
import { parseCsv } from "./csvImport";
import { csvCell, toCsv } from "./csvWrite";

test("text a spreadsheet would run as a formula is marked as text, and numbers stay numbers", () => {
  expect(csvCell('=HYPERLINK("http://example.com","Click")')).toBe(`"'=HYPERLINK(""http://example.com"",""Click"")"`);
  expect(csvCell("+1 512 555 0100")).toBe(`"'+1 512 555 0100"`);
  expect(csvCell("  @SUM(A1)")).toBe(`"'  @SUM(A1)"`);
  expect(csvCell("\uFF1D1+1")).toBe(`"'\uFF1D1+1"`);
  expect(csvCell("\t=1")).toBe(`"'\t=1"`);
  expect(csvCell("-5000")).toBe(`"'-5000"`);
  expect(csvCell(-5000)).toBe("-5000");
});

test("what is unknown is an empty cell, never a zero", () => {
  expect([null, undefined, "", Number.NaN, 0, true, false].map(csvCell)).toEqual(["", "", "", "", "0", "yes", "no"]);
});

test("quotes, commas and line breaks come back as they were", () => {
  const rows = [["Ann \"Annie\" Ortiz", "Call first,\nthen write"], ["Zoë", "x"]];
  const text = toCsv(["Name", "=Notes"], rows);
  expect(text.startsWith("\uFEFF\"Name\",\"'=Notes\"\r\n")).toBe(true);
  expect(parseCsv(text.slice(1)).slice(1)).toEqual(rows);
});

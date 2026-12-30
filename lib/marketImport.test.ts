import { expect, test } from "vitest";
import { readTable } from "./csvImport";
import { checkMarketRows, confirmedBefore, fileKeyOf, guessMarketMapping, stillListed, withoutConfirming } from "./marketImport";
import { addMarketRecords, confirmListed, lastConfirmed, newImportId, parseMarketRecords, type MarketRecord } from "./marketRecords";

const HEADERS = "Address,Zip,Status,List Price,Sq Ft,Beds,PropertyType,PropertySubType";
const FIRST = [HEADERS, "1 Oak St,78704,Active,500000,1800,3,Residential,Condominium", "2 Oak St,78704,Active,510000,1900,3,Residential,Single Family Residence"].join("\n");
/** 1 Oak St as it was, 2 Oak St for less, and a home the first file did not have. */
const LATER = [HEADERS, "1 Oak St,78704,Active,500000,1800,3,Residential,Condominium", "2 Oak St,78704,Active,495000,1900,3,Residential,Single Family Residence", "3 Oak St,78704,Active,520000,2000,4,Residential,"].join("\n");

function check(text: string, existing: readonly MarketRecord[], today: string) {
  const table = readTable(text);
  if ("error" in table) throw new Error(table.error);
  const fileKey = fileKeyOf(table);
  const rows = checkMarketRows(table, { mapping: guessMarketMapping(table.headers), defaultKind: null, defaultArea: "", source: "Test MLS", existing, today });
  const homes = rows.flatMap(({ status, comparable }) => (status === "ready" && comparable !== null ? [comparable] : []));
  return { homes, fileKey, confirmed: stillListed(rows, existing, fileKey), importId: newImportId(new Date(`${today}T10:00:00Z`), fileKey) };
}

test("a new file confirms the homes it has unchanged, and a file that was read before confirms none", () => {
  const first = check(FIRST, [], "2026-12-01");
  expect(first.homes.map(({ propertyType }) => propertyType)).toEqual(["Condo", "Single-family home"]);
  const records = addMarketRecords([], first.homes, first.importId, "2026-12-01");

  const later = check(LATER, records, "2026-12-20");
  expect([later.homes.map(({ address }) => address), later.confirmed.size]).toEqual([["2 Oak St", "3 Oak St"], 1]);
  const now = addMarketRecords(confirmListed(records, later.confirmed, "2026-12-20", later.fileKey), later.homes, later.importId, "2026-12-20");
  expect(now.map(lastConfirmed)).toEqual(["2026-12-20", "2026-12-20", "2026-12-20"]);

  // Both files again, weeks later: neither is newer word of a home.
  expect([FIRST, LATER].map((file) => check(file, now, "2027-01-15").confirmed.size)).toEqual([0, 0]);
  expect(withoutConfirming(confirmListed(records, later.confirmed, "2026-12-20", later.fileKey), confirmedBefore(records, later.confirmed, "2026-12-20", later.fileKey))).toEqual(records);
});

test("a file that only confirmed homes is known when it comes again, and does not bring an older price back", () => {
  const first = check(LATER, [], "2026-09-20");
  const records = addMarketRecords([], first.homes, first.importId, "2026-09-20");
  const [head, one, two] = LATER.split("\n");
  const only = [head, one, two].join("\n");
  const second = check(only, records, "2026-10-08");
  expect([second.homes.length, second.confirmed.size]).toEqual([0, 2]);
  const confirmed = parseMarketRecords(JSON.stringify(confirmListed(records, second.confirmed, "2026-10-08", second.fileKey)));

  const third = check([head, one.replace("500000", "470000")].join("\n"), confirmed, "2026-11-10");
  const now = addMarketRecords(confirmed, third.homes, third.importId, "2026-11-10");
  const again = check(only, now, "2026-12-30");
  expect([again.homes.length, again.confirmed.size]).toEqual([0, 0]);
});

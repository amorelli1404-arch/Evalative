/**
 * lib/marketRecords.test.ts
 *
 * The local medians against a list small enough to work out by hand, and a
 * file read from its first line to the records it leaves.
 */

import { describe, expect, test } from "vitest";
import { readTable } from "./csvImport";
import { checkMarketRows, guessMarketMapping } from "./marketImport";
import { addMarketRecords, areaFigures, areasOfProperty, parseMarketRecords, pastMedian, sampleText, typicalFromRecords, type MarketRecord } from "./marketRecords";

const TODAY = "2026-12-27";
const FILE = [
  "Address,ZIP Code,Status,Sold Price,Close Date,DOM,Sq Ft,List Price",
  "1 Oak St,2139,Closed,\"$400,000\",11/02/2026,10,1600,",
  "2 Oak St,02139,Closed,500000,2026-10-15,20,2000,",
  "3 Oak St,02139-1234,Closed,450000,09/01/2026,30,1500,",
  "4 Oak St,02139,Closed,300000,08/20/2026,40,1000,",
  "5 Oak St,02139,Closed,600000,01/10/2026,60,,",
  "6 Oak St,02139,Active,,,45,1700,525000",
  "7 Oak St,02139,Active,,,30,1700,510000",
  "8 Elm St,02140,Closed,700000,11/20/2026,15,2100,",
  "1 Oak Street,02139,Closed,400000,11/02/2026,10,1600,",
  "9 Oak St,02139,Closed,410000,,12,1500,",
].join("\r\n");

function read(existing: readonly MarketRecord[] = []) {
  const table = readTable(FILE);
  if ("error" in table) throw new Error(table.error);
  return checkMarketRows(table, { mapping: guessMarketMapping(table.headers), defaultKind: null, defaultArea: "", source: "Test MLS", existing, today: TODAY });
}
const readyHomes = (existing?: readonly MarketRecord[]) => read(existing).flatMap(({ status, comparable }) => (status === "ready" && comparable !== null ? [comparable] : []));
const RECORDS = addMarketRecords([], readyHomes(), "import-1", TODAY);

describe("the agency's market records", () => {
  test("a file becomes records: ZIP codes whole, duplicates and undated sales kept out, a second import counted once", () => {
    const rows = read();
    expect(rows.map(({ status }) => status)).toEqual(["ready", "ready", "ready", "ready", "ready", "ready", "ready", "ready", "duplicate", "error"]);
    expect(rows[0].comparable).toMatchObject({ area: "02139", price: 400_000, soldOn: "2026-11-02", daysOnMarket: 10, sqft: 1600 });
    expect(rows[2].comparable?.area).toBe("02139");

    // Two units of one building are two homes.
    const units = readTable("Address,Unit #,Zip,Status,List Price\r\n\"100 Congress Ave, Austin\",1204,78701,Active,500000\r\n\"100 Congress Ave, Austin\",#1506,78701,Active,510000");
    if ("error" in units) throw new Error(units.error);
    const building = checkMarketRows(units, { mapping: guessMarketMapping(units.headers), defaultKind: null, defaultArea: "", source: "Test MLS", existing: [], today: TODAY });
    expect(building.map(({ status, address }) => [status, address])).toEqual([["ready", "100 Congress Ave Unit 1204, Austin"], ["ready", "100 Congress Ave Unit 1506, Austin"]]);

    // The same file again: the sales are there already, the two homes for sale are brought up to date.
    const again = addMarketRecords(RECORDS, readyHomes(RECORDS), "import-2", TODAY);
    expect(again).toHaveLength(RECORDS.length);
    expect(parseMarketRecords(JSON.stringify(again))).toEqual(again);

    // 6 Oak St has been for sale for 45 days: a sale from last winter leaves the listing, a sale this week ends it.
    const listing = RECORDS.find(({ kind }) => kind === "asking") as MarketRecord;
    const saleOn = (soldOn: string) => addMarketRecords(RECORDS, [{ ...listing, kind: "sold", soldOn }], "import-3", TODAY);
    expect(saleOn("2026-02-10").filter(({ kind }) => kind === "asking")).toHaveLength(2);
    expect(saleOn("2026-12-20").filter(({ kind }) => kind === "asking")).toHaveLength(1);
  });

  test("medians match the hand-worked example, with their sample and dates, and hide below five", () => {
    const year = areaFigures(RECORDS, "02139", 12, TODAY);
    // 300, 400, 450, 500 and 600 thousand; 10, 20, 30, 40 and 60 days
    expect(year.price).toEqual({ value: 450_000, count: 5, from: "2026-01-10", to: "2026-11-02" });
    expect(year.days.value).toBe(30);
    // One sale has no size, which leaves four.
    expect(year.pricePerSqft).toMatchObject({ value: null, count: 4 });
    expect(sampleText(year.price)).toBe("5 sales, Jan 10, 2026 to Nov 2, 2026");
    // Six months leave out the sale in January; the other area has one sale.
    expect(areaFigures(RECORDS, "02139", 6, TODAY).price).toMatchObject({ value: null, count: 4 });
    expect(areaFigures(RECORDS, "02140", 12, TODAY).price.value).toBeNull();
  });

  test("a listing is compared with its own area, and only homes past the median are flagged", () => {
    const home = { title: "20 Oak St", locality: "Cambridge, MA 02139" };
    expect(typicalFromRecords(RECORDS, home, TODAY, false)).toMatchObject({ days: 30, kind: "records" });
    expect(typicalFromRecords(RECORDS, { title: "3 Elm St", locality: "Cambridge, MA 02140" }, TODAY, false)).toBeNull();
    expect(areasOfProperty({ title: "5 Main St, Austin, TX 78701", locality: "" }, ["78701", "AUSTIN", "Austin, TX", "Dallas"])).toEqual(["78701", "AUSTIN", "Austin, TX"]);
    expect(areasOfProperty({ title: "5 Main St", locality: "Santa Fe, NM 87501" }, ["SANTA FE"])).toEqual(["SANTA FE"]);
    expect(areasOfProperty({ title: "5 Main St", locality: "Austin, MN" }, ["Austin, TX"])).toEqual([]);
    // 45 days is past 30; 30 days is not.
    expect(pastMedian(RECORDS, TODAY).map(({ record }) => record.address)).toEqual(["6 Oak St"]);
  });
});

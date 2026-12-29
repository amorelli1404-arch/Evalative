/**
 * lib/agencyOpportunities.test.ts
 *
 * Every rule once with a match and once without, what a dismissal remembers,
 * and the same file imported twice.
 */

import { describe, expect, test } from "vitest";
import { agencyOpportunities, withDecisions, type OpportunityInput } from "./agencyOpportunities";
import { EMPTY_CLIENT, type Client } from "./clients";
import { readTable } from "./csvImport";
import { EMPTY_LISTING, NO_PRICES, type Listing } from "./listings";
import { changeCount, marketChanges } from "./marketChanges";
import { checkMarketRows, fileKeyOf, guessMarketMapping } from "./marketImport";
import { addMarketRecords, listPriceFigures, newImportId, parseMarketRecords, undoOf, withUndone, type MarketRecord } from "./marketRecords";
import { EMPTY_COSTS } from "./netSheet";
import { decide, isDecided } from "./opportunityDecisions";
import { DEFAULT_SETTINGS } from "./opportunitySettings";
import type { PropertyRecord } from "./propertyRecords";
import { sampleAgency } from "./sampleAgency";
import { changeValuation, addValuation, EMPTY_VALUATION_DETAILS, type Valuation } from "./valuations";

const TODAY = "2026-12-27";
const at = (day: string): string => `${day}T12:00:00.000Z`;
const listing = (change: Partial<Listing>): Listing => ({ ...EMPTY_LISTING, id: "l1", propertyId: "p1", prices: NO_PRICES, costs: EMPTY_COSTS, comparables: [], typicalDaysEntered: null, presentation: "none", presentationOn: null, addedAt: at("2026-12-01"), updatedAt: at("2026-12-01"), ...change });
const client = (change: Partial<Client>): Client => ({ ...EMPTY_CLIENT, id: "c1", name: "Pat Example", propertyIds: ["p1"], addedAt: at("2025-01-01"), ...change });
const property = (id: string, title: string): PropertyRecord => ({ id, title, locality: "Testville, MA 02139" }) as PropertyRecord;
const HOMES = [property("p1", "1 Oak St"), property("p2", "2 Elm St")];
const record = (change: Partial<MarketRecord>): MarketRecord => ({ id: "r1", importId: "one", importedOn: "2026-12-20", address: "9 Pine St", area: "02139", kind: "sold", price: 400_000, soldOn: "2026-12-10", sqft: 1500, daysOnMarket: 20, source: "Test MLS", ...change });

const input = (change: Partial<OpportunityInput>): OpportunityInput => ({
  listings: [], clients: [], valuations: [], marketRecords: [], today: TODAY, settings: DEFAULT_SETTINGS,
  recordOf: (id) => HOMES.find((home) => home.id === id) ?? null,
  typicalOf: () => ({ days: 20, basis: "median of 6 sales", kind: "records" }),
  ...change,
});
const found = (change: Partial<OpportunityInput>): string[] => agencyOpportunities(input(change)).items.map(({ id }) => id);

/** A valuation far enough along to be shown, last changed on this day. */
function valued(day: string): Valuation {
  const now = new Date(at(day));
  const [started] = addValuation([], { ...EMPTY_VALUATION_DETAILS, property: { ...EMPTY_VALUATION_DETAILS.property, address: "1 Oak St", locality: "Testville", sqft: 1500 }, propertyId: "p1" }, "v1", now);
  const comparables = [1, 2, 3].map((n) => ({ id: `k${n}`, address: `${n} Fir St`, kind: "sold" as const, price: 400_000 + n * 10_000, soldOn: "2026-06-01", sqft: 1500, bedrooms: null, bathrooms: null, distanceMiles: null, daysOnMarket: null, source: "Test", isIncluded: true, leftOutReason: "", adjustments: [] }));
  return changeValuation(started, { comparables }, now);
}

describe("opportunities", () => {
  test("an active listing past the local median, and one that is not", () => {
    expect(found({ listings: [listing({ stage: "active", listedOn: "2026-11-01", listPrice: 500_000 })] })).toContain("price:l1");
    expect(found({ listings: [listing({ stage: "active", listedOn: "2026-12-20", listPrice: 500_000 })] })).not.toContain("price:l1");
  });

  test("a lead without a valuation, one with, and one whose home is for sale in a file", () => {
    expect(found({ listings: [listing({ stage: "lead" })] })).toEqual(["valuation:l1"]);
    expect(found({ listings: [listing({ stage: "lead" })], valuations: [valued("2026-12-20")] })).toEqual([]);
    const taken = agencyOpportunities(input({ listings: [listing({ stage: "lead" })], marketRecords: [record({ address: "1 Oak Street", kind: "asking", soldOn: null })] }));
    expect(taken).toMatchObject({ items: [], forSaleElsewhere: ["1 Oak St"] });
    // Under contract, and in a file that names the neighborhood.
    expect(found({ listings: [listing({ stage: "lead" })], marketRecords: [record({ address: "1 Oak Street", area: "Fresh Pond", kind: "held", soldOn: null })] })).toEqual([]);
    expect(agencyOpportunities(input({ listings: [listing({ stage: "lead", propertyId: "gone" })] }))).toMatchObject({ items: [], uncheckedCount: 1 });
  });

  test("a valuation of an open listing after 90 days, and before", () => {
    const listings = [listing({ stage: "signed" })];
    expect(found({ listings, valuations: [valued("2026-09-01")] })).toEqual(["refresh:l1"]);
    expect(found({ listings, valuations: [valued("2026-10-01")] })).toEqual([]);
  });

  test("an expired listing, and one that sold, is for sale again, or is the agency's own", () => {
    const expired = record({ kind: "off", offStatus: "expired", offOn: "2026-12-01", soldOn: null });
    const [item] = agencyOpportunities(input({ marketRecords: [expired] })).items;
    expect(item).toMatchObject({ kind: "ended", property: "9 Pine St, 02139", source: "Test MLS", asOf: "2026-12-20", since: "2026-12-01" });
    expect(found({ marketRecords: [expired, record({ id: "r2" })] })).toEqual([]);
    expect(found({ marketRecords: [expired, record({ id: "r2", kind: "asking", soldOn: null })] })).toEqual([]);
    expect(found({ marketRecords: [record({ ...expired, address: "1 Oak St" })], listings: [listing({ stage: "active" })] })).toEqual([]);
    expect(found({ marketRecords: [record({ ...expired, offOn: "2025-01-01" })] })).toEqual([]);
  });

  test("a past client with new sales nearby, and one valued since or without sales nearby", () => {
    const past = { clients: [client({ stage: "closed" })], marketRecords: [record({})] };
    expect(found(past)).toEqual(["past:c1"]);
    expect(found({ ...past, marketRecords: [record({ area: "90210" })] })).toEqual([]);
    expect(found({ ...past, valuations: [valued("2026-12-21")] })).toEqual([]);
    expect(found({ ...past, clients: [client({ stage: "new" })] })).toEqual([]);
    // A newer file about another area takes nothing away, and a sale of the home itself counts whichever file has it.
    const elsewhere = record({ id: "r2", importId: "two", importedOn: "2026-12-26", area: "90210" });
    expect(found({ ...past, marketRecords: [record({}), elsewhere] })).toEqual(["past:c1"]);
    expect(found({ ...past, marketRecords: [record({}), record({ id: "r3", importId: "old", importedOn: "2026-11-01", address: "1 Oak St", soldOn: "2026-10-05" })] })).toEqual([]);
  });

  test("a dismissal lasts until the evidence changes, and saving outlives it", () => {
    const itemsWith = (price: number) => agencyOpportunities(input({ marketRecords: [record({ kind: "off", offStatus: "expired", offOn: "2026-12-01", soldOn: null, price })] })).items;
    const [item] = itemsWith(400_000);
    const dismissed = decide([], { id: item.id, title: item.property }, { dismissedKey: item.evidenceKey, isSaved: true }, TODAY);
    expect(withDecisions(itemsWith(400_000), dismissed)[0]).toMatchObject({ isDismissed: true, isSaved: true });
    expect(withDecisions(itemsWith(380_000), dismissed)[0]).toMatchObject({ isDismissed: false, isSaved: true });
    expect(decide(dismissed, { id: item.id, title: "" }, { dismissedKey: null, isSaved: false }, TODAY).filter(isDecided)).toEqual([]);
  });

  test("time passing is no new evidence", () => {
    const past = { clients: [client({ stage: "closed" })], marketRecords: [record({ id: "r0", soldOn: "2026-01-02" }), record({})] };
    const active = { listings: [listing({ stage: "active", listedOn: "2026-11-01", listPrice: 500_000 })] };
    const keysOn = (today: string, days: number) => agencyOpportunities(input({ ...past, ...active, today, typicalOf: () => ({ days, basis: "median", kind: "records", version: "one" }) })).items.map(({ evidenceKey }) => evidenceKey);
    expect(keysOn("2027-02-01", 22)).toEqual(keysOn(TODAY, 20));
  });
});

describe("the same file twice, and the next one", () => {
  const read = (rows: string[], existing: readonly MarketRecord[], importId: string, day: string) => {
    const table = readTable(["Address,Zip,Status,Sold Price,Close Date,List Price,Original List Price,Off Market Date", ...rows].join("\r\n"));
    if ("error" in table) throw new Error(table.error);
    const checked = checkMarketRows(table, { mapping: guessMarketMapping(table.headers), defaultKind: null, defaultArea: "", source: "Test MLS", existing, today: day });
    const homes = checked.flatMap(({ status, comparable }) => (status === "ready" && comparable !== null ? [comparable] : []));
    return { table, statuses: checked.map(({ status }) => status), records: homes.length === 0 ? [...existing] : addMarketRecords(existing, homes, importId, day) };
  };
  const FILE = ["1 Oak St,02139,Closed,400000,2026-11-02,410000,420000,", "6 Oak St,02139,Active,,,525000,,", "7 Oak St,02139,Expired,,,610000,,2026-12-01"];

  test("adds nothing the second time, and names what the next file changed", () => {
    const first = read(FILE, [], "import-1", "2026-12-20");
    expect(first.statuses).toEqual(["ready", "ready", "ready"]);
    const again = read(FILE, first.records, "import-2", TODAY);
    expect(again.statuses).toEqual(["duplicate", "duplicate", "duplicate"]);
    expect(again.records).toEqual(first.records);

    const next = read(["6 Oak St,02139,Active,,,499000,,", "8 Oak St,02139,Active,,,450000,,"], again.records, "import-3", TODAY);
    const changes = marketChanges(next.records, null, TODAY);
    expect(changes).toMatchObject({ sales: [], ended: [], listings: [{ address: "8 Oak St" }], priceChanges: [{ address: "6 Oak St", previousPrice: 525_000, price: 499_000 }] });
    expect(marketChanges(next.records, ["90210"], TODAY)).toSatisfy((elsewhere) => elsewhere !== null && changeCount(elsewhere) === 0);
  });

  test("an older file again brings nothing back, and undo leaves a colleague's file alone", () => {
    const importOf = (rows: string[], existing: readonly MarketRecord[], day: string) => {
      const id = newImportId(new Date(at(day)), fileKeyOf(read(rows, [], "check", day).table));
      return { id, ...read(rows, existing, id, day) };
    };
    const november = ["1 Oak St,02139,Active,,,600000,,", "3 Oak St,02139,Active,,,600000,,"];
    const first = importOf(november, [], "2026-11-01");
    const second = importOf(["1 Oak St,02139,Closed,590000,2026-11-20,600000,600000,", "3 Oak St,02139,Active,,,550000,,"], first.records, "2026-12-01");
    expect(importOf(november, second.records, "2026-12-02").statuses).toEqual(["error", "duplicate"]);

    const colleague = record({ id: "theirs", importId: "theirs", address: "50 Fir St" });
    const undone = withUndone([...second.records, colleague], undoOf(first.records, second.records, second.id));
    expect(undone.map(({ id }) => id).sort()).toEqual([...first.records.map(({ id }) => id), "theirs"].sort());
  });

  test("a home under contract keeps an expired row out, and two imports of one file count once", () => {
    expect(read(["7 Oak St,02139,Expired,,,610000,,2026-12-01", "7 Oak St,02139,Pending,,,600000,,"], [], "import-1", TODAY).statuses).toEqual(["error", "ready"]);
    const twice = [...read(FILE, [], "import-1", TODAY).records, ...read(FILE, [], "import-2", TODAY).records];
    expect(parseMarketRecords(JSON.stringify(twice))).toHaveLength(3);
  });

  test("the current price of a sold home is not its list price", () => {
    const table = readTable(["Address,Zip,Status,Current Price,List Price,Original List Price,Close Price,Close Date", ...[1, 2, 3, 4, 5].map((n) => `${n} Oak St,02139,Closed,480000,500000,500000,480000,2026-11-0${n}`)].join("\n"));
    if ("error" in table) throw new Error(table.error);
    const homes = checkMarketRows(table, { mapping: guessMarketMapping(table.headers), defaultKind: null, defaultArea: "", source: "Test MLS", existing: [], today: TODAY }).flatMap(({ comparable }) => comparable ?? []);
    expect(listPriceFigures(addMarketRecords([], homes, "import-1", TODAY), "02139", 12, TODAY)).toMatchObject({ saleToList: { value: 96 }, priceCuts: { cut: 0 } });
  });
});

test("the sample has a past client to remind and a listing to review, on any day", () => {
  for (const today of [TODAY, "2028-02-25", "2027-07-01"]) {
    const { items } = agencyOpportunities(input({ ...sampleAgency(today), today }));
    expect(items.map(({ kind }) => kind), today).toEqual(expect.arrayContaining(["past", "price"]));
    expect(items.find(({ kind }) => kind === "past")?.reminder?.clientName, today).toBe("Taylor Quinn");
  }
});

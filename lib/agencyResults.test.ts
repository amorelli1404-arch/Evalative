import { describe, expect, test } from "vitest";
import { agencyMonth } from "./agencyMonth";
import { booksBy, datesToFill, ownAmongSales, pipelineCommission, resultsBook, resultsIn, soldShare, type ResultsInput } from "./agencyResults";
import { endingsOffered } from "./listingEndings";
import { parseListing, type Listing } from "./listings";
import type { MarketRecord } from "./marketRecords";
import { periodOf } from "./profit/periods";
import { parseValuation, type Valuation } from "./valuations";

const TODAY = "2027-08-15";
const Q1 = periodOf("quarter", "2027-02-01");
const TEAM = [{ id: "u1", name: "Dana Cole" }, { id: "u2", name: "Sam Lee" }];

const listing = (id: string, change: Partial<Listing>): Listing => parseListing({ id, propertyId: `p-${id}`, stage: "closed", agent: "Dana Cole", ...change }) as Listing;
const valuation = (id: string, on: string, change: Partial<Valuation> = {}): Valuation => {
  const content = { property: { address: `${id} Oak St`, locality: "Austin, TX 78701" }, propertyId: `p-${id}`, clientId: null, agent: "", ...change };
  return parseValuation({ ...content, id, approval: { on, content }, firstApprovedOn: on, ...change }) as Valuation;
};
const bookOf = (listings: Listing[], valuations: Valuation[] = [], marketRecords: MarketRecord[] = [], change: Partial<ResultsInput> = {}) =>
  resultsBook({ listings, valuations, marketRecords, today: TODAY, team: TEAM, homeOf: (id) => ({ title: `${id.slice(2)} Oak St`, locality: "Austin, TX 78701" }), assignedTo: () => null, ...change });

describe("agency results", () => {
  test("a listing that ended or was lost is never sold, and a share needs recorded endings and five finished listings", () => {
    const sold = [1, 2, 3, 4].map((n) => listing(`${n}`, { signedOn: "2027-01-02", closesOn: "2027-02-10" }));
    const ended = listing("5", { signedOn: "2027-01-02", endedAs: "expired", endedOn: "2027-03-01" });
    const lost = listing("6", { endedAs: "lost", endedOn: "2027-03-01" });
    const undated = [listing("7", {}), listing("8", { signedOn: "2027-01-02", endedAs: "withdrawn" })];
    const all = [...sold, ended, lost, ...undated];
    const results = resultsIn(bookOf(all), Q1);
    expect([results.won, results.sold, results.ended].map(({ counted }) => counted.length)).toEqual([6, 4, 1]);
    expect(results.sold.leftOut.map(({ record, reason }) => [record.id, reason])).toEqual([["7", "No closing day"]]);
    expect(soldShare(results, Q1)).toEqual({ finished: 5, percent: 80, isRecorded: true });
    expect(soldShare(results, periodOf("quarter", "2026-12-31")).percent).toBeNull();
    // Nobody is asked for the signing day of a home that was never won.
    expect(datesToFill(bookOf(all)).filter(({ isUncounted }) => isUncounted).map(({ record }) => record.id).sort()).toEqual(["7"]);
    expect(agencyMonth(all, [], "2027-01-20")).toMatchObject({ now: { won: 6 }, leftOut: { unsignedDay: 1 } });
  });

  test("a signed listing stays won and ended when it is called not won, and one that was never signed can only end as not won", () => {
    const { won, ended } = resultsIn(bookOf([listing("1", { signedOn: "2027-01-05", endedAs: "lost", endedOn: "2027-03-01" })]), Q1);
    expect([won.counted.length, ended.counted.length]).toEqual([1, 1]);
    const offered = (stage: Listing["stage"], signedOn: string | null, chosen?: Listing["endedAs"]) => endingsOffered({ stage, signedOn }, chosen).map(({ value }) => value);
    expect(offered("appointment", null)).toEqual(["lost"]);
    expect(offered("active", null)).toEqual(["withdrawn", "expired", "cancelled"]);
    expect(offered("closed", null)).toHaveLength(4);
    expect(offered("closed", "2027-01-05", "lost")).toContain("lost");
  });

  test("a valued home is signed only by an agreement after the valuation, once per home, also when it is approved again", () => {
    const valuations = [
      valuation("1", "2027-01-10"), valuation("2", "2027-01-10"), valuation("3", "2027-01-10"), valuation("4", "2027-01-10"),
      // Approved again in the summer, and a second valuation of the same home.
      { ...valuation("5", "2027-07-01"), firstApprovedOn: "2027-01-10" }, valuation("1b", "2027-03-01", { propertyId: "p-1" }),
    ];
    const listings = [
      listing("1", { stage: "active", signedOn: "2027-02-01" }), listing("2", { stage: "active", signedOn: "2026-12-01" }),
      listing("3", { endedAs: "lost", endedOn: "2027-02-01" }), listing("4", { stage: "active", signedOn: "2027-06-30" }),
    ];
    const { approved, valued } = resultsIn(bookOf(listings, valuations), Q1);
    expect(approved.counted).toHaveLength(6);
    expect([valued.counted.length, valued.signed, valued.notWon, valued.open]).toEqual([4, 2, 1, 1]);
    expect(valued.within).toMatchObject({ homes: 4, signed: 1 });
    expect(valued.leftOut.map(({ record }) => record.id)).toEqual(["2"]);
  });

  test("times and prices rest on what is on record, and there is no median below five", () => {
    const base = { signedOn: "2027-01-01", listedOn: "2027-01-05", contractOn: "2027-01-15", closesOn: "2027-02-20" };
    const known = [1, 2, 3, 4].map((n) => listing(`${n}`, { ...base, originalPrice: 500_000, soldPrice: 490_000 }));
    const fromFile = listing("5", { ...base, listPrice: 380_000, priceHistory: [{ id: "a", on: "2027-01-02", price: 400_000 }, { id: "b", on: "2027-02-01", price: 380_000 }] });
    // Typed in after a cut: its first price on record is not the original one.
    const late = listing("6", { ...base, contractOn: "2026-12-30", soldPrice: 300_000, priceHistory: [{ id: "c", on: "2027-02-01", price: 310_000 }] });
    const sale = { id: "s1", importId: "i", importedOn: "2027-03-01", kind: "sold", address: "5 Oak Street", area: "78701", price: 392_000, soldOn: "2027-02-22", source: "MLS file" } as MarketRecord;
    const book = bookOf([...known, fromFile, late], [], [sale, { ...sale, id: "s2", address: "99 Elm St" }]);
    const { toContract, toClosing, priceKept } = resultsIn(book, Q1);
    expect([toContract.median, toContract.average, toClosing.median, priceKept.median]).toEqual([10, 10, 46, 98]);
    expect([toContract, priceKept].map(({ leftOut }) => leftOut.map(({ record, reason }) => `${record.id} ${reason}`))).toEqual([["6 Its days are out of order"], ["6 No original list price"]]);
    expect(resultsIn(bookOf(known), Q1).toContract).toMatchObject({ median: null, average: null });
    const { areas, missing } = ownAmongSales(book, Q1);
    expect(areas.map(({ area, sales, counted }) => [area, sales, counted.length])).toEqual([["78701", 2, 1]]);
    expect(missing).toHaveLength(5);
  });

  test("commission takes the listing's rate, else its valuation's, and names what is missing; work counts for the agent named on it", () => {
    const costs = (commissionPercent: number | null) => ({ mortgagePayoff: null, commissionPercent, closingCosts: null, otherCosts: null });
    const comparables = [1, 2, 3].map((n) => ({ id: `c${n}`, address: `${n} Elm St`, kind: "sold", price: 400_000, soldOn: "2027-07-01", sqft: 1_500, source: "MLS" })) as unknown as Valuation["comparables"];
    const valued = valuation("2", "2027-07-20", { costs: costs(6), comparables, hasDataRights: true, property: { address: "2 Oak St", locality: "Austin, TX 78701", sqft: 1_500, bedrooms: 3, bathrooms: 2, yearBuilt: null } });
    const listings = [
      listing("1", { stage: "active", listPrice: 500_000, costs: costs(5) }), listing("2", { stage: "active", listPrice: 400_000, agent: "" }),
      listing("3", { stage: "active", listPrice: 300_000, agent: "Gone Person" }), listing("4", { stage: "lead", listPrice: 900_000, costs: costs(5) }),
    ];
    const book = bookOf(listings, [valued], [], { assignedTo: () => "u2" });
    const [signed, active] = pipelineCommission(book, [valued]);
    expect(signed.total).toBeNull();
    expect([active.total, active.leftOut.map(({ record, reason }) => [record.id, reason])]).toEqual([49_000, [["3", "No commission rate"]]]);
    expect(Object.fromEntries(Array.from(booksBy(book, ({ person }) => person)).map(([key, own]) => [String(key), own.listings.length]))).toEqual({ u1: 2, u2: 1, null: 1 });
  });
});

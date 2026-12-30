import { expect, test } from "vitest";
import { closestFirst, comparisonText, suggestComparables, type LookedUpListing } from "./comparableSuggestions";
import { readTable } from "./csvImport";
import { checkMarketRows, guessMarketMapping } from "./marketImport";
import { addMarketRecords, parseMarketRecords, type MarketRecord } from "./marketRecords";
import { EMPTY_PROPERTY, withComparables } from "./valuations";

const TODAY = "2026-12-27";
const property = { ...EMPTY_PROPERTY, address: "18 Test Lane", locality: "Austin, TX 78704", sqft: 1900, bedrooms: 3, bathrooms: 2 };
const FILE = [
  "Address,Zip,Status,Sold Price,Sale Date,Sq Ft,Beds,Baths",
  "1 Near St,78704,Sold,410000,11/5/2026,1938,3,2",
  "2 Older St,78704,Sold,405000,2/5/2026,1700,4,2",
  "3 Bare St,78704,Sold,399000,10/5/2026,1880,,",
  "4 Big St,78704,Sold,700000,11/5/2026,2900,3,2",
  "5 Rooms St,78704,Sold,420000,11/5/2026,1900,5,2",
  "6 Long Ago St,78704,Sold,380000,11/5/2025,1900,3,2",
  "7 Elsewhere St,78745,Sold,410000,11/5/2026,1900,3,2",
  "18 Test Ln,78704,Sold,350000,6/1/2026,1900,3,2",
  "9 Twice St,78704,Sold,390000,3/1/2026,1900,3,2",
  "9 Twice Street,78704,Sold,430000,12/1/2026,1900,3,2",
].join("\n");

function records(): MarketRecord[] {
  const table = readTable(FILE);
  if ("error" in table) throw new Error(table.error);
  const rows = checkMarketRows(table, { mapping: guessMarketMapping(table.headers), defaultKind: null, defaultArea: "", source: "Test MLS", existing: [], today: TODAY });
  return parseMarketRecords(JSON.stringify(addMarketRecords([], rows.flatMap(({ comparable }) => (comparable === null ? [] : [comparable])), "import-1", TODAY)));
}
const listing = (formatted_address: string, extra: Partial<LookedUpListing> = {}): LookedUpListing => ({ formatted_address, listing_price: 425_000, distance_miles: 0.4, square_footage: 1950, bedrooms: 3, bathrooms: 2, listed_date: "2026-12-17", correlation: 0.97, ...extra });
const suggest = (over: Partial<Parameters<typeof suggestComparables>[0]> = {}) => suggestComparables({ valuation: { property, comparables: [] }, marketRecords: records(), lookedUp: [], lookupSource: "RentCast listings", today: TODAY, ...over });

test("sales match by area, date, size and rooms, the closest first, each with its reasons and what is missing", () => {
  const { sales, noSales } = suggest();
  expect(noSales).toBeNull();
  expect(sales.map(({ home }) => [home.address, home.price])).toEqual([["9 Twice Street", 430_000], ["1 Near St", 410_000], ["3 Bare St", 399_000], ["2 Older St", 405_000]]);
  expect(sales[1]).toMatchObject({ why: "In 78704, sold 52 days ago, 2% larger, same bedrooms (3), same bathrooms (2)", missing: [], home: { kind: "sold", soldOn: "2026-11-05", source: "Test MLS", bedrooms: 3 } });
  expect(sales[2]).toMatchObject({ why: "In 78704, sold 83 days ago, 1% smaller", missing: ["bedrooms", "bathrooms"], home: { bedrooms: null } });
});

test("a looked-up listing is offered as a home for sale, never as a sale, and not twice", () => {
  const { listings } = suggest({ lookedUp: [listing("30 For Sale Rd, Austin, TX 78704"), listing("1 Near St, Austin, TX 78704"), listing("31 Huge Rd, Austin, TX 78704", { square_footage: 4000 }), listing("32 No Price Rd, Austin, TX 78704", { listing_price: null })] });
  expect(listings).toHaveLength(1);
  expect(listings[0]).toMatchObject({ home: { kind: "asking", soldOn: null, source: "RentCast listings" }, why: "0.4 mi away, 3% larger, same bedrooms (3), same bathrooms (2), listed 10 days ago" });
});

test("no match says why, and nothing is offered", () => {
  const texts = [
    suggest({ marketRecords: [] }),
    suggest({ valuation: { property: { ...property, locality: "" }, comparables: [] } }),
    suggest({ valuation: { property: { ...property, locality: "Dallas, TX 75201" }, comparables: [] } }),
    suggest({ valuation: { property: { ...property, sqft: 900 }, comparables: [] } }),
    suggest({ valuation: { property, comparables: withComparables([], suggest().sales.map(({ home, key }) => ({ ...home, id: key }))) } }),
  ].map(({ sales, noSales }) => [sales.length, noSales]);
  expect(texts).toEqual([
    [0, "There are no imported sales to look through yet."],
    [0, "The property has no city or ZIP code yet. Add it in the first step to find sales near it."],
    [0, "None of your 10 sales on record is in Dallas, TX 75201."],
    [0, "Your records have 6 sales in 78704 from the last 12 months. None is close enough in size and rooms."],
    [0, "Every sale that matches is in this valuation already."],
  ]);
});

test("a town without its ZIP code says what to add, and sales outside the time limit are counted, not offered", () => {
  const at = (locality: string, marketRecords = records()) => suggest({ valuation: { property: { ...property, locality }, comparables: [] }, marketRecords });
  expect(at("Austin, TX").noSales).toBe("Your 10 sales on record are filed by ZIP code, and the property has only a town. Add its ZIP code after the state in the first step.");
  const byTown = records().map((record) => ({ ...record, area: "Austin" }));
  expect(at("78704", byTown).noSales).toBe("Your 10 sales on record are filed by town, and the property has only a ZIP code. Add its city and state in the first step.");
  const few = suggest({ marketRecords: records().filter(({ address }) => ["1 Near St", "6 Long Ago St"].includes(address)) });
  expect(few.sales.map(({ home }) => home.address)).toEqual(["1 Near St"]);
  expect(few.olderSales).toBe("Your records also have a similar home nearby that sold more than 12 months ago, on Nov 5, 2025. It is not suggested. You can still add one by hand.");
  expect(suggest().olderSales).toBeNull();
});

test("a home for sale in the records is offered with its day and never as a sale, and a missing sale date puts a sale further down", () => {
  const forSale = (address: string, importedOn: string): MarketRecord => ({ ...records()[0], id: address, address, kind: "asking", soldOn: null, price: 425_000, sqft: 1950, importedOn, propertyType: "Condo" });
  const found = suggest({ valuation: { property: { ...property, propertyType: "Condo" }, comparables: [] }, marketRecords: [...records(), forSale("40 Now St", "2026-12-20"), forSale("41 Gone St", "2026-10-01")] });
  expect(found.sales.some(({ home }) => home.kind !== "sold" || home.address === "40 Now St")).toBe(false);
  expect(found.forSale.map(({ home, why }) => [home.address, home.kind, home.soldOn, home.source, why])).toEqual([
    ["40 Now St", "asking", null, "Test MLS, as of Dec 20, 2026", expect.stringMatching(/for sale as of Dec 20, 2026.*same property type \(condo\)$/)],
  ]);
  expect(found.forSaleNote).toContain("1 similar home was for sale in a file from more than 30 days ago.");

  const [near] = suggest().sales.map(({ home }) => home);
  const undated = { ...near, address: "Undated", soldOn: null };
  expect(closestFirst([undated, near], property, TODAY).map(({ address }) => address)).toEqual([near.address, "Undated"]);
  expect(comparisonText(undated, property, TODAY)).toBe("Same size, same bedrooms (3), same bathrooms (2). Not compared: sale date.");
});

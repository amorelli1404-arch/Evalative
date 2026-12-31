/**
 * lib/marketIntelligence.test.ts
 *
 * The market around the agency's work: what a file adds to its homes, what
 * each map layer holds, and the opportunities that come from it.
 */

import { expect, test } from "vitest";
import { agencyOpportunities, withDecisions, type OpportunityInput } from "./agencyOpportunities";
import { EMPTY_CLIENT, type Client } from "./clients";
import { readTable } from "./csvImport";
import { EMPTY_LISTING, NO_PRICES, type Listing } from "./listings";
import { checkMarketRows, guessMarketMapping } from "./marketImport";
import { homesIn, mapAreas, mapHomes, type HomeLayer, type MapFilters } from "./marketMap";
import { areaOffices, ownershipOf } from "./marketOffices";
import { addMarketRecords, parseMarketRecords, type MarketRecord } from "./marketRecords";
import { EMPTY_COSTS } from "./netSheet";
import { decide, parseDecisions } from "./opportunityDecisions";
import { DEFAULT_SETTINGS } from "./opportunitySettings";
import type { PropertyRecord } from "./propertyRecords";

const TODAY = "2026-12-27";
const at = (day: string): string => `${day}T12:00:00.000Z`;
const record = (change: Partial<MarketRecord>): MarketRecord => ({ id: change.address ?? "r", importId: "two", importedOn: "2026-12-26", address: "9 Pine St", area: "02139", kind: "asking", price: 400_000, soldOn: null, sqft: 1500, daysOnMarket: 60, source: "Test MLS", office: "Rival Homes", ...change });
const listing = (change: Partial<Listing>): Listing => ({ ...EMPTY_LISTING, id: "l1", propertyId: "p1", stage: "active", listPrice: 410_000, listedOn: "2026-12-20", prices: NO_PRICES, costs: EMPTY_COSTS, comparables: [], typicalDaysEntered: null, presentation: "none", presentationOn: null, addedAt: at("2026-12-01"), updatedAt: at("2026-12-01"), ...change });
const HOME = { id: "p1", title: "1 Oak St", locality: "Testville, MA 02139", livingAreaSqft: 1500, bedrooms: 3, bathrooms: 2 } as PropertyRecord;
const recordOf = (id: string | null) => (id === HOME.id ? HOME : null);
const buyer: Client = { ...EMPTY_CLIENT, id: "c1", name: "Pat Example", goal: "buy", propertyIds: [], addedAt: at("2026-01-01"), buying: { areas: ["02139", "Otherville"], minPrice: null, maxPrice: 450_000, minBedrooms: 3, minBathrooms: null, minSqft: null, propertyTypes: [], notedOn: "2026-01-01" } };
const ours = { ownOffices: ["Test Street Realty, LLC"], listings: [], recordOf };
const FILTERS: MapFilters = { area: null, type: null, months: 6, minPrice: null, maxPrice: null };

test("a file brings office, type and place; what it cannot tell stays empty, and a later file without the columns keeps the place", () => {
  const read = (lines: string[], existing: MarketRecord[] = []) => {
    const table = readTable(lines.join("\n"));
    if ("error" in table) throw new Error(table.error);
    return checkMarketRows(table, { mapping: guessMarketMapping(table.headers), defaultKind: null, defaultArea: "", source: "Test MLS", existing, today: TODAY });
  };
  const rows = read(["Address,Zip,Status,List Price,ListOfficeName,Property Type,PropertySubType,Latitude,Longitude", "1 Elm St,02139,Active,400000,\"Rival Homes, Inc.\",Residential,Townhouse,42.37,-71.1", "2 Elm St,02139,Active,500000,,Residential,Castle,0,0"]);
  expect(rows[0].comparable).toMatchObject({ office: "Rival Homes, Inc.", propertyType: "Townhouse", latitude: 42.37, longitude: -71.1 });
  expect(rows[1].comparable).not.toHaveProperty("latitude");
  expect(rows[1].comparable).not.toHaveProperty("propertyType");
  const kept = addMarketRecords([], rows.flatMap(({ comparable }) => comparable ?? []), "one", "2026-12-20");
  const later = addMarketRecords(kept, read(["Address,Zip,Status,List Price", "1 Elm St,02139,Active,390000"], kept).flatMap(({ comparable }) => comparable ?? []), "two", TODAY);
  expect(parseMarketRecords(JSON.stringify(later)).find(({ address }) => address === "1 Elm St")).toMatchObject({ price: 390_000, previousPrice: 400_000, latitude: 42.37, propertyType: "Townhouse" });
});

test("the map's layers hold what they say, a share counts only homes with an office, and buyers are counted without a name", () => {
  const sold = (n: number, office: string | undefined) => record({ address: `${n} Sold St`, kind: "sold", soldOn: "2026-11-01", daysOnMarket: 20, office });
  const records = [
    record({ address: "2 Elm St", daysOnMarket: 5, bedrooms: 3 }), record({ address: "3 Elm St", previousPrice: 430_000 }), record({ address: "4 Elm St", office: "TEST STREET REALTY", daysOnMarket: 4 }),
    record({ address: "5 Elm St", office: undefined }), record({ address: "6 Elm St", importedOn: "2026-06-01" }),
    sold(1, "Test Street Realty"), sold(2, "Test Street Realty"), sold(3, "Rival Homes"), sold(4, "Rival Homes"), sold(5, "Rival Homes"), sold(6, undefined),
  ];
  const ownership = ownershipOf(ours);
  const homes = mapHomes({ records, filters: FILTERS, ownership, comparables: null, lookedUp: null, today: TODAY });
  const inLayer = (layer: HomeLayer) => homesIn(homes, [layer]).map(({ address }) => address);
  expect([inLayer("competitors"), inLayer("reduced"), inLayer("fresh"), inLayer("sold").length]).toEqual([["2 Elm St", "3 Elm St"], ["3 Elm St"], ["2 Elm St", "4 Elm St"], 6]);
  const centers = new Map([["02139", [42.36, -71.1] as const]]);
  const area = (layer: Parameters<typeof mapAreas>[0], who = ownership) => mapAreas(layer, { records, filters: FILTERS, ownership: who, clients: [buyer], centers, today: TODAY });
  expect(area("share")[0]).toMatchObject({ value: 40, place: [42.36, -71.1] });
  expect(area("share", ownershipOf({ ...ours, ownOffices: [] }))[0].value).toBeNull();
  expect(area("demand").map(({ area: name, value, place }) => [name, value, place === null])).toEqual([["02139", 1, false], ["Otherville", 1, true]]);
  expect(JSON.stringify(area("demand"))).not.toContain(buyer.name);
  expect(areaOffices(records, "02139", 6, TODAY, ["Test Street Realty"]).rows.map(({ office, forSale, reduced, sales }) => [office, forSale, reduced, sales])).toEqual([["Rival Homes", 2, 1, 3], ["TEST STREET REALTY", 1, 0, 2]]);
});

test("a new listing is an opportunity for a buyer and a rival of the agency's own; done holds until another one comes", () => {
  const input = (change: Partial<OpportunityInput>): OpportunityInput => ({ listings: [listing({})], clients: [buyer], valuations: [], marketRecords: [], today: TODAY, settings: DEFAULT_SETTINGS, recordOf, typicalOf: () => null, ownOffices: ours.ownOffices, ...change });
  const fresh = record({ address: "2 Elm St", daysOnMarket: 5, bedrooms: 3, bathrooms: 2 });
  const itemsOf = (marketRecords: MarketRecord[], change: Partial<OpportunityInput> = {}) => agencyOpportunities(input({ marketRecords, ...change })).items;
  const items = itemsOf([fresh, record({ address: "3 Elm St" }), record({ address: "1 Oak St", office: "Test Street Realty", daysOnMarket: 7 })]);
  expect(items.filter(({ kind }) => kind === "near" || kind === "match").map(({ id, source, asOf }) => [id, source, asOf])).toEqual([["near:l1", "Test MLS", "2026-12-26"], ["match:c1", "Test MLS", "2026-12-26"]]);
  expect(items.every(({ evidence, nextStep }) => evidence !== "" && nextStep !== "")).toBe(true);
  expect(itemsOf([fresh], { clients: [{ ...buyer, doNotContact: true }] }).map(({ kind }) => kind)).not.toContain("match");
  // The home the buyer is selling through the agency is no match for them.
  const theirs = record({ address: "1 Oak St", daysOnMarket: 5, bedrooms: 3 });
  expect(itemsOf([theirs]).map(({ kind }) => kind)).toContain("match");
  expect(itemsOf([theirs], { listings: [listing({ clientId: "c1" })] }).map(({ kind }) => kind)).not.toContain("match");

  const near = items.find(({ kind }) => kind === "near");
  if (near === undefined) throw new Error("no competing listing");
  const done = parseDecisions(JSON.stringify(decide([], { id: near.id, title: "" }, { doneKey: near.evidenceKey }, TODAY)));
  const stateOf = (records: MarketRecord[], today = TODAY) => withDecisions(itemsOf(records, { today }), done).find(({ id }) => id === near.id);
  expect(stateOf([fresh], "2026-12-29")).toMatchObject({ isDone: true, doneOn: TODAY, isDismissed: false });
  expect(stateOf([fresh, record({ address: "8 Elm St", daysOnMarket: 1 })])).toMatchObject({ isDone: false });
});

test("a sale that comes in after a valuation, an unanswered lead and a share that moved are each named with their figures", () => {
  const sold = (n: number, soldOn: string, office: string) => record({ address: `${n} Sold St`, kind: "sold", soldOn, office, importedOn: "2026-12-26", daysOnMarket: 20 });
  const now = Array.from({ length: 10 }, (_, n) => sold(n + 1, "2026-10-01", n < 6 ? "Test Street Realty" : "Rival Homes"));
  const before = Array.from({ length: 10 }, (_, n) => sold(n + 21, "2026-04-01", n < 2 ? "Test Street Realty" : "Rival Homes"));
  const lead = { id: "w1", name: "Sam Example", property_address: null, source: "form", status: "waiting", created_at: at(TODAY), due_at: null, holder: null, messages: [] };
  const comparables = [1, 2, 3].map((n) => ({ id: `k${n}`, address: `${n} Fir St`, kind: "sold", price: 500_000 + n, soldOn: "2026-06-01", sqft: 1500, bedrooms: null, bathrooms: null, distanceMiles: null, source: "Test", isIncluded: true, leftOutReason: "", adjustments: [] }));
  const valuation = { id: "v1", propertyId: "p1", clientId: null, property: { address: "1 Oak St", locality: "Testville, MA 02139", sqft: 1500, bedrooms: null, bathrooms: null, yearBuilt: null }, comparables, approval: null, approvedOn: null, addedAt: at("2026-12-10"), updatedAt: at("2026-12-10") };
  const { items } = agencyOpportunities({
    listings: [listing({})], clients: [], valuations: [valuation as unknown as OpportunityInput["valuations"][number]], marketRecords: [...now, ...before], today: TODAY, settings: DEFAULT_SETTINGS, recordOf, typicalOf: () => null,
    ownOffices: ours.ownOffices, leads: [lead as unknown as NonNullable<OpportunityInput["leads"]>[number]],
  });
  expect(items.map(({ id }) => id)).toEqual(["lead:w1", "sales:l1", "share:02139"]);
  expect(items[1].evidence).toContain("outside it");
  expect(items[2].evidence).toContain("6 of 10 sales");
  expect(items[2].evidence).toContain("2 of 10");
});

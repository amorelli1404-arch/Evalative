/**
 * lib/pastClients.test.ts
 *
 * Who gets a reminder and why, how often, and past deals read from a file.
 */

import { expect, test } from "vitest";
import { mergeRecords } from "./agency/merge";
import { agencyOpportunities, withDecisions, type Opportunity, type OpportunityInput } from "./agencyOpportunities";
import { EMPTY_CLIENT, markContacted, parseClients, type Client } from "./clients";
import { readTable } from "./csvImport";
import { EMPTY_LISTING, NO_PRICES, addListing, parseListings, updateListing, type Listing } from "./listings";
import type { MarketRecord } from "./marketRecords";
import { EMPTY_COSTS } from "./netSheet";
import { decide } from "./opportunityDecisions";
import { DEFAULT_SETTINGS } from "./opportunitySettings";
import { draftMessage } from "./pastClientMessage";
import { addDeals, checkDealRows, guessDealMapping } from "./pastDealImport";
import type { PropertyRecord } from "./propertyRecords";

const TODAY = "2026-12-28";
const DEAL = { id: "d1", address: "1 Oak St", locality: "Testville, MA 02139", closedOn: "2024-12-30", agent: "Ann Agent" };
const PAST: Client = { ...EMPTY_CLIENT, id: "c1", name: "Pat Example", email: "pat@example.com", stage: "closed", propertyIds: [], addedAt: "2025-01-01T12:00:00.000Z", pastDeals: [DEAL] };
const SALE: MarketRecord = { id: "r1", importId: "one", importedOn: "2026-12-20", address: "9 Pine St", area: "02139", kind: "sold", price: 400_000, soldOn: "2026-12-10", sqft: 1500, daysOnMarket: 20, source: "Test MLS" };
const HOME = { id: "p1", title: "1 Oak Street", locality: "Testville, MA 02139", value: 510_000, movement: { changePercent: 2, since: "2026-10-01T12:00:00.000Z", changedAt: "2026-12-15T12:00:00.000Z" } } as unknown as PropertyRecord;

const input = (change: Partial<OpportunityInput>): OpportunityInput => ({
  listings: [], clients: [PAST], valuations: [], marketRecords: [], today: TODAY, settings: DEFAULT_SETTINGS, typicalOf: () => null,
  recordOf: (id) => (id === "p1" ? HOME : null), ...change,
});
const itemsOf = (change: Partial<OpportunityInput>): Opportunity[] => agencyOpportunities(input(change)).items;
const kindsOf = (change: Partial<OpportunityInput>) => itemsOf(change).map(({ reminder }) => reminder?.reasons.map(({ kind }) => kind));

test("each reason with and without a match, and all of them in one reminder", () => {
  expect(kindsOf({})).toEqual([["anniversary"]]);
  expect(kindsOf({ today: "2026-12-22" })).toEqual([]);
  expect(kindsOf({ today: "2027-01-29" })).toEqual([["anniversary"]]);
  expect(kindsOf({ today: "2027-01-30" })).toEqual([]);
  const summer = { ...PAST, pastDeals: [{ ...DEAL, closedOn: "2022-06-01" }] };
  expect(kindsOf({ clients: [summer], marketRecords: [SALE] })).toEqual([["nearby"]]);
  expect(kindsOf({ clients: [summer], marketRecords: [{ ...SALE, area: "90210" }] })).toEqual([]);
  expect(kindsOf({ clients: [{ ...summer, propertyIds: ["p1"] }] })).toEqual([["value"]]);
  const [all, ...others] = itemsOf({ clients: [{ ...PAST, propertyIds: ["p1"] }], marketRecords: [SALE] });
  expect(others).toEqual([]);
  // Sales from before the purchase, or from more than a year ago, are no news.
  const recent = { ...PAST, pastDeals: [{ ...DEAL, closedOn: "2025-10-20" }] };
  expect(kindsOf({ clients: [recent], marketRecords: [{ ...SALE, importedOn: "2026-01-05", soldOn: "2025-01-10" }] })).toEqual([]);
  expect(all).toMatchObject({ id: "past:c1", property: "1 Oak Street", reason: "Purchase anniversary, sales nearby and updated value.", target: { kind: "newValuation", propertyId: "p1" } });
  const { body } = draftMessage(all.reminder!, "Ann Agent");
  expect(body).toMatch(/^Hi Pat,/);
  expect(body).not.toMatch(/\$|sell|apprais/i);
});

test("homes that were sold since or are with a broker, and clients who do not want to be contacted", () => {
  expect(itemsOf({ clients: [{ ...PAST, doNotContact: true }] })).toEqual([]);
  expect(itemsOf({ clients: [{ ...PAST, stage: "working" }] })).toEqual([]);
  expect(itemsOf({ marketRecords: [{ ...SALE, address: "1 Oak St", soldOn: "2026-03-01" }] })).toEqual([]);
  // The seller's listing of the same sale, closed a day later in the books.
  const sellers = { ...EMPTY_LISTING, id: "l9", propertyId: "p1", clientId: "other", stage: "closed", closesOn: "2024-12-31", prices: NO_PRICES, costs: EMPTY_COSTS, comparables: [] } as unknown as Listing;
  expect(itemsOf({ listings: [sellers] })).toHaveLength(1);
  expect(itemsOf({ listings: [{ ...sellers, closesOn: "2026-02-01" }] })).toEqual([]);
  // Another client has it now: saved in their name, though nothing says when they got it.
  const owner: Client = { ...PAST, id: "c3", name: "Bo", stage: "working", propertyIds: ["p1"], pastDeals: undefined };
  expect(itemsOf({ clients: [PAST, owner] })).toEqual([]);
  const listed = agencyOpportunities(input({ marketRecords: [{ ...SALE, address: "1 Oak St", kind: "asking", soldOn: null }] }));
  expect(listed).toMatchObject({ items: [], forSaleElsewhere: ["1 Oak St"] });
});

test("one reminder in 90 days after a contact or a dismissal, or in the number of days that was set", () => {
  const contacted = (day: string) => markContacted([PAST], "c1", day);
  const nearby = { ...SALE, importedOn: "2026-12-27" };
  expect(agencyOpportunities(input({ clients: contacted("2026-11-01"), marketRecords: [nearby] }))).toMatchObject({ items: [], restingCount: 1 });
  expect(itemsOf({ clients: contacted("2026-09-29"), marketRecords: [nearby] })).toHaveLength(1);
  expect(itemsOf({ clients: contacted("2026-11-01"), settings: { ...DEFAULT_SETTINGS, contactEveryDays: 30 } })).toHaveLength(1);
  const [item] = itemsOf({});
  const dismissedOn = (day: string) => decide([], { id: item.id, title: "Pat" }, { dismissedKey: item.evidenceKey }, day);
  const withSale = itemsOf({ marketRecords: [nearby] });
  expect(withDecisions(withSale, dismissedOn("2026-12-01"))[0].isDismissed).toBe(true);
  expect(withDecisions(withSale, dismissedOn("2026-08-01"))[0].isDismissed).toBe(false);
  expect(withDecisions(itemsOf({}), dismissedOn("2026-08-01"))[0].isDismissed).toBe(true);
  // Decisions from when each home had its own: they count together, and one home's dismissal is not another's.
  const ben = { id: null, name: "Ben" };
  const older = decide(decide([], { id: "past:c1:p1", title: "" }, { assignee: ben, isSaved: true }, "2026-12-01"), { id: "past:c1:p2", title: "" }, { dismissedKey: "02139|gone" }, "2026-12-20");
  expect(withDecisions(withSale, older)[0]).toMatchObject({ assignee: ben, isSaved: true, isDismissed: false });
  // A home another client bought is not the former owner's any more.
  const former = { ...PAST, propertyIds: ["p1"], pastDeals: undefined };
  expect(itemsOf({ clients: [former], marketRecords: [nearby] })).toHaveLength(1);
  const buyer = { ...PAST, id: "c2", name: "Buyer", propertyIds: [], doNotContact: true as const, pastDeals: [{ ...DEAL, id: "d7" }] };
  expect(itemsOf({ clients: [former, buyer], marketRecords: [nearby] })).toEqual([]);
});

test("day 21, the local median, both as one alert, and the prices a listing had", () => {
  const active: Listing = { ...EMPTY_LISTING, id: "l1", propertyId: "p1", stage: "active", listedOn: "2026-12-07", listPrice: 500_000, prices: NO_PRICES, costs: EMPTY_COSTS, comparables: [], typicalDaysEntered: null, presentation: "none", presentationOn: null, addedAt: "2026-12-07T12:00:00.000Z", updatedAt: "2026-12-07T12:00:00.000Z" };
  const typical = (days: number) => () => ({ days, basis: "median of 6 sales", kind: "records" as const });
  const alerts = (change: Partial<OpportunityInput>) => itemsOf({ clients: [], listings: [active], ...change }).filter(({ kind }) => kind === "price");
  expect(alerts({})).toMatchObject([{ since: "2026-12-28", reason: "Your listing has been on the market for 21 days or more." }]);
  expect(alerts({ today: "2026-12-27" })).toEqual([]);
  expect(alerts({ typicalOf: typical(10) })).toHaveLength(1);
  expect(alerts({ today: "2026-12-20", typicalOf: typical(10) })).toHaveLength(1);
  expect(alerts({ settings: { ...DEFAULT_SETTINGS, staleAfterDays: 30 } })).toEqual([]);

  // Dismissed as past the median, and the median is gone the day after.
  const [past] = alerts({ typicalOf: typical(10) });
  const dismissed = decide([], { id: past.id, title: "" }, { dismissedKey: past.evidenceKey }, TODAY);
  expect(withDecisions(alerts({}), dismissed)[0].isDismissed).toBe(true);

  const added = addListing([], { ...EMPTY_LISTING, propertyId: "p1", listPrice: 500_000 }, "l2", new Date("2026-12-01T12:00:00"));
  const cut = updateListing(added, "l2", { listPrice: 480_000 }, new Date("2026-12-15T12:00:00"));
  const prices = parseListings(JSON.stringify(cut))[0].priceHistory;
  expect(prices?.map(({ on, price }) => [on, price])).toEqual([["2026-12-01", 500_000], ["2026-12-15", 480_000]]);
});

test("past deals from a file: added once, matched to the client, and refused where unclear", () => {
  const rowsOf = (lines: string[], clients: readonly Client[]) => {
    const table = readTable(["Client,Address,Closing Date,Agent,Email,Side", ...lines].join("\r\n"));
    if ("error" in table) throw new Error(table.error);
    return checkDealRows(table, { mapping: guessDealMapping(table), clients, today: TODAY });
  };
  const FILE = ['Pat Example,"1 Oak Street, Testville, MA 02139",12/30/2024,Ann,,Buyer', 'New Person,"5 Elm St, Testville, MA 02139",6/1/2022,Ann,new@example.com,', "Sold Person,7 Elm St,6/1/2022,,,Seller", "No Date,8 Elm St,,,,", "Later,9 Elm St,1/1/2030,,,"];
  const checked = rowsOf(FILE, [PAST]);
  expect(checked.map(({ status }) => status)).toEqual(["duplicate", "ready", "error", "error", "error"]);
  let next = 0;
  const added = addDeals([PAST], checked.flatMap(({ status, comparable }) => (status === "ready" && comparable ? [comparable] : [])), new Date("2026-12-28T12:00:00"), () => `new-${(next += 1)}`);
  if ("error" in added) throw new Error(added.error);
  expect(parseClients(JSON.stringify(added.clients)).find(({ name }) => name === "New Person")).toMatchObject({ stage: "closed", email: "new@example.com", pastDeals: [{ address: "5 Elm St", closedOn: "2022-06-01", agent: "Ann" }] });
  const [mine, theirs] = [{ name: "Pat" }, { name: "Pat", pastDeals: [DEAL, { ...DEAL, id: "d2", address: "5 Elm St" }] }];
  expect(mergeRecords({ name: "Pat", pastDeals: [DEAL] }, mine, theirs).data).toEqual({ name: "Pat", pastDeals: [theirs.pastDeals![1]] });
  const mls = guessDealMapping({ headers: ["Address", "City", "Zip Code", "CloseDate", "BuyerAgentFullName", "BuyerAgentEmail", "ListAgentFullName", "Buyer First Name", "Buyer Last Name"], rows: [] });
  expect(mls).toMatchObject({ client: 7, lastName: 8, email: null, agent: 4, address: 0, city: 1, zip: 2, closedOn: 3 });
  expect(guessDealMapping({ headers: ["Address", "Close Date", "Buyer Agent"], rows: [] })).toMatchObject({ client: null, agent: 2 });
  const split = readTable(["Address,City,Zip,Close Date,First Name,Last Name,Email", "7 Fir St,Testville,2139,3-Jun-98,Maria , Lopez,m@example.com", "8 Fir St,Testville,02139,6/4/99,Bob,Lee,m@example.com"].join("\n"));
  if ("error" in split) throw new Error(split.error);
  const [first, sharing] = checkDealRows(split, { mapping: guessDealMapping(split), clients: [], today: TODAY });
  expect(first).toMatchObject({ status: "ready", comparable: { clientName: "Maria Lopez", deal: { address: "7 Fir St", locality: "Testville, 02139", closedOn: "1998-06-03" } } });
  expect(sharing.status).toBe("error");
  // MLS columns that name nobody, and places as spreadsheets leave them.
  expect(guessDealMapping({ headers: ["UnparsedAddress", "CloseDate", "BuyerFinancing", "Buyer Brokerage", "Brokerage Phone"], rows: [] })).toMatchObject({ client: null, phone: null });
  const places = readTable(["Client,Address,City,State,Zip,Close Date,Side", "A One,1 Fir St,Hoboken,N.J.,7030.0,6/1/2020,Buy Side", "B Two,2 Fir St,New York,,100011234,6/1/2020,Buyer\u2019s side", "C Three,3 Fir St,Washington,DC,20001,6/1/2020,Seller Side"].join("\n"));
  if ("error" in places) throw new Error(places.error);
  const placed = checkDealRows(places, { mapping: guessDealMapping(places), clients: [], today: TODAY });
  expect(placed.map(({ comparable }) => comparable?.deal.locality)).toEqual(["Hoboken, NJ 07030", "New York, 10001", undefined]);
  // The town's own column wins over the end of the street line, and what is in a column tells who sold.
  const flats = readTable(["Client,Home Address,Property Address,City,State,Closing Date,Type", "Ann A,5 Old Rd,123 Main St Apt A,Princeton,NJ,12/20/2020,Buyer", "Bob B,5 Old Rd,45 Park Avenue South,Princeton,NJ,12/20/2020,Seller"].join("\n"));
  if ("error" in flats) throw new Error(flats.error);
  expect(guessDealMapping(flats)).toMatchObject({ address: 2, side: 6 });
  const [flat, sold] = checkDealRows(flats, { mapping: guessDealMapping(flats), clients: [], today: TODAY });
  expect(flat).toMatchObject({ status: "ready", comparable: { deal: { address: "123 Main St Apt A", locality: "Princeton, NJ" } } });
  expect(sold).toMatchObject({ status: "error", address: "45 Park Avenue South" });
  // Each row goes to the client it was shown with, or is refused.
  const couple = { ...PAST, id: "c8", name: "Jane and Tom Doe", email: "jane@x.com", pastDeals: undefined };
  const janes = readTable(["Client,Address,Close Date,Email", "Jane Doe,1 Fir St,5/1/2020,", "Jane Doe,2 Fir St,6/1/2023,jane@x.com"].join("\n"));
  if ("error" in janes) throw new Error(janes.error);
  const shown = checkDealRows(janes, { mapping: guessDealMapping(janes), clients: [couple], today: TODAY });
  expect(shown.map(({ status }) => status)).toEqual(["ready", "error"]);
  expect(rowsOf(FILE, added.clients).map(({ status }) => status)).toEqual(["duplicate", "duplicate", "error", "error", "error"]);
});

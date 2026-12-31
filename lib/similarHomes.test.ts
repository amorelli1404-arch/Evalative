import { expect, test } from "vitest";
import { addListing, parseListings, updateListing, type Listing } from "./listings";
import { addMarketRecords, confirmListed, homeKey, type MarketRecord, type NewMarketRecord } from "./marketRecords";
import { competingHomes, similarDays, type HomeSubject } from "./similarHomes";

const TODAY = "2026-12-30";
const subject: HomeSubject = { title: "10 Oak St", locality: "Austin, TX 78704", sqft: 1800, bedrooms: 3, bathrooms: 2, propertyType: "Single Family" };
const home = (address: string, rest: Partial<NewMarketRecord> = {}): NewMarketRecord =>
  ({ address, area: "78704", kind: "asking", price: 500_000, soldOn: null, sqft: 1800, daysOnMarket: 10, source: "MLS export", bedrooms: 3, bathrooms: 2, ...rest });
const file = (list: readonly MarketRecord[], homes: readonly NewMarketRecord[], id: string, day: string): MarketRecord[] =>
  addMarketRecords(list, homes.map((one, index) => ({ ...one, id: `${id}-${index}` })), id, day);

test("only homes a recent file has for sale compete, and one that sold, is another type or is the home itself does not", () => {
  const older = file([], [home("1 Elm St"), home("2 Elm St")], "a", "2026-10-01");
  const records = file(older, [home("3 Elm St", { price: 480_000 }), home("4 Elm St", { propertyType: "Condo" }), home("10 Oak Street"), home("5 Elm St", { sqft: 3_000 }), home("1 Elm St", { kind: "sold", soldOn: "2026-12-01" })], "b", "2026-12-20");
  const found = competingHomes(records, subject, TODAY);
  expect(found?.current.map(({ record }) => record.address)).toEqual(["3 Elm St"]);
  expect(found?.unconfirmed.map(({ record }) => record.address)).toEqual(["2 Elm St"]);
  // A newer file that still has it says so without changing anything else.
  const confirmed = confirmListed(records, new Set([homeKey({ address: "2 Elm St", area: "78704" })]), "2026-12-28", "kfile");
  expect(competingHomes(confirmed, subject, TODAY)?.current).toHaveLength(2);
  expect(competingHomes(records, { ...subject, sqft: null }, TODAY)).toBeNull();
});

test("a town in other capitals is the same town, and a sale of the same street address elsewhere ends no listing", () => {
  const town: HomeSubject = { ...subject, locality: "Austin, TX" };
  const listed = file([], [home("1 Elm St", { area: "Austin" }), home("2 Elm St", { area: "AUSTIN" })], "a", "2026-12-20");
  const sold = (area: string): MarketRecord[] => file(listed, [home("1 Elm St", { area, kind: "sold", soldOn: "2026-12-22" })], "b", "2026-12-28");
  const found = (records: readonly MarketRecord[]) => competingHomes(records, town, TODAY)?.current.map(({ record }) => record.address);
  expect(found(listed)).toEqual(["1 Elm St", "2 Elm St"]);
  expect(found(sold("Dallas"))).toEqual(["1 Elm St", "2 Elm St"]);
  // Under its ZIP code it can be the same home.
  expect(found(sold("78704"))).toEqual(["2 Elm St"]);
});

test("a price cut is still known after a file that does not change the price again, and gone once the price is back", () => {
  const first = file([], [home("1 Elm St", { price: 520_000 })], "a", "2026-11-01");
  const cut = file(first, [home("1 Elm St", { price: 499_000 })], "b", "2026-12-01");
  const same = file(cut, [home("1 Elm St", { price: 499_000, daysOnMarket: 40 })], "c", "2026-12-20");
  expect(competingHomes(same, subject, TODAY)?.current[0].cut).toEqual({ from: 520_000, seenOn: "2026-12-01" });
  expect(competingHomes(file(same, [home("1 Elm St", { price: 520_000 })], "d", "2026-12-28"), subject, TODAY)?.current[0].cut).toBeNull();
});

test("typical days come from five similar sales with a known size, never from fewer", () => {
  const sales = [20, 30, 40, 50].map((daysOnMarket, index) => home(`${index + 1} Elm St`, { kind: "sold", soldOn: "2026-11-10", daysOnMarket }));
  const four = file([], [...sales, home("9 Elm St", { kind: "sold", soldOn: "2026-11-10", sqft: null })], "a", "2026-12-01");
  expect(similarDays(four, subject, TODAY)).toMatchObject({ figure: { value: null, count: 4 }, leftOut: 1 });
  const five = file(four, [home("8 Elm St", { kind: "sold", soldOn: "2026-12-05", daysOnMarket: 60 })], "b", "2026-12-20");
  expect(similarDays(five, subject, TODAY)?.figure).toMatchObject({ value: 40, count: 5 });
});

test("a listing that ended unsold keeps no closing or sold price, and a contract that fell through leaves its day behind", () => {
  const now = new Date("2026-12-30T12:00:00Z");
  const list = addListing([], { propertyId: "p", clientId: null, agent: "", stage: "under_contract", listPrice: 500_000, nextTask: "", nextTaskOn: null, notes: "", appointmentOn: null, signedOn: null, listedOn: "2026-11-01", contractOn: "2026-12-10", closesOn: null }, "l", now);
  const back = updateListing(list, "l", { stage: "active" }, now);
  expect(back[0].contractOn).toBeNull();
  const ended = updateListing(back, "l", { stage: "closed", endedAs: "withdrawn", endedOn: "2026-12-29", soldPrice: 490_000 }, now);
  expect(ended[0]).toMatchObject({ endedAs: "withdrawn", endedOn: "2026-12-29" });
  expect(ended[0].soldPrice).toBeUndefined();
  // A listing saved before any of this reads as it did.
  const { contractOn: _new, ...before } = list[0];
  expect(parseListings(JSON.stringify([before]))[0]).toEqual<Listing>({ ...list[0], contractOn: null });
});

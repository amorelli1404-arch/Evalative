import { expect, test } from "vitest";
import { buyersFor, checkWishes, listingsFor, type ListedHome } from "./buyerMatch";
import { EMPTY_WISHES, type BuyerWishes } from "./buyerWishes";
import { EMPTY_CLIENT, type Client } from "./clients";
import { EMPTY_LISTING, addListing, type Listing } from "./listings";

const HOME: ListedHome = { title: "18 Test Lane", locality: "Austin, TX 78704", sqft: 1_900, bedrooms: 3, bathrooms: null, propertyType: "Single Family", listPrice: 450_000 };
const wish = (over: Partial<BuyerWishes>): BuyerWishes => ({ ...EMPTY_WISHES, notedOn: "2026-12-20", ...over });
const client = (id: string, over: Partial<Client> = {}): Client => ({ ...EMPTY_CLIENT, name: id, id, propertyIds: [], addedAt: "2026-12-01T10:00:00.000Z", buying: wish({ maxPrice: 500_000 }), ...over });
const listing = (over: Partial<Listing> = {}): Listing => ({ ...addListing([], { ...EMPTY_LISTING, propertyId: "home-1", clientId: "seller" }, "a", new Date("2026-12-01T10:00:00Z"))[0], stage: "active", listPrice: 450_000, ...over });

test("a wish is met, not met or not known, and what is missing is never counted as met", () => {
  const states = (wishes: Partial<BuyerWishes>, home: Partial<ListedHome> = {}) => checkWishes(wish(wishes), { ...HOME, ...home }).map(({ state }) => state);
  expect(states({ minPrice: 400_000, maxPrice: 450_000, minBedrooms: 4, minBathrooms: 2, minSqft: 1_900, propertyTypes: ["Condo"] })).toEqual(["met", "notMet", "unknown", "met", "notMet"]);
  expect(states({ maxPrice: 500_000, propertyTypes: ["Condo"] }, { listPrice: null, propertyType: null })).toEqual(["unknown", "unknown"]);
  expect([["78704"], ["Dallas", "Austin"], ["78745"], ["Dallas, TX"]].map((areas) => states({ areas })[0])).toEqual(["met", "met", "notMet", "notMet"]);
  expect(states({ areas: ["78704"] }, { locality: "Austin, TX" })).toEqual(["unknown"]);
});

test("buyers who meet all that is known come first, and the seller, closed and do-not-contact clients never do", () => {
  const buyers = [
    client("Too low", { buying: wish({ maxPrice: 300_000 }) }), client("Zoe"), client("Abe", { buying: wish({ maxPrice: 500_000, minBathrooms: 2 }) }), client("Bea"),
    client("seller"), client("Owner", { propertyIds: ["home-1"] }), client("Closed", { stage: "closed" }), client("Quiet", { doNotContact: true }), client("No wishes", { buying: undefined }),
  ];
  expect(buyersFor(listing(), HOME, buyers).map(({ client: { name }, isFit }) => [name, isFit])).toEqual([["Bea", true], ["Zoe", true], ["Abe", true], ["Too low", false]]);

  const offered = (["lead", "appointment", "signed", "active", "under_contract", "closed"] as const).map((stage) => listing({ id: stage, stage }));
  expect(listingsFor(client("Zoe"), offered, () => HOME).map((fit) => fit.listing.stage)).toEqual(["signed", "active"]);
  expect(listingsFor(client("seller"), offered, () => HOME)).toEqual([]);
});

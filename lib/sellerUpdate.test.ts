import { describe, expect, test } from "vitest";
import type { Lead } from "./api/leads";
import type { BuyerActivity } from "./buyerActivity";
import { listingActions } from "./listingActions";
import { EMPTY_LISTING, addListing, parseListings, priceReview, updateListing, type Listing } from "./listings";
import { leadInquiries, recordedCounts, weekUpTo } from "./recordedActivity";
import { NO_EXTRAS, buildSellerUpdate, sellerUpdateFigures, sellerUpdateMessage, sellerUpdateOf, type UpdateExtras } from "./sellerUpdate";

const TODAY = "2026-12-28";
const NOW = new Date(`${TODAY}T12:00:00Z`);
const entry = (id: string, kind: BuyerActivity["kind"], on: string, rest: Partial<BuyerActivity> = {}): BuyerActivity => ({ id, kind, on, recordedAt: `${on}T12:00:00.000Z`, note: "", ...rest });
const listingWith = (change: Partial<Listing>): Listing =>
  updateListing(addListing([], { ...EMPTY_LISTING, propertyId: "home-1", clientId: "seller", stage: "active", listPrice: 450_000, listedOn: "2026-12-10" }, "l1", NOW), "l1", change, NOW)[0];

describe("a seller update", () => {
  const listing = listingWith({
    notes: "Private: seller is in a hurry",
    costs: { mortgagePayoff: 200_000, commissionPercent: 5, closingCosts: 4_000, otherCosts: 0 },
    activity: [entry("a", "showing", "2026-12-26", { note: "Secret feedback", clientId: "buyer-client" }), entry("b", "offer", "2026-12-27", { note: "Secret terms", amount: 431_000, status: "open" })],
  });
  const lookedUp = { days: 77, basis: "median of comparable listings from RentCast", kind: "lookup" } as const;
  const update = sellerUpdateOf(sellerUpdateFigures(listing, lookedUp, null, TODAY), "u1", "Two visits.", ["Call on Friday"]);
  const paper = (extras: UpdateExtras) => JSON.stringify(buildSellerUpdate({ update, listing, extras, property: { title: "1 Elm St", locality: "Austin, TX" }, client: { name: "Ana Reyes" }, branding: null, isSample: false }));

  test("never prints private notes, buyers or looked-up figures, and amounts only when asked for", () => {
    const plain = paper(NO_EXTRAS) + JSON.stringify(sellerUpdateMessage(update, "1 Elm St", "Ana Reyes", ""));
    ["Private", "Secret", "buyer-client", "RentCast", "77", "431,000", "Commission"].forEach((text) => expect(plain).not.toContain(text));
    expect(plain).toContain("Two visits.");
    const full = paper({ offerAmounts: true, netProceeds: true });
    expect(full).toContain("$431,000");
    expect(full).toContain("Estimated net to you");
    expect(full).not.toContain("Secret");
  });

  test("keeps its figures with the listing, and what was not recorded stays unknown until a quiet week is confirmed", () => {
    expect(parseListings(JSON.stringify([listingWith({ sellerUpdates: [update] })]))[0].sellerUpdates).toEqual([update]);
    expect(sellerUpdateFigures(listingWith({}), null, null, TODAY)).toMatchObject({ week: null, sinceListed: null, competing: null });
    expect(recordedCounts(listingWith({ quietOn: TODAY }), weekUpTo(TODAY))).toEqual({ inquiry: 0, showing: 0, offer: 0 });
    expect(recordedCounts(listingWith({ quietOn: "2026-12-20" }), weekUpTo(TODAY))).toBeNull();
  });

  test("an unknown market day is not told as no activity, and an earlier update keeps its own day and first price", () => {
    const print = (from: Listing, on: string, later: Listing = from) => JSON.stringify(buildSellerUpdate({ update: sellerUpdateOf(sellerUpdateFigures(from, null, null, on), "u2", "", []), listing: later, extras: NO_EXTRAS, property: { title: "1 Elm St", locality: "" }, client: null, branding: null, isSample: false }));
    const undated = print(listingWith({ listedOn: null, activity: [entry("a", "showing", "2026-12-10")] }), TODAY);
    expect(undated).toContain("Nothing was recorded this week.");
    expect(undated).not.toContain("recorded yet");
    expect(print(listingWith({ listedOn: null, activity: [entry("a", "showing", "2026-12-27")] }), TODAY)).not.toContain("Since it was listed");
    expect(print(listingWith({}), TODAY)).toContain("have been recorded yet");

    const first = listingWith({ originalPrice: 470_000 });
    expect(print(first, TODAY, { ...first, listedOn: "2027-03-01", originalPrice: 430_000 })).toBe(print(first, TODAY));
  });
});

test("a listing is called quiet only by the agency's own limit, and only where activity is recorded", () => {
  const kindsOf = (listing: Listing, quietAfterDays: number | null) => listingActions({ listing, review: priceReview(listing, null, TODAY, 90), staleAfterDays: 90, competing: null, quietAfterDays, today: TODAY }).map(({ kind }) => kind);
  const shownOnce = listingWith({ activity: [entry("a", "showing", "2026-12-12")] });
  expect(kindsOf(shownOnce, null)).toEqual(["update"]);
  expect(kindsOf(shownOnce, 14)).toEqual(["update", "marketing"]);
  expect(kindsOf(listingWith({}), 14)).toEqual(["update"]);
  expect(kindsOf(listingWith({ activity: [entry("b", "offer", "2026-12-12", { status: "open", amount: 1_000 })] }), 14)).toEqual(["offer", "update"]);
});

test("website leads are offered as inquiries only for this home, from the day it was listed, and once", () => {
  const lead = (id: string, day: string, address: string, rest: Partial<Lead> = {}) =>
    ({ id, name: id, zip: null, status: "waiting", client_key: null, property_address: address, created_at: `${day}T12:00:00Z`, messages: [{ received_at: `${day}T12:00:00Z`, message: "", property_address: address, page_url: null }], ...rest }) as Lead;
  const here = "1 Elm St, Austin, TX 78701";
  const leads = [lead("new", "2026-12-20", here), lead("before", "2026-12-01", here), lead("other", "2026-12-20", "9 Oak Ave, Austin, TX 78701"), lead("spam", "2026-12-20", here, { status: "spam" }), lead("added", "2026-12-20", here), lead("owner", "2026-12-20", here, { client_key: "seller" })];
  const listing = listingWith({ activity: [entry("a", "inquiry", "2026-12-20", { leadId: "added" })] });
  expect(leadInquiries(leads, listing, { title: "1 Elm St", locality: "Austin, TX 78701" }).map(({ leadId }) => leadId)).toEqual(["new"]);
});

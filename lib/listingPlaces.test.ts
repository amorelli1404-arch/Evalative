import { expect, test } from "vitest";
import { listingPlaces } from "./listingPlaces";
import { EMPTY_LISTING, addListing, type Listing } from "./listings";

const listing = (id: string, over: Partial<Listing> = {}): Listing => ({ ...addListing([], { ...EMPTY_LISTING, propertyId: id }, "a", new Date("2026-12-01T10:00:00Z"))[0], id, ...over });
const POINTED = { latitude: 30.1, longitude: -97.1 };
const LOOKED_UP = { latitude: 30.25, longitude: -97.75 };

test("a listing goes where the lookup or the agent put it, and one without a place is never guessed", () => {
  const { placed, withoutPlace } = listingPlaces(
    [listing("looked-up", { place: POINTED }), listing("pointed", { place: POINTED }), listing("nowhere"), listing("empty"), listing("sold", { stage: "closed", place: POINTED })],
    (id) => (id === "looked-up" ? LOOKED_UP : id === "empty" ? { latitude: 0, longitude: 0 } : null),
  );
  expect(placed.map(({ listing: { id }, point, isByAgent }) => [id, point, isByAgent])).toEqual([["looked-up", LOOKED_UP, false], ["pointed", POINTED, true]]);
  expect(withoutPlace.map(({ id }) => id)).toEqual(["nowhere", "empty"]);
});

import { describe, expect, test } from "vitest";
import { amountPerSqft, buildMapListings, filterMapListings, type ListingSource } from "./mapListings";

const sale = (over: Partial<ListingSource> & { listing_price?: number | null }): ListingSource & { listing_price: number | null } => ({
  formatted_address: "1 A St",
  listing_price: 400000,
  distance_miles: 0.5,
  square_footage: 2000,
  bedrooms: 3,
  bathrooms: 2,
  latitude: 30.1,
  longitude: -97.7,
  ...over,
});
const rental = (over: Partial<ListingSource> & { listing_rent?: number | null }): ListingSource & { listing_rent: number | null } => ({
  formatted_address: "9 R St",
  listing_rent: 2400,
  distance_miles: 0.3,
  square_footage: 1500,
  bedrooms: 3,
  bathrooms: 2,
  latitude: 30.2,
  longitude: -97.6,
  ...over,
});

describe("buildMapListings", () => {
  test("gives each listing an id from its kind and its position in the source list", () => {
    const listings = buildMapListings([sale({}), sale({ formatted_address: "2 B St", distance_miles: 0.9 })], [rental({})]);

    expect(listings.map((l) => l.id).sort()).toEqual(["rental-0", "sale-0", "sale-1"]);
  });

  test("orders by distance, nearest first, with unknown distances last", () => {
    const listings = buildMapListings(
      [sale({ formatted_address: "far", distance_miles: 1.4 }), sale({ formatted_address: "unknown", distance_miles: null })],
      [rental({ formatted_address: "near", distance_miles: 0.2 })],
    );

    expect(listings.map((l) => l.address)).toEqual(["near", "far", "unknown"]);
  });

  test("carries the price for a sale and the rent for a rental, null when missing", () => {
    const listings = buildMapListings([sale({ listing_price: null })], [rental({ listing_rent: 2400 })]);

    expect(listings.find((l) => l.id === "sale-0")).toMatchObject({ kind: "sale", amount: null });
    expect(listings.find((l) => l.id === "rental-0")).toMatchObject({ kind: "rental", amount: 2400 });
  });

  test("marks a listing without both coordinates as not mappable, with no position", () => {
    const [listing] = buildMapListings([sale({ latitude: 30.1, longitude: null })], []);

    expect(listing.position).toBeNull();
  });

  test("keeps real coordinates as the position", () => {
    const [listing] = buildMapListings([sale({})], []);

    expect(listing.position).toEqual({ latitude: 30.1, longitude: -97.7 });
  });
});

describe("amount per square foot", () => {
  test("is the listing price per sq ft for a sale and the monthly rent per sq ft for a rental", () => {
    const listings = buildMapListings([sale({ listing_price: 400000, square_footage: 2000 })], [rental({ listing_rent: 2400, square_footage: 1500 })]);

    expect(listings.find((l) => l.id === "sale-0")?.amountPerSqft).toBe(200);
    expect(listings.find((l) => l.id === "rental-0")?.amountPerSqft).toBeCloseTo(1.6);
  });

  test("is null when the amount or the size is missing, never zero", () => {
    const listings = buildMapListings([sale({ listing_price: null }), sale({ square_footage: null })], []);

    expect(listings.map((l) => l.amountPerSqft)).toEqual([null, null]);
  });

  test("is null for a zero or negative size instead of Infinity", () => {
    expect(amountPerSqft(400000, 0)).toBeNull();
    expect(amountPerSqft(400000, -10)).toBeNull();
    expect(amountPerSqft(Number.NaN, 2000)).toBeNull();
  });
});

describe("relevance", () => {
  const context = { subject: { sqft: 2000, bedrooms: 3, bathrooms: 2 }, today: new Date(2026, 11, 19) };

  test("is null when no subject is supplied, as before", () => {
    const [listing] = buildMapListings([sale({})], []);

    expect(listing.relevance).toBeNull();
  });

  test("describes each listing against the subject when one is supplied", () => {
    const [listing] = buildMapListings([sale({ listed_date: "2026-12-05", correlation: 0.94 })], [], context);

    expect(listing.relevance?.tier).toBe("close");
    expect(listing.relevance?.summary).toContain("0.5 mi away");
    expect(listing.relevance?.summary).toContain("RentCast similarity 94%");
  });

  test("names fields the source does not carry as not reported", () => {
    const [listing] = buildMapListings([sale({})], [], context);

    expect(listing.relevance?.missing).toEqual(["recency", "similarity"]);
  });

  test("passes the similarity label through for demo listings", () => {
    const [listing] = buildMapListings([sale({ correlation: 0.9 })], [], { ...context, options: { similarityLabel: "Demo similarity" } });

    expect(listing.relevance?.summary).not.toContain("RentCast");
  });

  test("does not change the source listings", () => {
    const source = Object.freeze(sale({}));

    expect(() => buildMapListings([source], [], context)).not.toThrow();
  });
});

describe("filterMapListings", () => {
  const listings = buildMapListings([sale({})], [rental({})]);

  test("returns everything for 'all'", () => {
    expect(filterMapListings(listings, "all")).toHaveLength(2);
  });

  test("returns only the chosen kind", () => {
    expect(filterMapListings(listings, "sale").map((l) => l.kind)).toEqual(["sale"]);
    expect(filterMapListings(listings, "rental").map((l) => l.kind)).toEqual(["rental"]);
  });
});

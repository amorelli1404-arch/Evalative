import { describe, expect, test } from "vitest";
import { MIN_LISTINGS_FOR_MEDIAN, amountPerSqft, buildMapListings, filterMapListings, listingsKey, medianSqftDifference, type ListingSource } from "./mapListings";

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

describe("days on market and listed date", () => {
  test("are carried when the source reports them", () => {
    const [listing] = buildMapListings([sale({ days_on_market: 14, listed_date: "2026-12-05" })], []);

    expect(listing).toMatchObject({ daysOnMarket: 14, listedDate: "2026-12-05" });
  });

  test("stay null when missing, never zero", () => {
    const [absent, empty] = buildMapListings([sale({}), sale({ days_on_market: null, listed_date: null })], []);

    expect(absent).toMatchObject({ daysOnMarket: null, listedDate: null });
    expect(empty).toMatchObject({ daysOnMarket: null, listedDate: null });
  });

  test("keep a real zero and drop values that cannot be right", () => {
    const listings = buildMapListings([sale({ days_on_market: 0, listed_date: "soon" }), sale({ days_on_market: -3, listed_date: "" })], []);

    expect(listings.map((l) => l.daysOnMarket)).toEqual([0, null]);
    expect(listings.map((l) => l.listedDate)).toEqual([null, null]);
  });
});

describe("medianSqftDifference", () => {
  const priced = (price: number | null, sqft: number | null = 1000) => sale({ listing_price: price, square_footage: sqft });
  const byId = (listings: ReturnType<typeof buildMapListings>, id: string) => listings.find((l) => l.id === id)!;

  test("compares a sale listing with the middle value of the sale listings", () => {
    const listings = buildMapListings([priced(200000), priced(250000), priced(300000)], []);

    expect(medianSqftDifference(byId(listings, "sale-2"), listings)).toEqual({ median: 250, differencePercent: 20, count: 3 });
    expect(medianSqftDifference(byId(listings, "sale-0"), listings)?.differencePercent).toBe(-20);
  });

  test("is null with fewer than three priced listings", () => {
    const listings = buildMapListings([priced(200000), priced(250000), priced(null)], []);

    expect(MIN_LISTINGS_FOR_MEDIAN).toBe(3);
    expect(medianSqftDifference(byId(listings, "sale-0"), listings)).toBeNull();
  });

  test("ignores rentals, both in the typical and as the listing asked about", () => {
    const listings = buildMapListings([priced(200000), priced(250000), priced(300000)], [rental({}), rental({})]);

    expect(medianSqftDifference(byId(listings, "sale-1"), listings)).toEqual({ median: 250, differencePercent: 0, count: 3 });
    expect(medianSqftDifference(byId(listings, "rental-0"), listings)).toBeNull();
  });

  test("ignores listings with a zero area or a zero price", () => {
    const listings = buildMapListings([priced(200000), priced(250000), priced(300000), priced(900000, 0), priced(0)], []);

    expect(medianSqftDifference(byId(listings, "sale-1"), listings)?.count).toBe(3);
    expect(medianSqftDifference(byId(listings, "sale-3"), listings)).toBeNull();
    expect(medianSqftDifference(byId(listings, "sale-4"), listings)).toBeNull();
  });
});

describe("listingsKey", () => {
  test("is the same for the same listings rebuilt", () => {
    expect(listingsKey(buildMapListings([sale({})], [rental({})]))).toBe(listingsKey(buildMapListings([sale({})], [rental({})])));
  });

  test("changes when an id would point at a different listing", () => {
    const [a, b] = [sale({ formatted_address: "1 A St" }), sale({ formatted_address: "2 B St" })];

    expect(listingsKey(buildMapListings([a, b], []))).not.toBe(listingsKey(buildMapListings([b, a], [])));
  });

  test("changes when a listing's price changes", () => {
    expect(listingsKey(buildMapListings([sale({})], []))).not.toBe(listingsKey(buildMapListings([sale({ listing_price: 390000 })], [])));
  });
});

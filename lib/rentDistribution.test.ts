/**
 * lib/rentDistribution.test.ts
 *
 * Hand-checkable cases for the rent distribution: which listings become
 * dots, the minimum needed to show a spread, and where a rent sits among
 * the advertised ones.
 */

import { describe, expect, it } from "vitest";
import { MIN_RENTS_FOR_DISTRIBUTION, hasEnoughRents, rentDistributionDots, rentPosition, type RentListing } from "./rentDistribution";

const listing = (address: string, rent: number | null, overrides: Partial<RentListing> = {}): RentListing => ({
  formatted_address: address,
  listing_rent: rent,
  square_footage: null,
  bedrooms: null,
  bathrooms: null,
  distance_miles: null,
  ...overrides,
});

describe("rentDistributionDots", () => {
  it("makes one dot per listing that reports a rent and leaves the others out", () => {
    // Arrange
    const listings = [listing("1 Oak St", 2000), listing("2 Elm St", null), listing("3 Ash St", 0), listing("4 Fir St", 2600)];

    // Act
    const dots = rentDistributionDots(listings);

    // Assert
    expect(dots.map((d) => d.value)).toEqual([2000, 2600]);
    expect(dots.map((d) => d.label)).toEqual(["1 Oak St", "4 Fir St"]);
  });

  it("gives every dot its own id even when two listings share an address", () => {
    // Arrange
    const listings = [listing("1 Oak St", 2000), listing("1 Oak St", 2100)];

    // Act
    const ids = rentDistributionDots(listings).map((d) => d.id);

    // Assert
    expect(new Set(ids).size).toBe(2);
  });

  it("describes a listing with only the details it reports", () => {
    // Arrange
    const full = listing("1 Oak St", 2000, { bedrooms: 3, bathrooms: 2, square_footage: 1400, distance_miles: 0.42 });
    const bare = listing("2 Elm St", 2100);

    // Act
    const dots = rentDistributionDots([full, bare]);

    // Assert
    expect(dots[0].detail).toBe("3 bed · 2 bath · 1,400 sq ft · 0.4 mi away");
    expect(dots[1].detail).toBeUndefined();
  });

  it("does not change the listings it was given", () => {
    // Arrange
    const listings = [listing("1 Oak St", 2000), listing("2 Elm St", null)];
    const before = JSON.parse(JSON.stringify(listings));

    // Act
    rentDistributionDots(listings);

    // Assert
    expect(listings).toEqual(before);
  });
});

describe("hasEnoughRents", () => {
  it("needs at least the named minimum number of rents", () => {
    // Arrange
    const below = MIN_RENTS_FOR_DISTRIBUTION - 1;

    // Act
    const results = [hasEnoughRents(below), hasEnoughRents(MIN_RENTS_FOR_DISTRIBUTION)];

    // Assert
    expect(results).toEqual([false, true]);
  });
});

describe("rentPosition", () => {
  const rents = [2000, 2200, 2400, 3000];

  it("counts the rents below and above and compares with the median", () => {
    // Arrange: median of 2000, 2200, 2400, 3000 is 2300.
    const subjectRent = 2530;

    // Act
    const position = rentPosition(rents, subjectRent);

    // Assert: 2530 is 10% above 2300.
    expect(position).toEqual({ total: 4, belowCount: 3, aboveCount: 1, medianRent: 2300, percentVsMedian: expect.closeTo(10, 6) });
  });

  it("counts a rent equal to a listing as neither below nor above it", () => {
    // Arrange
    const subjectRent = 2200;

    // Act
    const position = rentPosition(rents, subjectRent);

    // Assert
    expect(position?.belowCount).toBe(1);
    expect(position?.aboveCount).toBe(2);
  });

  it("has no position without a rent to place or without any advertised rents", () => {
    // Arrange
    const noRents: number[] = [];

    // Act
    const results = [rentPosition(rents, null), rentPosition(rents, 0), rentPosition(noRents, 2400)];

    // Assert
    expect(results).toEqual([null, null, null]);
  });
});

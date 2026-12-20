import { describe, expect, test } from "vitest";
import {
  formatBedsBaths,
  hasComparableField,
  listedDateSortValue,
  rowsFromComparableSales,
  rowsFromEstimatorComparables,
  type ComparableSaleSource,
  type EstimatorComparableSource,
} from "./comparableRows";

const sale = (over: Partial<ComparableSaleSource> = {}): ComparableSaleSource => ({
  formatted_address: "12 Alder St",
  listing_price: 400_000,
  distance_miles: 0.4,
  square_footage: 2_000,
  bedrooms: 3,
  bathrooms: 2.5,
  days_on_market: 12,
  listed_date: "2026-05-01",
  correlation: 0.93,
  latitude: 30.1,
  longitude: -97.7,
  ...over,
});

const estimatorComp = (over: Partial<EstimatorComparableSource> = {}): EstimatorComparableSource => ({
  id: "7",
  addressLabel: "0.3 mi away",
  salePrice: 437_000,
  sqft: 1_900,
  daysOnMarket: 9,
  distanceMiles: 0.3,
  saleDate: "2026-05-15",
  included: true,
  ...over,
});

describe("rowsFromComparableSales", () => {
  test("carries every reported figure across and works out price per square foot", () => {
    const comparables = [sale()];

    const [row] = rowsFromComparableSales(comparables);

    expect(row).toEqual({
      id: "sale-0",
      address: "12 Alder St",
      askingPrice: 400_000,
      sqft: 2_000,
      pricePerSqft: 200,
      distanceMiles: 0.4,
      daysOnMarket: 12,
      listedDate: "2026-05-01",
      bedrooms: 3,
      bathrooms: 2.5,
      similarityPercent: 93,
      isOnMap: true,
    });
  });

  test("numbers ids by position in the list, matching the map's marker ids", () => {
    const comparables = [sale(), sale({ formatted_address: "14 Alder St" }), sale({ formatted_address: "16 Alder St" })];

    const rows = rowsFromComparableSales(comparables);

    expect(rows.map((row) => row.id)).toEqual(["sale-0", "sale-1", "sale-2"]);
  });

  test("keeps unreported figures null instead of reading them as zero", () => {
    const comparables = [sale({ listing_price: null, square_footage: null, distance_miles: null, days_on_market: null, listed_date: null, bedrooms: null, bathrooms: null, correlation: null })];

    const [row] = rowsFromComparableSales(comparables);

    expect(row.askingPrice).toBeNull();
    expect(row.sqft).toBeNull();
    expect(row.pricePerSqft).toBeNull();
    expect(row.distanceMiles).toBeNull();
    expect(row.daysOnMarket).toBeNull();
    expect(row.listedDate).toBeNull();
    expect(row.bedrooms).toBeNull();
    expect(row.bathrooms).toBeNull();
    expect(row.similarityPercent).toBeNull();
  });

  test("gives no price per square foot when the size is zero", () => {
    const comparables = [sale({ square_footage: 0 })];

    const [row] = rowsFromComparableSales(comparables);

    expect(row.sqft).toBeNull();
    expect(row.pricePerSqft).toBeNull();
  });

  test("marks a listing without coordinates as not on the map", () => {
    const comparables = [sale({ latitude: null }), sale({ longitude: null }), sale()];

    const rows = rowsFromComparableSales(comparables);

    expect(rows.map((row) => row.isOnMap)).toEqual([false, false, true]);
  });

  test("reads a similarity score given as 0-100 the same as one given as 0-1", () => {
    const comparables = [sale({ correlation: 0.87 }), sale({ correlation: 87 })];

    const rows = rowsFromComparableSales(comparables);

    expect(rows[0].similarityPercent).toBeCloseTo(87, 6);
    expect(rows[1].similarityPercent).toBe(87);
  });

  test("does not change the listings it is given", () => {
    const comparables = [sale()];
    const before = structuredClone(comparables);

    rowsFromComparableSales(comparables);

    expect(comparables).toEqual(before);
  });
});

describe("rowsFromEstimatorComparables", () => {
  test("keeps the id and the include switch, and leaves out fields the estimator does not carry", () => {
    const comparables = [estimatorComp({ included: false })];

    const [row] = rowsFromEstimatorComparables(comparables);

    expect(row).toEqual({
      id: "7",
      address: "0.3 mi away",
      askingPrice: 437_000,
      sqft: 1_900,
      pricePerSqft: 230,
      distanceMiles: 0.3,
      daysOnMarket: 9,
      listedDate: "2026-05-15",
      isIncluded: false,
    });
    expect(row.bedrooms).toBeUndefined();
    expect(row.similarityPercent).toBeUndefined();
    expect(row.isOnMap).toBeUndefined();
  });

  test("reads an empty listed date and a zero size as not reported", () => {
    const comparables = [estimatorComp({ saleDate: "", sqft: 0, daysOnMarket: null, distanceMiles: null })];

    const [row] = rowsFromEstimatorComparables(comparables);

    expect(row.listedDate).toBeNull();
    expect(row.sqft).toBeNull();
    expect(row.pricePerSqft).toBeNull();
    expect(row.daysOnMarket).toBeNull();
    expect(row.distanceMiles).toBeNull();
  });
});

describe("hasComparableField", () => {
  test("is true when the source carries the field, even if no listing reported it", () => {
    const rows = rowsFromComparableSales([sale({ bedrooms: null, correlation: null })]);

    const results = [hasComparableField(rows, "bedrooms"), hasComparableField(rows, "similarityPercent")];

    expect(results).toEqual([true, true]);
  });

  test("is false when the source never carries the field", () => {
    const rows = rowsFromEstimatorComparables([estimatorComp()]);

    const results = [hasComparableField(rows, "bedrooms"), hasComparableField(rows, "bathrooms"), hasComparableField(rows, "similarityPercent")];

    expect(results).toEqual([false, false, false]);
  });

  test("is false for an empty list", () => {
    const result = hasComparableField([], "bedrooms");

    expect(result).toBe(false);
  });
});

describe("listedDateSortValue", () => {
  test("gives a later date a larger value", () => {
    const earlier = listedDateSortValue("2026-04-08");
    const later = listedDateSortValue("2026-06-12");

    expect(earlier).not.toBeNull();
    expect(later).not.toBeNull();
    expect(later as number).toBeGreaterThan(earlier as number);
  });

  test("is null for a missing or unreadable date", () => {
    const results = [listedDateSortValue(null), listedDateSortValue("not a date")];

    expect(results).toEqual([null, null]);
  });
});

describe("formatBedsBaths", () => {
  test("joins bedrooms and bathrooms", () => {
    const text = formatBedsBaths(3, 2.5);

    expect(text).toBe("3 bd · 2.5 ba");
  });

  test("shows only the part that was reported", () => {
    const results = [formatBedsBaths(3, null), formatBedsBaths(undefined, 2)];

    expect(results).toEqual(["3 bd", "2 ba"]);
  });

  test("is null when neither was reported", () => {
    const text = formatBedsBaths(null, undefined);

    expect(text).toBeNull();
  });
});

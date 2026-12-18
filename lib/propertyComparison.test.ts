import { describe, expect, it } from "vitest";
import { buildComparisonRows, rankProperties, type ComparablePropertySource } from "./propertyComparison";

const base: Omit<ComparablePropertySource, "property_id" | "address_line1"> = {
  city: "Austin",
  state: "TX",
  data_sync_status: "synced",
  current_value: null,
  estimated_equity: null,
  monthly_rent: null,
  monthly_net_cash_flow: null,
  gross_rental_yield_pct: null,
};

const portfolio: ComparablePropertySource[] = [
  { ...base, property_id: "a", address_line1: "1 A St", current_value: 400000, gross_rental_yield_pct: 6, monthly_net_cash_flow: 200 },
  { ...base, property_id: "b", address_line1: "2 B St", current_value: 300000, gross_rental_yield_pct: 8, monthly_net_cash_flow: -100 },
  { ...base, property_id: "c", address_line1: "3 C St", data_sync_status: "pending" },
];

const details = [
  { id: "a", living_area_sqft: 2000, bedrooms: 3, bathrooms: 2 },
  { id: "b", living_area_sqft: 1000, bedrooms: 2, bathrooms: 1 },
];

describe("buildComparisonRows", () => {
  it("joins portfolio figures with property details and derives value per sq ft", () => {
    const rows = buildComparisonRows(portfolio, details);
    expect(rows[0]).toMatchObject({ id: "a", address: "1 A St, Austin, TX", sqft: 2000, valuePerSqft: 200, bedrooms: 3 });
    expect(rows[1].valuePerSqft).toBe(300);
    expect(rows[2]).toMatchObject({ sqft: null, valuePerSqft: null, value: null });
  });
});

describe("rankProperties", () => {
  const rows = buildComparisonRows(portfolio, details);

  it("ranks higher-is-better metrics descending with missing data last", () => {
    expect(rankProperties(rows, "grossYieldPercent").map((r) => r.id)).toEqual(["b", "a", "c"]);
    expect(rankProperties(rows, "monthlyCashFlow").map((r) => r.id)).toEqual(["a", "b", "c"]);
  });

  it("ranks price per sq ft ascending — cheaper per sq ft first", () => {
    expect(rankProperties(rows, "valuePerSqft").map((r) => r.id)).toEqual(["a", "b", "c"]);
  });

  it("does not mutate the input", () => {
    const before = rows.map((r) => r.id);
    rankProperties(rows, "grossYieldPercent");
    expect(rows.map((r) => r.id)).toEqual(before);
  });
});

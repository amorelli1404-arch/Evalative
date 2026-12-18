import { describe, expect, it } from "vitest";
import { buildComparisonRows, rankProperties, type ComparablePropertySource, leadCounts, metricLeaders, type ComparisonRow } from "./propertyComparison";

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

describe("metricLeaders", () => {
  const base: ComparisonRow = {
    id: "a", address: "1 A St", status: "synced", value: 400000, sqft: 2000, valuePerSqft: 200,
    bedrooms: 3, bathrooms: 2, monthlyRent: 2400, grossYieldPercent: 7.2, monthlyCashFlow: 150, equity: 90000,
  };
  const other: ComparisonRow = {
    ...base, id: "b", address: "2 B St", value: 500000, valuePerSqft: 250, monthlyRent: 2600,
    grossYieldPercent: 6.2, monthlyCashFlow: -80, equity: 120000,
  };

  it("names the property with the best figure on each measure, respecting direction", () => {
    const leaders = metricLeaders([base, other]);

    expect(leaders.grossYieldPercent).toBe("a");
    expect(leaders.monthlyCashFlow).toBe("a");
    expect(leaders.valuePerSqft).toBe("a"); // lower is better
    expect(leaders.value).toBe("b");
    expect(leaders.monthlyRent).toBe("b");
    expect(leaders.equity).toBe("b");
  });

  it("ignores missing figures instead of reading them as zero", () => {
    const leaders = metricLeaders([{ ...base, monthlyCashFlow: null }, other]);

    // Only one property has a cash-flow figure, so there is nothing to lead.
    expect(leaders.monthlyCashFlow).toBeNull();
  });

  it("names no leader when the best figure is tied", () => {
    const leaders = metricLeaders([base, { ...other, monthlyRent: 2400 }]);

    expect(leaders.monthlyRent).toBeNull();
  });

  it("names no leader with fewer than two properties", () => {
    expect(Object.values(metricLeaders([base])).every((id) => id === null)).toBe(true);
    expect(Object.values(metricLeaders([])).every((id) => id === null)).toBe(true);
  });
});

describe("leadCounts", () => {
  it("lists, per property, the measures it leads, most leads first", () => {
    const rows: ComparisonRow[] = [
      { id: "a", address: "1 A St", status: "synced", value: 400000, sqft: 2000, valuePerSqft: 200, bedrooms: 3, bathrooms: 2, monthlyRent: 2400, grossYieldPercent: 7.2, monthlyCashFlow: 150, equity: 90000 },
      { id: "b", address: "2 B St", status: "synced", value: 500000, sqft: 2000, valuePerSqft: 250, bedrooms: 3, bathrooms: 2, monthlyRent: 2600, grossYieldPercent: 6.2, monthlyCashFlow: 300, equity: 120000 },
    ];

    const counts = leadCounts(rows);

    expect(counts.map((c) => c.id)).toEqual(["b", "a"]);
    expect(counts[0].metrics).toEqual(["value", "monthlyCashFlow", "monthlyRent", "equity"]);
    expect(counts[1].metrics).toEqual(["valuePerSqft", "grossYieldPercent"]);
  });

  it("keeps a property that leads nothing, with an empty list", () => {
    const row: ComparisonRow = { id: "a", address: "1 A St", status: "synced", value: null, sqft: null, valuePerSqft: null, bedrooms: null, bathrooms: null, monthlyRent: null, grossYieldPercent: null, monthlyCashFlow: null, equity: null };

    expect(leadCounts([row, { ...row, id: "b" }])).toEqual([
      { id: "a", address: "1 A St", metrics: [] },
      { id: "b", address: "1 A St", metrics: [] },
    ]);
  });
});

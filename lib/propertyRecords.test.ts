import { describe, expect, test } from "vitest";
import { DEFAULT_ASSUMPTIONS } from "./premiumTypes";
import type { Notification, PortfolioSummary, Property } from "./api/client";
import type { LocalPortfolioRow } from "./localPortfolio";
import { buildPropertyRecords, groupByClient, houseNumber, ownRecords, recordPortfolioValues, valueMovement, type PropertyRecord } from "./propertyRecords";

const property = (id: string, status: Property["data_sync_status"] = "synced"): Property =>
  ({ id, address_line1: `${id} Main St`, city: "Austin", state: "TX", zip_code: "78701", data_sync_status: status, property_type: "Condo", bedrooms: 2, bathrooms: 1, living_area_sqft: 900, last_synced_at: "2026-12-01T10:00:00Z" }) as unknown as Property;
const portfolio = (rows: { id: string; value: number | null; client?: string }[]): PortfolioSummary =>
  ({ properties: rows.map((row) => ({ property_id: row.id, portfolio_group: row.client ?? null, current_value: row.value, estimated_equity: null, monthly_rent: 2000, monthly_net_cash_flow: 50, gross_rental_yield_pct: 6 })) }) as unknown as PortfolioSummary;
const notice = (overrides: Partial<Notification>): Notification =>
  ({ id: "n", kind: "price_change", property_id: "a", previous_value: 380000, current_value: 400000, change_pct: 5.26, created_at: "2026-12-02T00:00:00Z", read_at: null, ...overrides }) as unknown as Notification;
const build = (overrides: Partial<Parameters<typeof buildPropertyRecords>[0]> = {}): PropertyRecord[] =>
  buildPropertyRecords({ properties: [property("a")], portfolio: portfolio([{ id: "a", value: 400000 }]), activePropertyId: null, history: [], notifications: [], factsOf: () => ({}), ...overrides });

describe("valueMovement", () => {
  test("dates a change by the first record of the present value, not by later updates of it", () => {
    const history = [["2026-10-01", 510000], ["2026-11-01", 500000], ["2026-12-20", 500000]].map(([asOf, value]) => ({ propertyId: "a", value: value as number, asOf: asOf as string }));
    expect(valueMovement("a", 500000, history, [])).toMatchObject({ changeAmount: -10000, since: "2026-10-01", changedAt: "2026-11-01" });
    expect(valueMovement("a", 520000, history, [])).not.toHaveProperty("changedAt");
  });

  test("compares with the last different value recorded", () => {
    const history = [{ propertyId: "a", value: 360000, asOf: "2026-09-01" }, { propertyId: "a", value: 380000, asOf: "2026-10-01" }, { propertyId: "b", value: 1, asOf: "2026-11-01" }];

    const movement = valueMovement("a", 399000, history, []);

    expect(movement).toEqual({ changeAmount: 19000, changePercent: 5, since: "2026-10-01" });
  });

  test("falls back to a price notice that is about this value", () => {
    expect(valueMovement("a", 400000, [], [notice({})])?.changeAmount).toBe(20000);
    expect(valueMovement("a", 410000, [], [notice({})])).toBeNull();
  });

  test("says nothing when there is no value or nothing earlier", () => {
    expect(valueMovement("a", null, [], [notice({})])).toBeNull();
    expect(valueMovement("a", 400000, [], [])).toBeNull();
  });
});

describe("buildPropertyRecords", () => {
  test("joins the property, its portfolio figures, client and the user's own facts", () => {
    const [record] = build({ portfolio: portfolio([{ id: "a", value: 400000, client: "Rivera" }]), activePropertyId: "a", factsOf: () => ({ purchasePrice: 310000 }) });

    expect(record).toMatchObject({ id: "a", title: "a Main St", value: 400000, client: "Rivera", isActive: true, purchasePrice: 310000, bedrooms: 2, status: "synced" });
  });

  test("leaves figures empty, not zero, when the portfolio did not load", () => {
    expect(build({ portfolio: null })[0]).toMatchObject({ value: null, monthlyCashFlow: null, movement: null, purchasePrice: null });
  });
});

describe("ownRecords", () => {
  const row = { id: "local-1", address: "5 Elm", location: "Reno, NV", savedAt: "2026-12-01", value: 300000, sqft: 1200, monthlyRent: 1800, grossYieldPercent: 7.2, monthlyCashFlow: -20, equity: 60000 } as unknown as LocalPortfolioRow;

  test("marks browser-kept properties as the user's figures, without a valuation date", () => {
    expect(ownRecords([row], "local-1")[0]).toMatchObject({ status: "own", value: 300000, valuedAt: null, movement: null, isActive: true, bedrooms: null, purchasePrice: null });
  });

  test("adds the details the user entered for that home, and leaves the others missing", () => {
    const factsOf = (id: string) => (id === "local-1" ? { propertyType: "Condo" as const, bedrooms: 3, purchasePrice: 280000 } : {});

    const [first, second] = ownRecords([row, { ...row, id: "local-2" }], null, factsOf);

    expect(first).toMatchObject({ propertyType: "Condo", bedrooms: 3, bathrooms: null, purchasePrice: 280000, value: 300000 });
    expect(second).toMatchObject({ propertyType: null, bedrooms: null, purchasePrice: null });
  });

  test("leaves out a size that is still the model's starting figure", () => {
    const [untouched, entered] = ownRecords([{ ...row, sqft: DEFAULT_ASSUMPTIONS.livingAreaSqft }, row], null);

    expect(untouched.livingAreaSqft).toBeNull();
    expect(entered.livingAreaSqft).toBe(1200);
  });
});

describe("recordPortfolioValues", () => {
  test("adds a new value once and returns the same history when nothing changed", () => {
    const first = recordPortfolioValues([], build());
    const second = recordPortfolioValues(first, build());

    expect(first).toHaveLength(1);
    expect(first[0]).toMatchObject({ propertyId: "a", value: 400000 });
    expect(second).toBe(first);
  });

  test("ignores properties that are not loaded", () => {
    expect(recordPortfolioValues([], build({ properties: [property("a", "failed")] }))).toEqual([]);
  });
});

describe("groupByClient", () => {
  test("sorts clients by name with unfiled properties last, and sums only known values", () => {
    const records = build({
      properties: [property("a"), property("b"), property("c", "pending"), property("d")],
      portfolio: portfolio([{ id: "a", value: 100 }, { id: "b", value: 200, client: "Zed" }, { id: "c", value: null, client: "Zed" }, { id: "d", value: 50, client: "Abe" }]),
    });

    const clients = groupByClient(records);

    expect(clients.map((client) => client.name)).toEqual(["Abe", "Zed", null]);
    expect(clients[1]).toMatchObject({ totalValue: 200, valuedCount: 1, waitingCount: 1, failedCount: 0 });
  });
});

test("houseNumber reads the leading number only", () => {
  expect([houseNumber("128 Alder St"), houseNumber("12b Oak"), houseNumber("Rose Cottage")]).toEqual(["128", "12B", null]);
});

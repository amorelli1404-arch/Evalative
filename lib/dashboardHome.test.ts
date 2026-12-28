import { describe, expect, test } from "vitest";
import type { Alert } from "./api/client";
import type { PropertyRecord } from "./propertyRecords";
import { enteredFigures } from "./enteredFigures";
import { accountInsights, withEnteredFiguresOnly } from "./dashboardHome";
import { addLocalProperty, localRow } from "./localPortfolio";
import { DEFAULT_ASSUMPTIONS, type PropertyAssumptions } from "./premiumTypes";
import { ownRecords } from "./propertyRecords";

function alert(id: string, overrides: Partial<Alert> = {}): Alert {
  return { id, alert_type: "price_change", property_id: "a", direction: "any", threshold_pct: 5, target_rate_pct: null, is_active: true, is_triggered: false, current_value: null, ...overrides };
}

function record(id: string, overrides: Partial<PropertyRecord> = {}): PropertyRecord {
  return {
    id, title: `${id} Main St`, locality: "Austin, TX", status: "synced", statusLabel: "Live data", value: 400000, monthlyCashFlow: 100, isActive: false, client: null,
    propertyType: null, bedrooms: null, bathrooms: null, livingAreaSqft: null, equity: null, monthlyRent: 2400, grossYieldPercent: 6, valuedAt: null, movement: null, purchasePrice: null, ...overrides,
  };
}

describe("accountInsights", () => {
  test("says nothing when there is nothing to report", () => {
    expect(accountInsights([record("a")], [alert("1")])).toEqual([]);
  });

  test("counts triggered alerts that are still active", () => {
    const insights = accountInsights([], [alert("1", { is_triggered: true }), alert("2", { is_triggered: true, is_active: false })]);

    expect(insights).toHaveLength(1);
    expect(insights[0].text).toBe("1 alert has been triggered.");
    expect(insights[0].target).toBe("alerts");
  });

  test("reports failed and pending updates separately", () => {
    const insights = accountInsights([record("a", { status: "failed", monthlyCashFlow: null }), record("b", { status: "pending", monthlyCashFlow: null }), record("c", { status: "pending", monthlyCashFlow: null })], []);

    expect(insights.map((insight) => insight.id)).toEqual(["failed", "pending"]);
    expect(insights[1].text).toBe("2 properties are still loading.");
  });

  test("counts negative cash flow only among properties that have a figure", () => {
    const insights = accountInsights([record("a", { monthlyCashFlow: -200 }), record("b", { monthlyCashFlow: null }), record("c", { monthlyCashFlow: 50 })], []);

    expect(insights[0].text).toBe("1 of 2 properties with a cash-flow figure costs more each month than it brings in.");
    expect(insights[0].target).toBe("compare");
  });

  test("a home kept in this browser that runs at a loss is counted, on the user's figures", () => {
    const [insight] = accountInsights([record("local-1", { status: "own", monthlyCashFlow: -80 })], []);

    expect(insight.text).toBe("1 of 1 property with a cash-flow figure costs more each month than it brings in, on your figures.");
    expect(insight.target).toBe("properties");
    expect(insight.actionLabel).toBe("See which");
  });

  test("a mix of account and own losses opens the property list, without calling them all the user's figures", () => {
    const [insight] = accountInsights([record("a", { monthlyCashFlow: -200 }), record("local-1", { status: "own", monthlyCashFlow: -80 })], []);

    expect(insight.text).toBe("2 of 2 properties with a cash-flow figure cost more each month than they bring in.");
    expect(insight.target).toBe("properties");
  });

  test("an own home that breaks even or has no figure is not a loss, and leaves account losses in the comparison", () => {
    const own = [record("local-1", { status: "own", monthlyCashFlow: 0 }), record("local-2", { status: "own", monthlyCashFlow: null })];

    expect(accountInsights(own, [])).toEqual([]);
    expect(accountInsights([record("a", { monthlyCashFlow: -200 }), ...own], [])[0].target).toBe("compare");
  });
});

function ownHome(changes: Partial<PropertyAssumptions>): PropertyRecord {
  const assumptions = { ...DEFAULT_ASSUMPTIONS, ...changes };
  const [property] = addLocalProperty([], { name: "12 Oak St", assumptions }, new Date("2026-12-01"), "a");
  return withEnteredFiguresOnly(ownRecords([localRow(property)], null)[0], assumptions);
}

describe("withEnteredFiguresOnly", () => {
  test("a home on the starting figures has no figure of its own", () => {
    expect(enteredFigures(DEFAULT_ASSUMPTIONS)).toEqual({ price: false, rent: false, loan: false, area: false });
    expect(ownHome({})).toMatchObject({ value: null, monthlyRent: null, equity: null, monthlyCashFlow: null, grossYieldPercent: null });
  });

  test("a price alone gives neither rent, cash flow nor equity", () => {
    expect(ownHome({ homeValue: 500000 })).toMatchObject({ value: 500000, monthlyRent: null, equity: null, monthlyCashFlow: null, grossYieldPercent: null });
  });

  test("keeps what rests on entered figures", () => {
    const home = ownHome({ homeValue: 500000, monthlyRent: 3000, downPaymentPercent: 40 });
    expect(home.equity).toBe(200000);
    expect(home.monthlyCashFlow).not.toBeNull();
  });

  test("leaves account properties alone, and without the figures still drops the starting ones", () => {
    const synced = record("a", { value: DEFAULT_ASSUMPTIONS.homeValue });
    expect(withEnteredFiguresOnly(synced, undefined)).toBe(synced);
    const own = record("b", { status: "own", value: DEFAULT_ASSUMPTIONS.homeValue, monthlyRent: 3000, equity: 85000 });
    expect(withEnteredFiguresOnly(own, undefined)).toMatchObject({ value: null, monthlyRent: 3000, equity: null, monthlyCashFlow: null });
  });
});

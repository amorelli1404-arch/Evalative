import { describe, expect, test } from "vitest";
import type { PortfolioProperty } from "./api/client";
import { equitySplit, monthlyFlow, valueShares } from "./portfolioVisuals";

const row = (id: string, overrides: Partial<PortfolioProperty> = {}): PortfolioProperty => ({
  property_id: id, address_line1: `${id} Main St`, city: "Austin", state: "TX", zip_code: "78704", portfolio_group: null,
  data_sync_status: "synced", current_value: 400000, mortgage_balance: 200000, estimated_equity: 200000,
  monthly_rent: 2000, monthly_mortgage_payment: 1200, monthly_net_cash_flow: 300, gross_rental_yield_pct: 6,
  ...overrides,
} as PortfolioProperty);

describe("valueShares", () => {
  test("splits the combined value, largest first", () => {
    const shares = valueShares([row("a", { current_value: 100000 }), row("b", { current_value: 300000 })]);
    expect(shares.map((s) => s.id)).toEqual(["b", "a"]);
    expect(shares[0].share).toBeCloseTo(0.75);
    expect(shares[1].share).toBeCloseTo(0.25);
  });
  test("leaves out properties without a value", () => {
    expect(valueShares([row("a", { current_value: null }), row("b")]).map((s) => s.id)).toEqual(["b"]);
  });
  test("nothing to split gives an empty list", () => {
    expect(valueShares([row("a", { current_value: null })])).toEqual([]);
  });
});

describe("equitySplit", () => {
  const summary = {
    total_portfolio_value: 800000, total_portfolio_value_property_count: 2,
    total_mortgage_balance: 500000, total_mortgage_balance_property_count: 2,
    total_estimated_equity: 300000, total_estimated_equity_property_count: 2,
  };
  test("equity and loan as shares of value, with loan-to-value", () => {
    const split = equitySplit(summary);
    expect(split?.loanShare).toBeCloseTo(0.625);
    expect(split?.equityShare).toBeCloseTo(0.375);
    expect(split?.loanToValuePercent).toBe(62.5);
  });
  test("totals over different sets of properties draw nothing", () => {
    expect(equitySplit({ ...summary, total_estimated_equity_property_count: 1 })).toBeNull();
  });
  test("a missing total draws nothing", () => {
    expect(equitySplit({ ...summary, total_mortgage_balance: null })).toBeNull();
  });
  test("a loan above the value fills the bar with loan", () => {
    expect(equitySplit({ ...summary, total_mortgage_balance: 900000, total_estimated_equity: -100000 })?.equityShare).toBe(0);
  });
});

describe("monthlyFlow", () => {
  test("sums rent, mortgage and net over complete properties; the rest is other costs", () => {
    const flow = monthlyFlow([row("a"), row("b", { monthly_rent: 1800, monthly_mortgage_payment: 1500, monthly_net_cash_flow: -100 }), row("c", { monthly_rent: null })]);
    expect(flow).toEqual({ rent: 3800, mortgage: 2700, otherCosts: 900, net: 200, propertyCount: 2 });
  });
  test("a remainder below zero is not shown as a cost", () => {
    expect(monthlyFlow([row("a", { monthly_rent: 1000, monthly_mortgage_payment: 900, monthly_net_cash_flow: 400 })])?.otherCosts).toBeNull();
  });
  test("no complete property gives no flow", () => {
    expect(monthlyFlow([row("a", { monthly_net_cash_flow: null })])).toBeNull();
  });
});

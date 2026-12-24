import { describe, expect, it } from "vitest";
import { InvestmentMetricsSchema, type InvestmentMetrics } from "../api/client";
import { calculateMonthlyMortgagePayment, DEFAULT_ASSUMPTIONS, type PropertyAssumptions } from "../premiumTypes";
import {
  buildDemoInvestmentMetrics,
  calculateDemoInvestmentMetrics,
  DEMO_DEFAULT_DOWN_PAYMENT_PCT,
} from "./demoInvestmentMetrics";
import { DEMO_RENT_CONFIDENCE, demoMonthlyRent, demoValueEstimate } from "./demoSubject";

function build(downPaymentPct?: number, overrides: Partial<PropertyAssumptions> = {}): InvestmentMetrics {
  const metrics = buildDemoInvestmentMetrics({ ...DEFAULT_ASSUMPTIONS, ...overrides }, downPaymentPct);
  if (metrics === null) throw new Error("expected demo metrics");
  return metrics;
}

describe("buildDemoInvestmentMetrics", () => {
  const metrics = build();

  it("parses with the real investment-metrics schema and survives the parse unchanged", () => {
    const parsed = InvestmentMetricsSchema.safeParse(metrics);

    expect(parsed.success, parsed.success ? "" : parsed.error.message).toBe(true);
    expect(parsed.success && parsed.data).toEqual(metrics);
  });

  it("uses the demo valuation, demo rent and the workspace's own rate as its inputs", () => {
    expect(metrics.current_value_used).toBe(demoValueEstimate(DEFAULT_ASSUMPTIONS).value);
    expect(metrics.monthly_rent_used).toBe(demoMonthlyRent(DEFAULT_ASSUMPTIONS));
    expect(metrics.mortgage_rate_used_pct).toBe(DEFAULT_ASSUMPTIONS.interestRatePercent);
  });

  it("defaults the down payment to the backend's 20%", () => {
    expect(metrics.down_payment_pct_used).toBe(DEMO_DEFAULT_DOWN_PAYMENT_PCT);
  });

  it("makes cash flow equal NOI less debt service", () => {
    expect(metrics.annual_cash_flow).toBeCloseTo(metrics.noi_annual - metrics.annual_debt_service, 1);
  });

  it("makes NOI equal rent less operating expenses", () => {
    expect(metrics.noi_annual).toBeCloseTo(metrics.monthly_rent_used * 12 - metrics.annual_operating_expenses, 1);
  });

  it("computes return before costs as a year's rent over the value", () => {
    expect(metrics.gross_rental_yield_pct).toBeCloseTo(((metrics.monthly_rent_used * 12) / metrics.current_value_used) * 100, 2);
  });

  it("reports return without a loan and return after costs as the same figure, as the backend does", () => {
    expect(metrics.cap_rate_pct).toBe(metrics.net_rental_yield_pct);
    expect(metrics.cap_rate_pct).toBeCloseTo((metrics.noi_annual / metrics.current_value_used) * 100, 2);
  });

  it("computes debt service from the standard 30-year payment", () => {
    const loan = metrics.current_value_used * (1 - DEMO_DEFAULT_DOWN_PAYMENT_PCT / 100);
    const payment = calculateMonthlyMortgagePayment(loan, DEFAULT_ASSUMPTIONS.interestRatePercent, DEFAULT_ASSUMPTIONS.loanTermYears);

    expect(metrics.annual_debt_service).toBeCloseTo(payment * 12, 1);
  });

  it("computes DSCR and yearly return on your cash from the figures it reports", () => {
    expect(metrics.dscr as number).toBeCloseTo(metrics.noi_annual / metrics.annual_debt_service, 3);
    expect(metrics.cash_on_cash_return_pct).toBeCloseTo((metrics.annual_cash_flow / metrics.total_cash_invested) * 100, 1);
  });

  it("computes total return from cash flow and loan paydown only", () => {
    const dollars = metrics.annual_cash_flow * metrics.holding_period_years + metrics.equity_buildup_holding_period;

    expect(metrics.total_return_pct).toBeCloseTo((dollars / metrics.total_cash_invested) * 100, 1);
    expect(metrics.equity_buildup_holding_period).toBeGreaterThan(0);
  });

  it("reports a finite IRR for the sample property", () => {
    expect(metrics.irr_pct).not.toBeNull();
    expect(Number.isFinite(metrics.irr_pct as number)).toBe(true);
  });

  it("states rent confidence on the backend's 0-1 scale with an as-of date", () => {
    expect(metrics.rent_estimate_confidence).toBe(DEMO_RENT_CONFIDENCE);
    expect(DEMO_RENT_CONFIDENCE).toBeLessThanOrEqual(1);
    expect(metrics.rent_estimate_as_of).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("applies a down-payment override: more down, less debt, more cash in", () => {
    const more = build(40);

    expect(more.down_payment_pct_used).toBe(40);
    expect(more.annual_debt_service).toBeLessThan(metrics.annual_debt_service);
    expect(more.total_cash_invested).toBeGreaterThan(metrics.total_cash_invested);
    expect(more.noi_annual).toBe(metrics.noi_annual);
  });

  it("reports a null DSCR and no loan paydown for an all-cash purchase", () => {
    const allCash = build(100);

    expect(allCash.annual_debt_service).toBe(0);
    expect(allCash.dscr).toBeNull();
    expect(allCash.equity_buildup_holding_period).toBe(0);
    expect(InvestmentMetricsSchema.safeParse(allCash).success).toBe(true);
  });

  it("gives no metrics when no cash is put in, since a return on nothing has no meaning", () => {
    expect(buildDemoInvestmentMetrics(DEFAULT_ASSUMPTIONS, 0)).toBeNull();
  });

  it("clamps an out-of-range down payment and ignores a non-numeric one", () => {
    expect(build(150).down_payment_pct_used).toBe(100);
    expect(build(-10, { closingCostPercent: 3 }).down_payment_pct_used).toBe(0);
    expect(build(Number.NaN).down_payment_pct_used).toBe(DEMO_DEFAULT_DOWN_PAYMENT_PCT);
  });

  it("follows the user's running-cost and holding-period figures", () => {
    const costlier = build(undefined, { annualInsurance: 3600, vacancyPercent: 5, managementPercent: 8 });
    const longer = build(undefined, { holdingYears: 12 });

    expect(costlier.annual_operating_expenses).toBeGreaterThan(metrics.annual_operating_expenses);
    expect(longer.holding_period_years).toBe(12);
    expect(longer.equity_buildup_holding_period).toBeGreaterThan(metrics.equity_buildup_holding_period);
  });

  it("includes closing costs in the cash invested", () => {
    const withClosing = build(undefined, { closingCostPercent: 3 });

    expect(withClosing.total_cash_invested).toBeCloseTo(metrics.total_cash_invested + metrics.current_value_used * 0.03, 1);
  });

  it("does not move with the user's asking price or rent figure", () => {
    expect(build(undefined, { homeValue: 900000, monthlyRent: 5000 })).toEqual(metrics);
  });

  it("returns null instead of made-up metrics when there is no demo valuation", () => {
    expect(buildDemoInvestmentMetrics(DEFAULT_ASSUMPTIONS, 20, [])).toBeNull();
    expect(buildDemoInvestmentMetrics({ ...DEFAULT_ASSUMPTIONS, livingAreaSqft: 0 })).toBeNull();
  });
});

describe("calculateDemoInvestmentMetrics", () => {
  it("reports negative cash flow and a DSCR under 1 when rent cannot cover the mortgage", () => {
    const metrics = calculateDemoInvestmentMetrics(
      { currentValue: 500000, monthlyRent: 1500, mortgageRatePercent: 7, downPaymentPct: 10 },
      DEFAULT_ASSUMPTIONS,
    );

    expect(metrics.annual_cash_flow).toBeLessThan(0);
    expect(metrics.dscr as number).toBeLessThan(1);
    expect(InvestmentMetricsSchema.safeParse(metrics).success).toBe(true);
  });

  it("holds for at least one year even if the figure is zero", () => {
    const metrics = calculateDemoInvestmentMetrics(
      { currentValue: 400000, monthlyRent: 2400, mortgageRatePercent: 7, downPaymentPct: 20 },
      { ...DEFAULT_ASSUMPTIONS, holdingYears: 0 },
    );

    expect(metrics.holding_period_years).toBe(1);
  });
});

/**
 * lib/api/client.test.ts
 *
 * Guards the zod contract for GET /properties/{id}/investment-metrics
 * (routes/investment_metrics.py's InvestmentMetricsResponse) against
 * silent backend/frontend drift -- the only other schemas in this file
 * had no dedicated tests before this, but this endpoint's nullable fields
 * (dscr, irr_pct) are easy to get wrong, so this is worth guarding
 * explicitly rather than relying on manual testing alone.
 */

import { describe, expect, it } from "vitest";
import { InvestmentMetricsSchema } from "./client";

const VALID_PAYLOAD = {
  gross_rental_yield_pct: "8.00",
  net_rental_yield_pct: "4.51",
  cap_rate_pct: "4.51",
  annual_operating_expenses: "10470.00",
  noi_annual: "13530.00",
  annual_debt_service: "8000.04",
  annual_cash_flow: "5529.96",
  dscr: "1.691",
  total_cash_invested: "69000.00",
  cash_on_cash_return_pct: "8.01",
  equity_buildup_holding_period: "40000.00",
  total_return_pct: "98.04",
  irr_pct: "12.345",
  holding_period_years: 5,
  current_value_used: "300000.00",
  monthly_rent_used: "2000.00",
  mortgage_rate_used_pct: "6.500",
  down_payment_pct_used: "20.0",
  rent_estimate_confidence: "0.700",
  rent_estimate_as_of: "2026-12-01",
};

describe("InvestmentMetricsSchema", () => {
  it("parses a real backend response shape, coercing numeric strings", () => {
    const result = InvestmentMetricsSchema.safeParse(VALID_PAYLOAD);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.net_rental_yield_pct).toBe(4.51);
      expect(result.data.dscr).toBe(1.691);
      expect(result.data.holding_period_years).toBe(5);
    }
  });

  it("accepts null for dscr and irr_pct -- the engine's honest 'no real answer' cases", () => {
    const result = InvestmentMetricsSchema.safeParse({ ...VALID_PAYLOAD, dscr: null, irr_pct: null });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.dscr).toBeNull();
      expect(result.data.irr_pct).toBeNull();
    }
  });

  it("rejects a payload missing a required field", () => {
    const { noi_annual, ...withoutNoi } = VALID_PAYLOAD;
    const result = InvestmentMetricsSchema.safeParse(withoutNoi);
    expect(result.success).toBe(false);
  });
});

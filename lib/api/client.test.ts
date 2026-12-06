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
import { InvestmentMetricsSchema, MarketIntelligenceSchema } from "./client";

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

// Guards GET /properties/{id}/market-intelligence's zod contract
// (routes/market_intelligence.py's MarketIntelligenceResponse, Task 5) --
// the has_sufficient_history flags are the one piece of real branching
// logic the frontend must honor (never render a trend from <2 points).
const MARKET_INTELLIGENCE_PAYLOAD = {
  rental_comparables: [
    {
      formatted_address: "123 Main St, Austin, TX",
      listing_rent: "2100.00",
      distance_miles: "0.400",
      square_footage: 1200,
      bedrooms: 3,
      bathrooms: "2.0",
      days_on_market: 14,
      listed_date: "2026-11-01",
      correlation: "0.9200",
      latitude: "30.267200",
      longitude: "-97.743100",
    },
  ],
  price_trend: {
    state: "TX",
    points: [
      { quarter_end: "2026-06-30", index_value: "412.3400" },
      { quarter_end: "2026-09-30", index_value: "415.1200" },
    ],
    source: "fhfa_hpi_state_nsa",
    has_sufficient_history: true,
  },
  rental_trend: {
    points: [],
    has_sufficient_history: false,
  },
};

describe("MarketIntelligenceSchema", () => {
  it("parses a real backend response shape, coercing numeric strings", () => {
    const result = MarketIntelligenceSchema.safeParse(MARKET_INTELLIGENCE_PAYLOAD);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.rental_comparables[0].listing_rent).toBe(2100);
      expect(result.data.price_trend.points).toHaveLength(2);
      expect(result.data.price_trend.has_sufficient_history).toBe(true);
    }
  });

  it("accepts an empty rental trend with has_sufficient_history false", () => {
    const result = MarketIntelligenceSchema.safeParse(MARKET_INTELLIGENCE_PAYLOAD);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.rental_trend.points).toHaveLength(0);
      expect(result.data.rental_trend.has_sufficient_history).toBe(false);
    }
  });

  it("accepts null latitude/longitude on a rental comparable RentCast didn't geocode", () => {
    const payload = {
      ...MARKET_INTELLIGENCE_PAYLOAD,
      rental_comparables: [{ ...MARKET_INTELLIGENCE_PAYLOAD.rental_comparables[0], latitude: null, longitude: null }],
    };
    const result = MarketIntelligenceSchema.safeParse(payload);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.rental_comparables[0].latitude).toBeNull();
    }
  });
});

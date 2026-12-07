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
import { AlertSchema, InvestmentMetricsSchema, MarketIntelligenceSchema, PortfolioSummarySchema } from "./client";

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

// Guards GET /portfolio's zod contract (routes/portfolio.py's
// PortfolioSummaryResponse, Task 6) -- the *_property_count fields are the
// one piece of real logic the frontend must honor (never present a partial
// sum as if it covered every property without disclosing the count).
const PORTFOLIO_PAYLOAD = {
  properties: [
    {
      property_id: "prop-1",
      address_line1: "123 Main St",
      city: "Austin",
      state: "TX",
      zip_code: "78701",
      portfolio_group: "Rentals",
      data_sync_status: "synced",
      current_value: "300000.00",
      mortgage_balance: "97200.00",
      estimated_equity: "202800.00",
      monthly_rent: "2000.00",
      monthly_mortgage_payment: "300.00",
      monthly_net_cash_flow: "827.50",
      gross_rental_yield_pct: "8.00",
    },
  ],
  total_portfolio_value: "300000.00",
  total_portfolio_value_property_count: 1,
  total_mortgage_balance: "97200.00",
  total_mortgage_balance_property_count: 1,
  total_estimated_equity: "202800.00",
  total_estimated_equity_property_count: 1,
  total_monthly_rental_income: "2000.00",
  total_monthly_rental_income_property_count: 1,
  total_monthly_net_cash_flow: "827.50",
  total_monthly_net_cash_flow_property_count: 1,
};

describe("PortfolioSummarySchema", () => {
  it("parses a real backend response shape, coercing numeric strings", () => {
    const result = PortfolioSummarySchema.safeParse(PORTFOLIO_PAYLOAD);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.properties[0].estimated_equity).toBe(202800);
      expect(result.data.total_portfolio_value_property_count).toBe(1);
    }
  });

  it("accepts null totals with a zero property count -- the empty/all-missing-data portfolio", () => {
    const emptyPayload = {
      properties: [],
      total_portfolio_value: null,
      total_portfolio_value_property_count: 0,
      total_mortgage_balance: null,
      total_mortgage_balance_property_count: 0,
      total_estimated_equity: null,
      total_estimated_equity_property_count: 0,
      total_monthly_rental_income: null,
      total_monthly_rental_income_property_count: 0,
      total_monthly_net_cash_flow: null,
      total_monthly_net_cash_flow_property_count: 0,
    };
    const result = PortfolioSummarySchema.safeParse(emptyPayload);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.properties).toHaveLength(0);
      expect(result.data.total_portfolio_value).toBeNull();
    }
  });

  it("accepts a null portfolio_group for an ungrouped property", () => {
    const payload = {
      ...PORTFOLIO_PAYLOAD,
      properties: [{ ...PORTFOLIO_PAYLOAD.properties[0], portfolio_group: null }],
    };
    const result = PortfolioSummarySchema.safeParse(payload);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.properties[0].portfolio_group).toBeNull();
    }
  });
});

// Guards GET /alerts and POST /properties/{id}/alerts, POST
// /alerts/mortgage-rate's shared AlertResponse shape (routes/alerts.py,
// Task 8) -- current_value/threshold_pct/target_rate_pct/property_id are
// each null for exactly one of the two alert shapes, which is the one
// contract detail easy to get backwards on the frontend.
describe("AlertSchema", () => {
  it("parses a property-scoped price_change alert with a computed percent change", () => {
    const result = AlertSchema.safeParse({
      id: "alert-1",
      alert_type: "price_change",
      property_id: "prop-1",
      direction: "any",
      threshold_pct: "3.00",
      target_rate_pct: null,
      is_active: true,
      is_triggered: true,
      current_value: "4.20",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.current_value).toBe(4.2);
      expect(result.data.target_rate_pct).toBeNull();
    }
  });

  it("parses a user-scoped mortgage_rate alert with a null property_id", () => {
    const result = AlertSchema.safeParse({
      id: "alert-2",
      alert_type: "mortgage_rate",
      property_id: null,
      direction: "at_or_below",
      threshold_pct: null,
      target_rate_pct: "6.000",
      is_active: true,
      is_triggered: false,
      current_value: "6.500",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.property_id).toBeNull();
      expect(result.data.target_rate_pct).toBe(6.0);
    }
  });

  it("accepts a null current_value when no comparison data exists yet", () => {
    const result = AlertSchema.safeParse({
      id: "alert-3",
      alert_type: "rent_change",
      property_id: "prop-1",
      direction: "any",
      threshold_pct: "5.00",
      target_rate_pct: null,
      is_active: true,
      is_triggered: false,
      current_value: null,
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.current_value).toBeNull();
    }
  });
});

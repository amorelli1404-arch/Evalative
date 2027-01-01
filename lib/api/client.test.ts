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

import { afterEach, describe, expect, it, vi } from "vitest";
import {
  API_NOT_CONFIGURED_MESSAGE,
  AlertSchema,
  ApiError,
  InvestmentMetricsSchema,
  MarketIntelligenceSchema,
  describeConnectError,
  describeErrorResponse,
  describeRequestError,
  PortfolioSummarySchema,
  NotificationListSchema,
  SavedReportSchema,
  SavedReportSummarySchema,
  SharedReportSchema,
  canSaveReport,
  sharedReportPath,
  PropertySchema,
  deleteProperty,
  propertySyncState,
  SYNC_POLL_INTERVAL_MS,
  SYNC_POLL_MAX_MS,
  TIMEOUT_ERROR_NAME,
  describeLoadError,
  fetchWithTimeout,
  isSyncStalled,
  nextSyncPollInterval,
  shouldRetryRequest,
} from "./client";
import { notificationTarget } from "../notifications";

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

describe("shouldRetryRequest", () => {
  it("does not retry a 4xx response, which cannot fix itself", () => {
    expect(shouldRetryRequest(new ApiError(401, "no session"))).toBe(false);
    expect(shouldRetryRequest(new ApiError(404, "gone"))).toBe(false);
    expect(shouldRetryRequest(new ApiError(409, "no rent estimate yet"))).toBe(false);
    expect(shouldRetryRequest(new ApiError(499, "edge"))).toBe(false);
  });

  it("retries a 5xx response", () => {
    expect(shouldRetryRequest(new ApiError(500, "boom"))).toBe(true);
    expect(shouldRetryRequest(new ApiError(503, "down"))).toBe(true);
  });

  it("retries a network failure or any unknown error", () => {
    expect(shouldRetryRequest(new TypeError("Failed to fetch"))).toBe(true);
    expect(shouldRetryRequest("something odd")).toBe(true);
  });

  it("does not retry when the API address is not configured", () => {
    expect(shouldRetryRequest(new Error(API_NOT_CONFIGURED_MESSAGE))).toBe(false);
  });
});

describe("describeLoadError", () => {
  it("says the property was not found for a 404", () => {
    expect(describeLoadError(new ApiError(404, "{\"detail\":\"x\"}"))).toContain("could not be found");
  });

  it("asks the user to sign in again for a 401 or 403", () => {
    for (const [status, body] of [[401, ""], [403, ""], [403, "<html>blocked</html>"], [403, '{"detail":""}']] as const) {
      expect(describeLoadError(new ApiError(status, describeErrorResponse(status, body))), `${status} ${body}`).toBe("Your session could not be confirmed. Sign in again to load this property.");
    }
  });

  it("shows the service's own sentence for a 403, and still asks for a sign-in on a 401", () => {
    const refusal = "Test email addresses cannot be used here. Sign up with your own email address.";
    expect(describeLoadError(new ApiError(403, describeErrorResponse(403, JSON.stringify({ detail: refusal }))))).toBe(refusal);
    expect(describeLoadError(new ApiError(401, describeErrorResponse(401, JSON.stringify({ detail: refusal }))))).toContain("Sign in again");
  });

  it("never echoes the raw response body", () => {
    const message = describeLoadError(new ApiError(500, "<html>stack trace</html>"));
    expect(message).not.toContain("stack trace");
    expect(message).toContain("returned an error");
  });

  it("names a timeout as taking too long", () => {
    const timeout = new Error("timed out");
    timeout.name = TIMEOUT_ERROR_NAME;
    expect(describeLoadError(timeout)).toContain("took too long");
  });

  it("does not call a service that is not switched on unreachable", () => {
    const message = describeLoadError(new Error(API_NOT_CONFIGURED_MESSAGE));
    expect(message).toContain("not available yet");
    expect(message).not.toContain("could not be reached");
  });

  it("falls back to 'could not be reached' for a network failure or a non-error value", () => {
    expect(describeLoadError(new TypeError("Failed to fetch"))).toContain("could not be reached");
    expect(describeLoadError(undefined)).toContain("could not be reached");
  });
});

describe("nextSyncPollInterval", () => {
  it("polls at the sync interval while a sync is pending inside the window", () => {
    expect(nextSyncPollInterval("pending", 0)).toBe(SYNC_POLL_INTERVAL_MS);
    expect(nextSyncPollInterval("pending", SYNC_POLL_MAX_MS - 1)).toBe(SYNC_POLL_INTERVAL_MS);
  });

  it("stops once the sync has been pending for the whole window", () => {
    expect(nextSyncPollInterval("pending", SYNC_POLL_MAX_MS)).toBe(0);
    expect(nextSyncPollInterval("pending", SYNC_POLL_MAX_MS * 10)).toBe(0);
  });

  it("never polls a terminal status or a property that has not loaded", () => {
    expect(nextSyncPollInterval("synced", 0)).toBe(0);
    expect(nextSyncPollInterval("failed", 0)).toBe(0);
    expect(nextSyncPollInterval(undefined, 0)).toBe(0);
  });
});

describe("isSyncStalled", () => {
  it("is true only for a pending sync at or past the window", () => {
    expect(isSyncStalled("pending", SYNC_POLL_MAX_MS)).toBe(true);
    expect(isSyncStalled("pending", SYNC_POLL_MAX_MS - 1)).toBe(false);
    expect(isSyncStalled("synced", SYNC_POLL_MAX_MS)).toBe(false);
    expect(isSyncStalled(undefined, SYNC_POLL_MAX_MS)).toBe(false);
  });
});

describe("fetchWithTimeout", () => {
  /** A fetch that never answers, and rejects like the real one when its signal aborts. */
  function hangingFetch() {
    return vi.fn((_url: string, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      }),
    );
  }

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("returns the response when the backend answers in time", async () => {
    const response = { ok: true } as Response;
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(response)));

    const result = await fetchWithTimeout("https://api.test/x", {}, 1000);

    expect(result).toBe(response);
  });

  it("rejects with a TimeoutError when the backend never answers", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", hangingFetch());

    const pending = fetchWithTimeout("https://api.test/x", {}, 5000);
    const outcome = pending.then(() => null, (err: Error) => err);
    await vi.advanceTimersByTimeAsync(5000);
    const err = await outcome;

    expect(err?.name).toBe(TIMEOUT_ERROR_NAME);
    expect(err?.message).toContain("5 seconds");
  });

  it("passes a network failure through unchanged", async () => {
    const failure = new TypeError("Failed to fetch");
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(failure)));

    await expect(fetchWithTimeout("https://api.test/x", {}, 1000)).rejects.toBe(failure);
  });

  it("still honours the caller's own abort signal, and does not call it a timeout", async () => {
    vi.stubGlobal("fetch", hangingFetch());
    const caller = new AbortController();

    const pending = fetchWithTimeout("https://api.test/x", { signal: caller.signal }, 60000);
    const outcome = pending.then(() => null, (err: Error) => err);
    caller.abort();
    const err = await outcome;

    expect(err?.name).not.toBe(TIMEOUT_ERROR_NAME);
  });

  it("keeps the caller's method, headers and body", async () => {
    const fetchMock = vi.fn((_url: string, _init?: RequestInit) => Promise.resolve({ ok: true } as Response));
    vi.stubGlobal("fetch", fetchMock);

    await fetchWithTimeout("https://api.test/x", { method: "POST", body: "{}", headers: { A: "b" } }, 1000);

    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(init.method).toBe("POST");
    expect(init.body).toBe("{}");
    expect(init.headers).toEqual({ A: "b" });
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });
});

describe("describeErrorResponse", () => {
  it("uses the backend's own sentence for a refused request", () => {
    expect(describeErrorResponse(409, '{"detail":"No rent estimate yet."}')).toBe("No rent estimate yet.");
  });

  it("never shows a server error's body", () => {
    expect(describeErrorResponse(500, '{"detail":"psycopg2 traceback"}')).toBe("The property service had a problem. Try again in a moment.");
  });

  it("never sends somebody to buy a plan when the account is full", () => {
    const answer = describeErrorResponse(402, '{"detail":"Your current plan allows 1 property. Upgrade your subscription to add more."}');
    expect(answer).toBe("Your account already has all the properties it can look up. Remove one to add another, or save a property with its own figures.");
  });

  it("falls back to a plain sentence when the detail is a list or the body is not JSON", () => {
    expect(describeErrorResponse(422, '{"detail":[{"loc":["body"],"msg":"x"}]}')).toBe("Some of those details were not accepted. Check them and try again.");
    expect(describeErrorResponse(404, "<html>")).toBe("That could not be found. It may have been removed.");
  });
});

describe("describeRequestError", () => {
  it("keeps a worded API error and hides a raw network one", () => {
    expect(describeRequestError(new ApiError(409, "No rent estimate yet."))).toBe("No rent estimate yet.");
    expect(describeRequestError(new TypeError("Failed to fetch"))).toBe("The property service could not be reached. Try again.");
  });
});

describe("describeConnectError", () => {
  it("keeps the service's own sentence when it refused the address", () => {
    expect(describeConnectError(new ApiError(422, "Enter a 5-digit ZIP code."))).toBe("Enter a 5-digit ZIP code.");
  });

  it("says it is safe to ask again when the answer got lost, since the home may already be saved", () => {
    const timeout = new Error("The request timed out after 90 seconds.");
    timeout.name = TIMEOUT_ERROR_NAME;
    const lost = "The answer did not reach this page. Try again: the same address is never added twice.";
    expect(describeConnectError(timeout)).toBe(lost);
    expect(describeConnectError(new TypeError("Failed to fetch"))).toBe(lost);
  });

  it("does not suggest trying again when the service is not switched on", () => {
    expect(describeConnectError(new Error(API_NOT_CONFIGURED_MESSAGE))).toBe(API_NOT_CONFIGURED_MESSAGE);
  });
});

const PROPERTY_PAYLOAD = {
  id: "11111111-1111-1111-1111-111111111111",
  address_line1: "1 Sample St",
  city: "Austin",
  state: "TX",
  zip_code: "78704",
  data_sync_status: "synced",
  primary_goal: "renovation_evaluation",
  estimated_mortgage_balance: null,
  estimated_mortgage_rate: null,
  living_area_sqft: 1800,
  bedrooms: 3,
  bathrooms: "2.0",
  year_built: 1985,
};

describe("PropertySchema sync fields", () => {
  it("still accepts a property from a backend that does not send them", () => {
    const parsed = PropertySchema.parse(PROPERTY_PAYLOAD);
    expect(parsed.last_synced_at).toBeUndefined();
    expect(parsed.last_sync_error).toBeUndefined();
  });

  it("reads the type, the last sync time and the last error when sent", () => {
    const parsed = PropertySchema.parse({
      ...PROPERTY_PAYLOAD,
      property_type: "condo",
      last_synced_at: "2026-12-01T03:00:00Z",
      last_sync_error: "RentCast returned 503",
    });
    expect(parsed.property_type).toBe("Condo");
    expect(parsed.last_synced_at).toBe("2026-12-01T03:00:00Z");
    expect(parsed.last_sync_error).toBe("RentCast returned 503");
  });
});

describe("the type of a home", () => {
  const typeOf = (sent: Record<string, unknown>) => PropertySchema.parse({ ...PROPERTY_PAYLOAD, last_synced_at: "2026-12-01T03:00:00Z", ...sent }).property_type;

  it("is in words, the same ones the reader can choose for a home of their own", () => {
    expect(["single_family", "townhouse", "multi_family_2_4", "manufactured"].map((code) => typeOf({ property_type: code }))).toEqual([
      "Single-family home", "Townhouse", "Multi-family", "Manufactured home",
    ]);
  });

  it("is not known when the service has no word for it", () => {
    expect(typeOf({ property_type: "other" })).toBeNull();
    expect(typeOf({ property_type: "houseboat" })).toBeNull();
  });

  it("is not known for a home that never loaded, whatever its row says", () => {
    expect(typeOf({ property_type: "single_family", data_sync_status: "failed", last_synced_at: null })).toBeNull();
  });
});

describe("propertySyncState", () => {
  it("is pending until the first sync finishes", () => {
    expect(propertySyncState({ data_sync_status: "pending", last_sync_error: null })).toBe("pending");
  });

  it("is failed for a property that never synced", () => {
    expect(propertySyncState({ data_sync_status: "failed", last_sync_error: "no match" })).toBe("failed");
  });

  it("is synced when the latest refresh worked, or the backend does not say", () => {
    expect(propertySyncState({ data_sync_status: "synced", last_sync_error: null })).toBe("synced");
    expect(propertySyncState({ data_sync_status: "synced" })).toBe("synced");
  });

  it("keeps the figures but flags a refresh that failed after a good sync", () => {
    expect(propertySyncState({ data_sync_status: "synced", last_sync_error: "timeout" })).toBe("synced_refresh_failed");
  });
});

describe("deleteProperty", () => {
  it("refuses without a session instead of calling the backend", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    await expect(deleteProperty(async () => null, "abc")).rejects.toThrow();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});

describe("NotificationListSchema", () => {
  // The shape FastAPI sends: decimals arrive as strings.
  const PRICE = {
    id: "n1",
    kind: "price_change",
    property_id: "11111111-1111-1111-1111-111111111111",
    title: "Estimated value up 4.2%",
    body: "12 Oak Ave: the estimate moved from $650,000 to $677,300 (+4.2%) at the latest refresh. Your alert is set at 3%.",
    previous_value: "650000.000",
    current_value: "677300.000",
    change_pct: "4.200",
    created_at: "2026-12-21T06:30:00Z",
    read_at: null,
  };

  it("reads decimal strings as numbers", () => {
    const parsed = NotificationListSchema.parse({ unread_count: 1, notifications: [PRICE] });
    expect(parsed.notifications[0].current_value).toBe(677300);
    expect(parsed.notifications[0].change_pct).toBe(4.2);
  });

  it("keeps a rate notification's missing figures as null, not zero", () => {
    const rate = { ...PRICE, kind: "mortgage_rate", property_id: null, previous_value: null, change_pct: null, current_value: "5.900" };
    const parsed = NotificationListSchema.parse({ unread_count: 0, notifications: [rate] });
    expect(parsed.notifications[0].previous_value).toBeNull();
    expect(parsed.notifications[0].change_pct).toBeNull();
    expect(parsed.notifications[0].property_id).toBeNull();
  });

  it("keeps the whole list when a kind is unknown or an event has no figures, with or without what it opens", () => {
    expect(NotificationListSchema.parse({ unread_count: 0, notifications: [] }).notifications).toEqual([]);
    const event = { ...PRICE, id: "n2", kind: "weather", property_id: null, previous_value: null, current_value: null, change_pct: null, target_view: "listings", target_id: "l1" };
    const { notifications } = NotificationListSchema.parse({ unread_count: 2, notifications: [PRICE, event] });
    expect(notifications.map((item) => notificationTarget(item, () => true))).toEqual([
      { view: "valuation", propertyId: PRICE.property_id, itemId: null, actionLabel: "See the valuation" },
      { view: "listings", propertyId: null, itemId: "l1", actionLabel: "Open Listings" },
    ]);
    expect(notifications[1].current_value).toBeNull();
  });
});

describe("saved reports", () => {
  const SUMMARY = {
    id: "r1",
    property_id: "11111111-1111-1111-1111-111111111111",
    title: "Listing pitch",
    notes: "Seller wants 680k.",
    branding: { agency_name: "Oak Realty", contact_name: null, phone: "512-555-0100", email: null, website: null, license_number: null },
    is_shared: false,
    share_token: null,
    shared_at: null,
    created_at: "2026-12-21T19:00:00Z",
    updated_at: "2026-12-21T19:00:00Z",
  };
  const DOCUMENT = { title: "1 Test St", isDemo: false, generatedOn: "Dec 21, 2026", sections: [{ id: "verdict", title: "Verdict" }] };

  it("reads a summary, with or without branding or a property", () => {
    expect(SavedReportSummarySchema.parse(SUMMARY).branding?.agency_name).toBe("Oak Realty");
    const bare = SavedReportSummarySchema.parse({ ...SUMMARY, branding: null, property_id: null });
    expect(bare.branding).toBeNull();
    expect(bare.property_id).toBeNull();
  });

  it("keeps every field of the stored document, not only the ones it checks", () => {
    const parsed = SavedReportSchema.parse({ ...SUMMARY, document: DOCUMENT });
    expect(parsed.document.generatedOn).toBe("Dec 21, 2026");
    expect(parsed.document.sections).toHaveLength(1);
  });

  it("rejects a stored document with no sections list", () => {
    expect(SavedReportSchema.safeParse({ ...SUMMARY, document: { title: "x", isDemo: false } }).success).toBe(false);
  });

  it("reads the public view, which has no notes or ids", () => {
    const shared = SharedReportSchema.parse({
      title: "Listing pitch", document: DOCUMENT, branding: null,
      created_at: "2026-12-21T19:00:00Z", shared_at: "2026-12-21T19:05:00Z",
    });
    expect(Object.keys(shared).sort()).toEqual(["branding", "created_at", "document", "shared_at", "title"]);
  });

  it("only offers saving for a real, connected property", () => {
    expect(canSaveReport({ isDemo: false }, "11111111-1111-1111-1111-111111111111")).toBe(true);
    expect(canSaveReport({ isDemo: true }, "11111111-1111-1111-1111-111111111111")).toBe(false);
    expect(canSaveReport({ isDemo: false }, null)).toBe(false);
    expect(canSaveReport({ isDemo: false }, "")).toBe(false);
  });

  it("builds the address of a shared report on this site", () => {
    expect(sharedReportPath("abc_DEF-123")).toBe("/r/abc_DEF-123");
  });
});

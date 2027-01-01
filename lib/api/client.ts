/**
 * lib/api/client.ts
 *
 * Thin typed wrapper around the real evalative-backend FastAPI service
 * (NEXT_PUBLIC_API_BASE_URL, see routes/properties.py there). Every
 * response is validated with zod at this boundary -- per
 * rules/ecc/typescript/coding-style.md's "Input Validation" and
 * rules/ecc/react/patterns.md's data-fetching guidance -- so a backend
 * contract change fails loudly here instead of silently rendering
 * `undefined` deep in a dashboard component.
 *
 * Every call takes `getToken`, a Clerk `getToken` function (from
 * `useAuth()` client-side, or `auth()` server-side) -- the backend's
 * ClerkAuthMiddleware requires a real `Authorization: Bearer <session_jwt>`
 * on every request (auth/clerk_middleware.py), so there is no anonymous
 * path here to accidentally fall back to.
 */

import { z } from "zod";
import type { PROPERTY_TYPE_OPTIONS } from "../propertyFacts";
import type { ReportDocument } from "../reportDocument";
import { API_BASE_URL } from "./config";

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "ApiError";
  }
}

export type GetToken = () => Promise<string | null>;

/** Thrown when NEXT_PUBLIC_API_BASE_URL is not set. Worded for the user, who may see it. */
export const API_NOT_CONFIGURED_MESSAGE = "Live property data is not switched on yet.";
const NO_SESSION_MESSAGE = "Your session has ended. Sign in again.";
/** For a 401 or 403 that came without a sentence of its own. */
const SESSION_UNCONFIRMED_MESSAGE = "Your session could not be confirmed. Sign in again.";
const ACCOUNT_IS_FULL_MESSAGE = "Your account already has all the properties it can look up. Remove one to add another, or save a property with its own figures.";
const UNEXPECTED_RESPONSE_MESSAGE = "The property service sent an answer this page could not read.";

/** How long one request may wait for the backend to answer before it is abandoned. */
export const REQUEST_TIMEOUT_MS = 15000;
/** Writes get longer: giving up early on one the server accepted invites a duplicate. */
export const WRITE_TIMEOUT_MS = 90000;
export const TIMEOUT_ERROR_NAME = "TimeoutError";

/**
 * fetch that gives up after `timeoutMs` instead of hanging on an unreachable
 * backend. A caller's own `init.signal` still aborts the request as before;
 * only the timeout is reported as a TimeoutError.
 */
export async function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs: number = REQUEST_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const upstream = init.signal ?? null;
  const forwardAbort = () => controller.abort();
  if (upstream?.aborted) controller.abort();
  upstream?.addEventListener("abort", forwardAbort);
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (!timedOut) throw err;
    const timeoutError = new Error(`The request timed out after ${Math.round(timeoutMs / 1000)} seconds.`);
    timeoutError.name = TIMEOUT_ERROR_NAME;
    throw timeoutError;
  } finally {
    clearTimeout(timer);
    upstream?.removeEventListener("abort", forwardAbort);
  }
}

/** The backend's own sentence when it sent one for a 4xx, otherwise a plain one. Never a raw response body. */
export function describeErrorResponse(status: number, body: string): string {
  if (status >= SERVER_ERROR_MIN) return "The property service had a problem. Try again in a moment.";
  // The service's own sentence says to buy a bigger plan, and plans are not on sale.
  if (status === STATUS_PLAN_IS_FULL) return ACCOUNT_IS_FULL_MESSAGE;
  try {
    const parsed: unknown = JSON.parse(body);
    if (typeof parsed === "object" && parsed !== null && "detail" in parsed && typeof parsed.detail === "string" && parsed.detail) return parsed.detail;
  } catch {
    // Not JSON: described by its status below.
  }
  if (status === STATUS_UNAUTHORISED || status === STATUS_FORBIDDEN) return SESSION_UNCONFIRMED_MESSAGE;
  if (status === STATUS_NOT_FOUND) return "That could not be found. It may have been removed.";
  if (status === STATUS_UNPROCESSABLE) return "Some of those details were not accepted. Check them and try again.";
  return "That request was not accepted.";
}

/** A plain sentence for any failed request, for showing beside the control that made it. */
export function describeRequestError(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error && err.name === TIMEOUT_ERROR_NAME) return "The property service took too long to answer. Try again.";
  if (err instanceof Error && (err.message === API_NOT_CONFIGURED_MESSAGE || err.message === UNEXPECTED_RESPONSE_MESSAGE)) return err.message;
  return "The property service could not be reached. Try again.";
}

/**
 * Why adding a home did not work. When the answer got lost, the home may
 * already be saved and its figures on the way. Sending the address again is
 * safe: the service answers with the home it already has.
 */
export function describeConnectError(err: unknown): string {
  const isRefusal = err instanceof ApiError;
  const isKnown = err instanceof Error && (err.message === API_NOT_CONFIGURED_MESSAGE || err.message === UNEXPECTED_RESPONSE_MESSAGE);
  if (isRefusal || isKnown) return describeRequestError(err);
  return "The answer did not reach this page. Try again: the same address is never added twice.";
}

const CLIENT_ERROR_MIN = 400;
const SERVER_ERROR_MIN = 500;
const STATUS_UNAUTHORISED = 401;
const STATUS_PLAN_IS_FULL = 402;
const STATUS_FORBIDDEN = 403;
const STATUS_NOT_FOUND = 404;
const STATUS_UNPROCESSABLE = 422;

/**
 * Whether asking again could succeed. A 4xx (no session, not found, the
 * expected 409) and a missing API address cannot fix themselves, so they are
 * not retried; network failures, timeouts and 5xx are.
 */
export function shouldRetryRequest(err: unknown): boolean {
  if (err instanceof ApiError) return !(err.status >= CLIENT_ERROR_MIN && err.status < SERVER_ERROR_MIN);
  if (err instanceof Error && err.message === API_NOT_CONFIGURED_MESSAGE) return false;
  return true;
}

/** A plain sentence for why a connected property could not be loaded. Never echoes a raw response body. */
export function describeLoadError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === STATUS_NOT_FOUND) return "This property could not be found. It may have been removed.";
    // A 403 with a sentence of its own says why this person is refused, and signing in again would not change it.
    if (err.status === STATUS_FORBIDDEN && err.message && err.message !== SESSION_UNCONFIRMED_MESSAGE) return err.message;
    if (err.status === STATUS_UNAUTHORISED || err.status === STATUS_FORBIDDEN) return "Your session could not be confirmed. Sign in again to load this property.";
    return "The property service returned an error, so this property could not be loaded.";
  }
  if (err instanceof Error && err.message === API_NOT_CONFIGURED_MESSAGE) return "Properties saved to an account are not available yet, so this one could not be loaded.";
  if (err instanceof Error && err.name === TIMEOUT_ERROR_NAME) return "The property service took too long to answer, so this property could not be loaded.";
  return "The property service could not be reached, so this property could not be loaded.";
}

/** How often a property is re-read while its first sync is in flight. */
export const SYNC_POLL_INTERVAL_MS = 4000;
/** After this long on "pending" the poll stops and the workspace says the sync is taking longer than usual. */
export const SYNC_POLL_MAX_MS = 180000;

/** True once a sync has been pending for the whole polling window. */
export function isSyncStalled(status: string | undefined, elapsedMs: number): boolean {
  return status === "pending" && elapsedMs >= SYNC_POLL_MAX_MS;
}

/** The delay before the next sync poll, or 0 to stop: only a pending sync inside the window is polled. */
export function nextSyncPollInterval(status: string | undefined, elapsedMs: number): number {
  if (status !== "pending" || isSyncStalled(status, elapsedMs)) return 0;
  return SYNC_POLL_INTERVAL_MS;
}

/** Every signed-in request. The other files in lib/api use it too. */
export async function request<T>(
  getToken: GetToken,
  path: string,
  schema: z.ZodType<T>,
  init?: RequestInit,
): Promise<T> {
  if (!API_BASE_URL) {
    throw new Error(API_NOT_CONFIGURED_MESSAGE);
  }

  const token = await getToken();
  if (!token) {
    throw new ApiError(401, NO_SESSION_MESSAGE);
  }

  const response = await fetchWithTimeout(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      ...init?.headers,
      Authorization: `Bearer ${token}`,
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
    },
  }, init?.method && init.method !== "GET" ? WRITE_TIMEOUT_MS : REQUEST_TIMEOUT_MS);

  if (!response.ok) {
    const body = await response.text();
    throw new ApiError(response.status, describeErrorResponse(response.status, body));
  }

  const json = await response.json();
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    console.error(`Response from ${path} did not match the expected shape`, parsed.error);
    throw new Error(UNEXPECTED_RESPONSE_MESSAGE);
  }
  return parsed.data;
}

export const DataSyncStatusSchema = z.enum(["pending", "synced", "failed"]);

/** The backend's codes (schema/002_properties.sql) in the words the reader can choose for a home of their own. */
const PROPERTY_TYPE_LABEL: Readonly<Record<string, (typeof PROPERTY_TYPE_OPTIONS)[number]>> = {
  single_family: "Single-family home",
  condo: "Condo",
  townhouse: "Townhouse",
  multi_family_2_4: "Multi-family",
  manufactured: "Manufactured home",
};

/** A home that never loaded has the type its row starts with, which says nothing about the home. */
function propertyTypeLabel(property: Property): string | null | undefined {
  if (property.property_type === undefined) return undefined;
  if (!property.property_type || !property.last_synced_at) return null;
  return PROPERTY_TYPE_LABEL[property.property_type] ?? null;
}

const PropertyPayloadSchema = z.object({
  id: z.string(),
  address_line1: z.string(),
  city: z.string(),
  state: z.string(),
  zip_code: z.string(),
  data_sync_status: DataSyncStatusSchema,
  primary_goal: z.string(),
  // Self-reported, not Plaid-verified -- see routes/properties.py's
  // UpdateMortgageInfoBody. null until the user has entered it via
  // updateMortgageInfo below (every property starts this way).
  estimated_mortgage_balance: z.coerce.number().nullable(),
  estimated_mortgage_rate: z.coerce.number().nullable(),
  // Real synced square footage (routes/properties.py's PropertyResponse) --
  // null until the first data sync completes.
  living_area_sqft: z.number().nullable(),
  // Subject property's own characteristics, synced from RentCast alongside
  // living_area_sqft -- null until the first data sync completes.
  bedrooms: z.number().nullable(),
  bathrooms: z.coerce.number().nullable(),
  year_built: z.number().nullable(),
  // Optional: sent by backends from 2026-12-21 on; absent on older ones.
  // A code when it arrives, and words (or null) from then on: see below.
  property_type: z.string().nullable().optional(),
  // When the figures were last refreshed, and why the latest attempt failed.
  // A property that has synced before stays "synced" with its last good
  // figures when a later refresh fails; last_sync_error is how to tell.
  last_synced_at: z.string().nullable().optional(),
  last_sync_error: z.string().nullable().optional(),
  // False for a home that belongs to the account's agency.
  is_only_yours: z.boolean().optional(),
  // The member of the agency who looks after it; null for nobody. Absent on backends from before 2026-12-29.
  assigned_to: z.string().nullable().optional(),
  // Where the lookup placed the home; null for one that was not placed.
  latitude: z.coerce.number().nullable().optional(),
  longitude: z.coerce.number().nullable().optional(),
});
export type Property = z.infer<typeof PropertyPayloadSchema>;
export const PropertySchema = PropertyPayloadSchema.transform((property): Property => ({ ...property, property_type: propertyTypeLabel(property) }));

/**
 * What to show for a property's data:
 *   "pending"                keep polling
 *   "failed"                 never synced; offer "Sync again"
 *   "synced"                 current figures
 *   "synced_refresh_failed"  last good figures, with a note that the latest
 *                            refresh did not work (dated by last_synced_at)
 */
export type PropertySyncState = "pending" | "failed" | "synced" | "synced_refresh_failed";

export function propertySyncState(property: Pick<Property, "data_sync_status" | "last_sync_error">): PropertySyncState {
  if (property.data_sync_status === "failed") return "failed";
  if (property.data_sync_status === "synced") {
    return property.last_sync_error ? "synced_refresh_failed" : "synced";
  }
  return "pending";
}

export const ComparableSaleSchema = z.object({
  formatted_address: z.string(),
  listing_price: z.coerce.number().nullable(),
  distance_miles: z.coerce.number().nullable(),
  square_footage: z.number().nullable(),
  bedrooms: z.number().nullable(),
  bathrooms: z.coerce.number().nullable(),
  days_on_market: z.number().nullable(),
  listed_date: z.string().nullable(),
  correlation: z.coerce.number().nullable(),
  // Real RentCast coordinates (schema/013_comparable_geo.sql) -- null for
  // any comp RentCast didn't return coordinates for, never guessed.
  latitude: z.coerce.number().nullable(),
  longitude: z.coerce.number().nullable(),
});
export type ComparableSale = z.infer<typeof ComparableSaleSchema>;

export const MortgageRateSnapshotSchema = z.object({
  rate_type: z.string(),
  current_rate_percent: z.coerce.number().nullable(),
  current_as_of: z.string().nullable(),
  rate_30_days_ago_percent: z.coerce.number().nullable(),
  change_30_days_percent: z.coerce.number().nullable(),
});
export type MortgageRateSnapshot = z.infer<typeof MortgageRateSnapshotSchema>;

export const MarketVelocitySchema = z.object({
  median_days_on_market: z.number().nullable(),
  comp_count: z.number(),
  estimated_inventory_level: z.enum(["low", "medium", "high"]).nullable(),
});
export type MarketVelocity = z.infer<typeof MarketVelocitySchema>;

// Mirrors models/evaluation_schema.py's FormattedCard -- the AI-formatted
// (or, when the AI layer is unavailable/unconfigured, deterministic
// fallback-template) summary of a real evaluations.py result. Every
// numeric substring in these four text fields is validated server-side
// against the EvaluationOutput that produced it.
export const FormattedCardSchema = z.object({
  verdict_line: z.string(),
  number_line: z.string(),
  reason_text: z.string(),
  next_step: z.string(),
});

export const EvaluationResponseSchema = z.object({
  evaluation_id: z.string(),
  scenario_type: z.enum(["renovation_roi", "sell_vs_rent", "rent_vs_buy", "refinance"]),
  verdict: z.string(),
  confidence_score: z.coerce.number(),
  roi_percent: z.coerce.number().nullable(),
  cost_estimate: z.coerce.number().nullable(),
  value_added: z.coerce.number().nullable(),
  key_driver: z.string(),
  data_freshness_days: z.number(),
  breakeven_years: z.coerce.number().nullable(),
  projected_value_at_holding_period: z.coerce.number().nullable(),
  calculation_version: z.string(),
  card: FormattedCardSchema,
});
export type EvaluationResponse = z.infer<typeof EvaluationResponseSchema>;

// Mirrors routes/evaluations.py's RunEvaluationBody. property_snapshot and
// market_context are always loaded server-side from real data (the
// property's real AVM value, real FHFA/market-rate history) -- these are
// the only fields a user can actually override; there is no "purchase
// price" or "home value" override because the engine never trusts a
// client-supplied value for that.
export interface RunEvaluationInput {
  scenario_type: "renovation_roi" | "sell_vs_rent" | "rent_vs_buy" | "refinance";
  renovation_category?: string;
  renovation_budget_override?: number;
  assumed_monthly_rent_override?: number;
  holding_period_years_override?: number;
}

export const PropertyMarketDataSchema = z.object({
  current_avm_value: z.coerce.number().nullable(),
  current_avm_confidence: z.coerce.number().nullable(),
  current_avm_as_of: z.string().nullable(),
  // RentCast's own priceRangeLow/priceRangeHigh (scaled server-side for any
  // condition adjustment). Both null whenever RentCast returned no range --
  // render "range unavailable", never compute one on the client.
  current_avm_value_low: z.coerce.number().nullable(),
  current_avm_value_high: z.coerce.number().nullable(),
  // Subject property's own coordinates, for centering the Market
  // Intelligence tab's comparable-sales map (schema/013_comparable_geo.sql).
  subject_latitude: z.coerce.number().nullable(),
  subject_longitude: z.coerce.number().nullable(),
  comparables: z.array(ComparableSaleSchema),
  mortgage_rate: MortgageRateSnapshotSchema,
  market_velocity: MarketVelocitySchema,
});
export type PropertyMarketData = z.infer<typeof PropertyMarketDataSchema>;

// Mirrors routes/investment_metrics.py's InvestmentMetricsResponse. Every
// figure here comes from real synced data (current_avm_value, the real
// RentCast rent estimate, today's real mortgage rate) server-side -- the
// endpoint itself refuses (409) rather than fabricate when either the AVM
// sync or the rent-estimate sync hasn't completed yet, which this schema
// deliberately does NOT model as nullable fields, since that refusal
// surfaces as an ApiError the caller must handle, not a partial response.
export const InvestmentMetricsSchema = z.object({
  gross_rental_yield_pct: z.coerce.number(),
  net_rental_yield_pct: z.coerce.number(),
  cap_rate_pct: z.coerce.number(),
  annual_operating_expenses: z.coerce.number(),
  noi_annual: z.coerce.number(),
  annual_debt_service: z.coerce.number(),
  annual_cash_flow: z.coerce.number(),
  dscr: z.coerce.number().nullable(),
  total_cash_invested: z.coerce.number(),
  cash_on_cash_return_pct: z.coerce.number(),
  equity_buildup_holding_period: z.coerce.number(),
  total_return_pct: z.coerce.number(),
  irr_pct: z.coerce.number().nullable(),
  holding_period_years: z.number(),
  current_value_used: z.coerce.number(),
  monthly_rent_used: z.coerce.number(),
  mortgage_rate_used_pct: z.coerce.number(),
  down_payment_pct_used: z.coerce.number(),
  rent_estimate_confidence: z.coerce.number().nullable(),
  rent_estimate_as_of: z.string().nullable(),
});
export type InvestmentMetrics = z.infer<typeof InvestmentMetricsSchema>;

// Mirrors routes/market_intelligence.py's MarketIntelligenceResponse (Task 5).
// Deliberately separate from PropertyMarketDataSchema above -- this covers
// the real data no other endpoint exposes yet (rental comparables, a
// state-level FHFA price trend, a rental-estimate trend), while
// PropertyMarketDataSchema keeps sale comparables, subject coordinates and
// market_velocity. The Market Intelligence tab reads both.
export const RentalComparableSchema = z.object({
  formatted_address: z.string(),
  listing_rent: z.coerce.number().nullable(),
  distance_miles: z.coerce.number().nullable(),
  square_footage: z.number().nullable(),
  bedrooms: z.number().nullable(),
  bathrooms: z.coerce.number().nullable(),
  days_on_market: z.number().nullable(),
  listed_date: z.string().nullable(),
  correlation: z.coerce.number().nullable(),
  latitude: z.coerce.number().nullable(),
  longitude: z.coerce.number().nullable(),
});
export type RentalComparable = z.infer<typeof RentalComparableSchema>;

export const PriceTrendPointSchema = z.object({
  quarter_end: z.string(),
  index_value: z.coerce.number(),
});

// FHFA's House Price Index is unitless -- only meaningful as a ratio within
// the SAME state. This is a STATE-level trend, not specific to this
// property's neighborhood; render it labeled as such.
export const PriceTrendSchema = z.object({
  state: z.string(),
  points: z.array(PriceTrendPointSchema),
  source: z.string(),
  has_sufficient_history: z.boolean(),
});
export type PriceTrend = z.infer<typeof PriceTrendSchema>;

export const RentalTrendPointSchema = z.object({
  recorded_at: z.string(),
  monthly_rent: z.coerce.number(),
});

// Sparse by design (rent_estimate_history starts empty for every existing
// property) -- has_sufficient_history is false below 2 points. Render an
// honest "not enough history yet" state rather than a 1-point "trend".
export const RentalTrendSchema = z.object({
  points: z.array(RentalTrendPointSchema),
  has_sufficient_history: z.boolean(),
});
export type RentalTrend = z.infer<typeof RentalTrendSchema>;

export const MarketIntelligenceSchema = z.object({
  rental_comparables: z.array(RentalComparableSchema),
  price_trend: PriceTrendSchema,
  rental_trend: RentalTrendSchema,
});
export type MarketIntelligence = z.infer<typeof MarketIntelligenceSchema>;

export interface CreatePropertyInput {
  address_line1: string;
  address_line2?: string;
  city: string;
  state: string;
  zip_code: string;
}

// Mirrors routes/properties.py's UpdateConditionSurveyBody -- every field
// is optional there (COALESCE'd against the existing row), so a partial
// answer set (e.g. the user skips a question) is a valid request.
export interface ConditionSurveyInput {
  kitchen_condition?: string | null;
  bathroom_condition?: string | null;
  roof_age_years?: number | null;
  hvac_age_years?: number | null;
  occupancy_type?: string | null;
  primary_goal?: string | null;
}

// Mirrors routes/properties.py's UpdateMortgageInfoBody -- both fields are
// required there (unlike the condition survey's all-optional COALESCE
// pattern), since a refinance evaluation needs both to be meaningful.
export interface MortgageInfoInput {
  estimated_mortgage_balance: number;
  estimated_mortgage_rate: number;
}

export function listProperties(getToken: GetToken): Promise<Property[]> {
  return request(getToken, "/properties", z.array(PropertySchema));
}

export function getProperty(getToken: GetToken, propertyId: string): Promise<Property> {
  return request(getToken, `/properties/${propertyId}`, PropertySchema);
}

export function createProperty(getToken: GetToken, input: CreatePropertyInput): Promise<Property> {
  return request(getToken, "/properties", PropertySchema, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function getPropertyMarketData(getToken: GetToken, propertyId: string): Promise<PropertyMarketData> {
  return request(getToken, `/properties/${propertyId}/market-data`, PropertyMarketDataSchema);
}

export function getInvestmentMetrics(
  getToken: GetToken,
  propertyId: string,
  downPaymentPct?: number,
): Promise<InvestmentMetrics> {
  const query = downPaymentPct !== undefined ? `?down_payment_pct=${downPaymentPct}` : "";
  return request(getToken, `/properties/${propertyId}/investment-metrics${query}`, InvestmentMetricsSchema);
}

export function getMarketIntelligence(getToken: GetToken, propertyId: string): Promise<MarketIntelligence> {
  return request(getToken, `/properties/${propertyId}/market-intelligence`, MarketIntelligenceSchema);
}

// Mirrors routes/valuation_report.py's ValuationReportResponse (backend
// branch feat/free-public-data-sources). Free public datasets: Census
// Geocoder, FEMA flood zones, FHFA price indexes, Realtor.com ZIP market
// data, BLS construction costs, Census ACS and Freddie Mac PMMS. Every
// section is null (or an empty list) when its source has no data -- the
// backend never fills a gap with sample numbers, and neither does the UI.
const num = z.coerce.number();
const numOrNull = z.coerce.number().nullable();

const TrendSeriesSchema = z.object({
  geography: z.string(),
  points: z.array(z.object({ period_end: z.string(), index_value: num })),
  yoy_change_pct: numOrNull,
  annualized_5yr_pct: numOrNull,
});
export type TrendSeries = z.infer<typeof TrendSeriesSchema>;

export const ValuationReportSchema = z.object({
  location: z.object({
    census_tract_geoid: z.string().nullable(),
    county_fips: z.string().nullable(),
    metro_code: z.string().nullable(),
    metro_name: z.string().nullable(),
    latitude: numOrNull,
    longitude: numOrNull,
  }),
  flood: z.object({
    lookup_status: z.string().nullable(),
    zone: z.string().nullable(),
    zone_subtype: z.string().nullable(),
    in_special_flood_hazard_area: z.boolean().nullable(),
    base_flood_elevation_ft: numOrNull,
    flood_insurance_likely_required: z.boolean().nullable(),
    /** The day the flood map was read. Older backends do not send it. */
    location_enriched_at: z.string().nullish(),
  }),
  price_trend: z.object({
    neighborhood: TrendSeriesSchema.nullable(),
    metro: TrendSeriesSchema.nullable(),
    attribution: z.string(),
  }),
  market_conditions: z
    .object({
      zip_code: z.string(),
      as_of_month: z.string(),
      median_listing_price: numOrNull,
      median_listing_price_yoy_pct: numOrNull,
      median_listing_price_per_sqft: numOrNull,
      active_listing_count: numOrNull,
      active_listing_count_yoy_pct: numOrNull,
      median_days_on_market: numOrNull,
      median_days_on_market_yoy_pct: numOrNull,
      price_reduced_share: numOrNull,
      pending_ratio: numOrNull,
      low_sample_warning: z.boolean(),
      conditions_label: z.string().nullable(),
      conditions_signals: z.array(z.string()),
      history: z.array(
        z.object({
          month: z.string(),
          median_listing_price: numOrNull,
          median_days_on_market: numOrNull,
          active_listing_count: numOrNull,
        }),
      ),
      attribution: z.string(),
    })
    .nullable(),
  neighborhood: z
    .object({
      acs_year: num,
      median_home_value: numOrNull,
      median_household_income: numOrNull,
      median_real_estate_taxes: numOrNull,
      median_gross_rent: numOrNull,
      owner_occupied_share: numOrNull,
      effective_tax_rate_pct: numOrNull,
      estimated_annual_property_tax: numOrNull,
      attribution: z.string(),
    })
    .nullable(),
  construction_costs: z
    .object({
      cost_multiplier_vs_2024: num,
      materials_as_of: z.string(),
      labor_as_of: z.string(),
      attribution: z.string(),
    })
    .nullable(),
  mortgage_rates: z
    .object({
      points: z.array(z.object({ week_ending: z.string(), rate_percent: num })),
      current_rate_percent: num,
      change_52w_pct_points: numOrNull,
      attribution: z.string(),
    })
    .nullable(),
  sales_comparison: z.object({
    comparables: z.array(
      z.object({
        address: z.string(),
        asking_price: num,
        time_adjustment: num,
        living_area_adjustment: num,
        bedroom_adjustment: num,
        bathroom_adjustment: num,
        adjusted_price: num,
        net_adjustment_pct: num,
        gross_adjustment_pct: num,
        within_adjustment_guidelines: z.boolean(),
        weight: num,
        distance_miles: numOrNull,
        listed_date: z.string().nullable(),
      }),
    ),
    indicated_value: numOrNull,
    indicated_value_low: numOrNull,
    indicated_value_high: numOrNull,
    avm_value: numOrNull,
    reconciled_value: numOrNull,
    comp_weight_in_reconciliation: num,
    time_adjustment_source: z.string().nullable(),
    basis: z.string(),
  }),
});
export type ValuationReport = z.infer<typeof ValuationReportSchema>;
export type MarketConditions = NonNullable<ValuationReport["market_conditions"]>;
export type NeighborhoodStats = NonNullable<ValuationReport["neighborhood"]>;
export type MortgageRateHistory = NonNullable<ValuationReport["mortgage_rates"]>;

export function getValuationReport(getToken: GetToken, propertyId: string): Promise<ValuationReport> {
  return request(getToken, `/properties/${propertyId}/valuation-report`, ValuationReportSchema);
}

// Mirrors routes/portfolio.py's PortfolioSummaryResponse (Task 6). Every
// total_* field is null (never a fabricated $0) when none of the caller's
// properties had the underlying data; the paired *_property_count field
// says how many properties actually contributed to that total.
export const PortfolioPropertySchema = z.object({
  property_id: z.string(),
  address_line1: z.string(),
  city: z.string(),
  state: z.string(),
  zip_code: z.string(),
  portfolio_group: z.string().nullable(),
  data_sync_status: DataSyncStatusSchema,
  current_value: z.coerce.number().nullable(),
  mortgage_balance: z.coerce.number().nullable(),
  estimated_equity: z.coerce.number().nullable(),
  monthly_rent: z.coerce.number().nullable(),
  monthly_mortgage_payment: z.coerce.number().nullable(),
  monthly_net_cash_flow: z.coerce.number().nullable(),
  gross_rental_yield_pct: z.coerce.number().nullable(),
});
export type PortfolioProperty = z.infer<typeof PortfolioPropertySchema>;

export const PortfolioSummarySchema = z.object({
  properties: z.array(PortfolioPropertySchema),
  total_portfolio_value: z.coerce.number().nullable(),
  total_portfolio_value_property_count: z.number(),
  total_mortgage_balance: z.coerce.number().nullable(),
  total_mortgage_balance_property_count: z.number(),
  total_estimated_equity: z.coerce.number().nullable(),
  total_estimated_equity_property_count: z.number(),
  total_monthly_rental_income: z.coerce.number().nullable(),
  total_monthly_rental_income_property_count: z.number(),
  total_monthly_net_cash_flow: z.coerce.number().nullable(),
  total_monthly_net_cash_flow_property_count: z.number(),
});
export type PortfolioSummary = z.infer<typeof PortfolioSummarySchema>;

export function getPortfolio(getToken: GetToken): Promise<PortfolioSummary> {
  return request(getToken, "/portfolio", PortfolioSummarySchema);
}

export function updatePortfolioGroup(
  getToken: GetToken,
  propertyId: string,
  portfolioGroup: string | null,
): Promise<PortfolioProperty> {
  return request(getToken, `/properties/${propertyId}/portfolio-group`, PortfolioPropertySchema, {
    method: "PATCH",
    body: JSON.stringify({ portfolio_group: portfolioGroup }),
  });
}

export function runEvaluation(
  getToken: GetToken,
  propertyId: string,
  input: RunEvaluationInput,
): Promise<EvaluationResponse> {
  return request(getToken, `/properties/${propertyId}/evaluations`, EvaluationResponseSchema, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateConditionSurvey(
  getToken: GetToken,
  propertyId: string,
  input: ConditionSurveyInput,
): Promise<Property> {
  return request(getToken, `/properties/${propertyId}/condition-survey`, PropertySchema, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

// Mirrors routes/properties.py's DecisionJournalEntryResponse --
// schema/004_decision_journal.sql's retention-engine record of every real
// evaluation verdict ever shown. reconciliation_status stays "pending"
// forever right now: the scheduled reconciliation job described in that
// schema file hasn't been built yet, so actual_outcome_summary and
// variance_from_prediction_pct are always null in practice today, not a
// bug -- the UI should render them only when present.
export const DecisionJournalEntrySchema = z.object({
  id: z.string(),
  scenario_type: z.enum(["renovation_roi", "sell_vs_rent", "rent_vs_buy", "refinance"]),
  verdict_shown: z.string(),
  card_verdict_line: z.string(),
  card_number_line: z.string(),
  card_reason_text: z.string(),
  card_next_step: z.string(),
  roi_percent_at_time: z.coerce.number().nullable(),
  confidence_score_at_time: z.coerce.number().nullable(),
  home_value_at_time: z.coerce.number().nullable(),
  shown_at: z.string(),
  reconciliation_status: z.enum(["pending", "reconciled", "insufficient_data", "user_dismissed"]),
  actual_outcome_summary: z.string().nullable(),
  variance_from_prediction_pct: z.coerce.number().nullable(),
  reconciled_at: z.string().nullable(),
});
export type DecisionJournalEntry = z.infer<typeof DecisionJournalEntrySchema>;

export function getDecisionJournal(getToken: GetToken, propertyId: string): Promise<DecisionJournalEntry[]> {
  return request(getToken, `/properties/${propertyId}/decision-journal`, z.array(DecisionJournalEntrySchema));
}

// Returns raw PDF bytes, not JSON -- routes/properties.py's report.pdf
// route (core/report_builder.py renders it). Deliberately NOT routed
// through request<T>() above since there's no JSON schema to validate
// here; the caller is responsible for turning the Blob into a download.
export async function getDecisionJournalReportPdf(getToken: GetToken, propertyId: string): Promise<Blob> {
  if (!API_BASE_URL) {
    throw new Error(API_NOT_CONFIGURED_MESSAGE);
  }
  const token = await getToken();
  if (!token) {
    throw new ApiError(401, NO_SESSION_MESSAGE);
  }
  const response = await fetch(`${API_BASE_URL}/properties/${propertyId}/decision-journal/report.pdf`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const body = await response.text();
    throw new ApiError(response.status, describeErrorResponse(response.status, body));
  }
  return response.blob();
}

// Mirrors routes/alerts.py's AlertResponse (Task 8). Deliberately
// pull-based -- is_triggered/current_value are computed live by the
// backend on every GET /alerts call against already-synced data, not
// pushed via email/notification. current_value is the percent change for
// price_change/rent_change alerts, or the current mortgage rate for
// mortgage_rate alerts.
export const AlertSchema = z.object({
  id: z.string(),
  alert_type: z.enum(["price_change", "rent_change", "mortgage_rate"]),
  property_id: z.string().nullable(),
  direction: z.enum(["any", "at_or_below", "at_or_above"]),
  threshold_pct: z.coerce.number().nullable(),
  target_rate_pct: z.coerce.number().nullable(),
  is_active: z.boolean(),
  is_triggered: z.boolean(),
  current_value: z.coerce.number().nullable(),
});
export type Alert = z.infer<typeof AlertSchema>;

// What the backend's daily alert check and the agency's events recorded
// (routes/notifications.py). title and body are finished sentences; the three
// figures are there for a chart or a reformat, in dollars (or percent, for a
// mortgage rate), and are null for an event without any. Any kind is accepted:
// one this page does not know must not take the whole list with it.
export const NotificationSchema = z.object({
  id: z.string(),
  kind: z.string(),
  property_id: z.string().nullable(),
  title: z.string(),
  body: z.string(),
  previous_value: z.coerce.number().nullable(),
  current_value: z.coerce.number().nullable(),
  change_pct: z.coerce.number().nullable(),
  created_at: z.string(),
  read_at: z.string().nullable(),
  /** The view it is about, and what to open there. Older backends send neither. */
  target_view: z.string().nullish(),
  target_id: z.string().nullish(),
});
export type Notification = z.infer<typeof NotificationSchema>;

export const NotificationListSchema = z.object({
  unread_count: z.number(),
  notifications: z.array(NotificationSchema),
});
export type NotificationList = z.infer<typeof NotificationListSchema>;

/** Newest first. unread_count is the total unread, not only those returned. */
export function getNotifications(
  getToken: GetToken,
  options: { limit?: number; unreadOnly?: boolean } = {},
): Promise<NotificationList> {
  const query = new URLSearchParams();
  if (options.limit !== undefined) query.set("limit", String(options.limit));
  if (options.unreadOnly) query.set("unread_only", "true");
  const suffix = query.toString() ? `?${query}` : "";
  return request(getToken, `/notifications${suffix}`, NotificationListSchema);
}

export function markNotificationRead(getToken: GetToken, notificationId: string): Promise<Notification> {
  return request(getToken, `/notifications/${notificationId}/read`, NotificationSchema, { method: "POST" });
}

/** Resolves with how many were marked. */
export async function markAllNotificationsRead(getToken: GetToken): Promise<number> {
  const result = await request(getToken, "/notifications/read-all", z.object({ marked_read: z.number() }), { method: "POST" });
  return result.marked_read;
}

export function getAlerts(getToken: GetToken): Promise<Alert[]> {
  return request(getToken, "/alerts", z.array(AlertSchema));
}

export function createPropertyAlert(
  getToken: GetToken,
  propertyId: string,
  alertType: "price_change" | "rent_change",
  thresholdPct: number,
): Promise<Alert> {
  return request(getToken, `/properties/${propertyId}/alerts`, AlertSchema, {
    method: "POST",
    body: JSON.stringify({ alert_type: alertType, threshold_pct: thresholdPct }),
  });
}

export function createMortgageRateAlert(
  getToken: GetToken,
  targetRatePct: number,
  direction: "at_or_below" | "at_or_above",
): Promise<Alert> {
  return request(getToken, "/alerts/mortgage-rate", AlertSchema, {
    method: "POST",
    body: JSON.stringify({ target_rate_pct: targetRatePct, direction }),
  });
}

// 204 No Content -- deliberately not routed through request<T>() since
// there is no JSON body to validate, same reasoning as
// getDecisionJournalReportPdf above.
export function deleteAlert(getToken: GetToken, alertId: string): Promise<void> {
  return deleteResource(getToken, `/alerts/${alertId}`);
}

/** For a DELETE that answers 204, with no body to read. lib/api/agency.ts uses it too. */
export function deleteResource(getToken: GetToken, path: string): Promise<void> {
  return requestNoContent(getToken, path, { method: "DELETE" });
}

/** Any request that answers 204. */
export async function requestNoContent(getToken: GetToken, path: string, init: { method: "DELETE" | "POST"; body?: string }): Promise<void> {
  if (!API_BASE_URL) {
    throw new Error(API_NOT_CONFIGURED_MESSAGE);
  }
  const token = await getToken();
  if (!token) {
    throw new ApiError(401, NO_SESSION_MESSAGE);
  }
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...(init.body ? { "Content-Type": "application/json" } : {}) },
  });
  if (!response.ok) {
    const body = await response.text();
    throw new ApiError(response.status, describeErrorResponse(response.status, body));
  }
}

/**
 * Permanently removes a property and everything stored under it, and frees
 * its plan slot. There is no undo: confirm with the user first.
 */
export function deleteProperty(getToken: GetToken, propertyId: string): Promise<void> {
  return deleteResource(getToken, `/properties/${propertyId}`);
}

/**
 * Asks the backend to sync a property again. The property it resolves with
 * says how that went: "pending" while a worker does it (resume polling), or
 * else already "synced" or "failed", with last_sync_error when the latest
 * attempt did not work. Rejects with an ApiError whose message is a sentence
 * to show when it is too early to ask, or a sync is already running.
 */
export function resyncProperty(getToken: GetToken, propertyId: string): Promise<Property> {
  return request(getToken, `/properties/${propertyId}/resync`, PropertySchema, { method: "POST" });
}

export function updateMortgageInfo(
  getToken: GetToken,
  propertyId: string,
  input: MortgageInfoInput,
): Promise<Property> {
  return request(getToken, `/properties/${propertyId}/mortgage-info`, PropertySchema, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

// ---------------------------------------------------------------------------
// Saved and shared reports (routes/saved_reports.py)
// ---------------------------------------------------------------------------

/** Agency details shown on a report. Every field is optional. */
export const ReportBrandingSchema = z.object({
  agency_name: z.string().nullable().optional(),
  contact_name: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
  // The backend stores only http(s) addresses, so this is safe to link.
  website: z.string().nullable().optional(),
  license_number: z.string().nullable().optional(),
});
export type ReportBranding = z.infer<typeof ReportBrandingSchema>;

// The server stores the document exactly as it was sent. Only what a screen
// cannot do without is checked here; the rest is the frontend's own shape.
const StoredReportDocumentSchema = z
  .object({ title: z.string(), isDemo: z.boolean(), sections: z.array(z.unknown()) })
  .passthrough()
  .transform((document) => document as unknown as ReportDocument);

export const SavedReportSummarySchema = z.object({
  id: z.string(),
  property_id: z.string().nullable(),
  title: z.string(),
  /** Private to the owner. Never part of the shared view. */
  notes: z.string(),
  branding: ReportBrandingSchema.nullable(),
  is_shared: z.boolean(),
  share_token: z.string().nullable(),
  shared_at: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});
export type SavedReportSummary = z.infer<typeof SavedReportSummarySchema>;

export const SavedReportSchema = SavedReportSummarySchema.extend({ document: StoredReportDocumentSchema });
export type SavedReport = z.infer<typeof SavedReportSchema>;

export const SharedReportSchema = z.object({
  title: z.string(),
  document: StoredReportDocumentSchema,
  branding: ReportBrandingSchema.nullable(),
  created_at: z.string(),
  shared_at: z.string(),
});
export type SharedReport = z.infer<typeof SharedReportSchema>;

export interface SaveReportInput {
  property_id: string;
  document: ReportDocument;
  title?: string;
  notes?: string;
  branding?: ReportBranding | null;
}

/** A report on the sample property is never sent: the backend would refuse it. */
export function canSaveReport(document: Pick<ReportDocument, "isDemo">, propertyId: string | null | undefined): propertyId is string {
  return !document.isDemo && typeof propertyId === "string" && propertyId.length > 0;
}

export function saveReport(getToken: GetToken, input: SaveReportInput): Promise<SavedReport> {
  return request(getToken, "/reports", SavedReportSchema, { method: "POST", body: JSON.stringify(input) });
}

/** Newest first, without the documents. */
export function listSavedReports(getToken: GetToken, propertyId?: string): Promise<SavedReportSummary[]> {
  const suffix = propertyId ? `?property_id=${encodeURIComponent(propertyId)}` : "";
  return request(getToken, `/reports${suffix}`, z.array(SavedReportSummarySchema));
}

export function getSavedReport(getToken: GetToken, reportId: string): Promise<SavedReport> {
  return request(getToken, `/reports/${reportId}`, SavedReportSchema);
}

/** Changes only the fields given. Pass branding: null to remove it. */
export function updateSavedReport(
  getToken: GetToken,
  reportId: string,
  changes: { title?: string; notes?: string; branding?: ReportBranding | null },
): Promise<SavedReportSummary> {
  return request(getToken, `/reports/${reportId}`, SavedReportSummarySchema, { method: "PATCH", body: JSON.stringify(changes) });
}

export function deleteSavedReport(getToken: GetToken, reportId: string): Promise<void> {
  return deleteResource(getToken, `/reports/${reportId}`);
}

/** Turns the public link on. Already on: resolves with the same link. */
export function shareSavedReport(getToken: GetToken, reportId: string): Promise<SavedReportSummary> {
  return request(getToken, `/reports/${reportId}/share`, SavedReportSummarySchema, { method: "POST" });
}

/** Turns the public link off for good. Sharing again gives a different link. */
export function unshareSavedReport(getToken: GetToken, reportId: string): Promise<SavedReportSummary> {
  return request(getToken, `/reports/${reportId}/share`, SavedReportSummarySchema, { method: "DELETE" });
}

/** The address to hand out for a shared report, on this site. */
export function sharedReportPath(shareToken: string): string {
  return `/r/${encodeURIComponent(shareToken)}`;
}

/**
 * The public view of a shared report. No session: the token is the key.
 * Rejects with an ApiError of status 404, whose message is ready to show,
 * when the link is not active.
 */
export async function getSharedReport(shareToken: string): Promise<SharedReport> {
  if (!API_BASE_URL) {
    throw new Error(API_NOT_CONFIGURED_MESSAGE);
  }
  const response = await fetchWithTimeout(`${API_BASE_URL}/shared-reports/${encodeURIComponent(shareToken)}`);
  if (!response.ok) {
    const body = await response.text();
    throw new ApiError(response.status, describeErrorResponse(response.status, body));
  }
  const parsed = SharedReportSchema.safeParse(await response.json());
  if (!parsed.success) {
    throw new Error("This report could not be read.");
  }
  return parsed.data;
}

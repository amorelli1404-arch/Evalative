/**
 * lib/monthlyReport/testSupport.ts
 *
 * Records, reports and an in-memory store for the monthly report's tests.
 */

import type { MarketIntelligence, PropertyMarketData, ValuationReport } from "../api/client";
import { localPortfolioKey, localRow, type LocalProperty } from "../localPortfolio";
import { DEFAULT_ASSUMPTIONS, type PropertyAssumptions } from "../premiumTypes";
import { ownRecords, type PropertyRecord } from "../propertyRecords";
import type { CaptureInput } from "./capture";
import type { MonthlyStore } from "./store";
import { homeSchema, type HomeSnapshot, type MonthlyReport } from "./types";

export interface TestStore extends MonthlyStore {
  data: Record<string, string>;
  writes: number;
}

export function memoryStore(initial: Record<string, string> = {}): TestStore {
  const store: TestStore = {
    data: { ...initial },
    writes: 0,
    getItem: (key) => store.data[key] ?? null,
    setItem: (key, value) => {
      store.writes += 1;
      store.data = { ...store.data, [key]: value };
    },
  };
  return store;
}

export const blockedStore: MonthlyStore = {
  getItem: () => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("blocked");
  },
};

export function ownHome(id: string, assumptions: Partial<PropertyAssumptions> = {}): LocalProperty {
  return { id: `local-${id}`, name: `${id} Elm St`, location: "Reno, NV", savedAt: "2026-12-01T10:00:00.000Z", assumptions: { ...DEFAULT_ASSUMPTIONS, homeValue: 300000, monthlyRent: 2000, ...assumptions } };
}

/** A store holding these homes, and the records the workspace would list for them. */
export function withOwnHomes(homes: LocalProperty[]): { store: TestStore; records: PropertyRecord[] } {
  return { store: memoryStore({ [localPortfolioKey(null)]: JSON.stringify(homes) }), records: ownRecords(homes.map(localRow), null) };
}

export function accountRecord(id: string, overrides: Partial<PropertyRecord> = {}): PropertyRecord {
  return {
    id, title: `${id} Main St`, locality: "Austin, TX 78704", status: "synced", statusLabel: "Live data", value: 391000, monthlyCashFlow: 120, isActive: false, client: null, propertyType: null,
    bedrooms: null, bathrooms: null, livingAreaSqft: null, equity: 181000, monthlyRent: 2150, grossYieldPercent: 6, valuedAt: "2026-12-10", movement: null, purchasePrice: null, ...overrides,
  };
}

export const captureInput = (records: PropertyRecord[], overrides: Partial<CaptureInput> = {}): CaptureInput => ({ accountId: null, personId: null, records, isAccountComplete: true, connected: null, ...overrides });

export function home(id: string, overrides: Partial<Record<keyof HomeSnapshot, unknown>> = {}): HomeSnapshot {
  const isOwn = id.startsWith("local-");
  return homeSchema.parse({
    id, title: `${id} St`, locality: "", status: isOwn ? "own" : "synced", value: { amount: 300000, basis: isOwn ? "entered" : "estimate", asOf: isOwn ? null : "2026-12-10" },
    monthlyRent: 2000, equity: 60000, monthlyCashFlow: -120, startingFigures: [], scenarios: [], omittedScenarios: 0, plan: null, comparables: null, market: null, rental: null, mortgageRate: null, advice: null, ...overrides,
  });
}

export const monthReport = (month: string, homes: HomeSnapshot[], accountId: string | null = null): MonthlyReport => ({ accountId, month, updatedAt: `${month}-14T12:00:00.000Z`, homes });

export const MARKET_DATA = {
  current_avm_value: 391000, current_avm_confidence: 0.85, current_avm_as_of: "2026-12-10", current_avm_value_low: 372000, current_avm_value_high: 409000,
  comparables: [0.9, 0.2].map((miles, index) => ({ formatted_address: `${index + 1} Comp St`, listing_price: 380000 + index, distance_miles: miles, square_footage: 1500, bedrooms: 3, bathrooms: 2, days_on_market: 20, listed_date: "2026-11-20", correlation: 0.9, latitude: null, longitude: null })),
} as unknown as PropertyMarketData;

export const VALUATION_REPORT = {
  market_conditions: { zip_code: "78704", as_of_month: "2026-11-01", median_listing_price: 728000, median_listing_price_yoy_pct: -8.89, active_listing_count: 295, median_days_on_market: 88, low_sample_warning: false, attribution: "Market data: Realtor.com Economic Research" },
  mortgage_rates: { points: [{ week_ending: "2026-12-17", rate_percent: 6.21 }, { week_ending: "2026-12-10", rate_percent: 6.3 }], current_rate_percent: 6.21, change_52w_pct_points: null, attribution: "Source: Freddie Mac Primary Mortgage Market Survey" },
} as unknown as ValuationReport;

export const INTELLIGENCE = {
  rental_comparables: [{ listing_rent: 2000, square_footage: 900 }, { listing_rent: 2400, square_footage: 1000 }, { listing_rent: null, square_footage: 800 }],
  rental_trend: { points: [{ recorded_at: "2026-12-05", monthly_rent: 2150 }, { recorded_at: "2026-11-05", monthly_rent: 2100 }] },
} as unknown as MarketIntelligence;

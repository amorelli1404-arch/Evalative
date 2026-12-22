/**
 * lib/demo/demoPortfolio.ts
 *
 * Demo stand-ins for GET /portfolio and for the saved-property details the
 * comparison board joins to it. Three clearly named demo homes; the first
 * is the sample property itself, so its row matches the workspace.
 *
 * Demo homes are NOT `Property` objects. DemoPropertyDetails carries only
 * what the comparison needs and every id starts with "demo-", so a demo row
 * can never be opened, connected or sent to the API as a real property.
 * Guard any write path with isDemoId (lib/demo/mode.ts).
 */

import type { PortfolioProperty, PortfolioSummary } from "../api/client";
import { calculateMonthlyMortgagePayment, type CompProperty, type PropertyAssumptions } from "../premiumTypes";
import { SAMPLE_COMPS } from "../sampleData";
import { roundDecimals, roundTo } from "./demoMath";
import { calculateDemoInvestmentMetrics } from "./demoInvestmentMetrics";
import { DEMO_SUBJECT, demoMonthlyRent, demoValueEstimate } from "./demoSubject";
import { DEMO_ID_PREFIX } from "./mode";

export interface DemoPropertyDetails {
  /** Always starts with "demo-". */
  readonly id: string;
  readonly living_area_sqft: number | null;
  readonly bedrooms: number | null;
  readonly bathrooms: number | null;
  readonly year_built: number | null;
  /** Marks the row as demo at the type level; a real `Property` has no such field. */
  readonly isDemo: true;
}

export interface DemoPortfolio {
  portfolio: PortfolioSummary;
  properties: DemoPropertyDetails[];
}

interface DemoHomeProfile {
  name: string;
  group: string | null;
  /** Relative to the sample property's demo valuation, living area and demo rent. */
  valueFactor: number;
  sizeFactor: number;
  rentFactor: number;
  downPaymentPct: number | null;
  bedrooms: number;
  bathrooms: number;
  yearBuilt: number;
}

export const DEMO_PORTFOLIO_GROUP = "Demo portfolio";

/** `downPaymentPct: null` means "use the workspace's own down payment". */
const DEMO_HOMES: readonly DemoHomeProfile[] = [
  { name: DEMO_SUBJECT.label, group: DEMO_PORTFOLIO_GROUP, valueFactor: 1, sizeFactor: 1, rentFactor: 1, downPaymentPct: null, bedrooms: DEMO_SUBJECT.bedrooms, bathrooms: DEMO_SUBJECT.bathrooms, yearBuilt: DEMO_SUBJECT.yearBuilt },
  { name: "Demo home B", group: DEMO_PORTFOLIO_GROUP, valueFactor: 0.78, sizeFactor: 0.8, rentFactor: 0.86, downPaymentPct: 25, bedrooms: 3, bathrooms: 1.5, yearBuilt: 1986 },
  { name: "Demo home C", group: null, valueFactor: 1.32, sizeFactor: 1.25, rentFactor: 1.18, downPaymentPct: 30, bedrooms: 4, bathrooms: 3, yearBuilt: 2011 },
];

const PERCENT = 100;
const MONTHS_PER_YEAR = 12;
const VALUE_ROUNDING_STEP = 1000;
const RENT_ROUNDING_STEP = 25;
const SQFT_ROUNDING_STEP = 10;
const MONEY_DECIMALS = 2;
const SYNCED = "synced" as const;

export function demoPropertyId(index: number): string {
  return `${DEMO_ID_PREFIX}property-${index + 1}`;
}

function clampPercent(value: number): number {
  return Math.min(PERCENT, Math.max(0, value));
}

interface DemoHome {
  row: PortfolioProperty;
  details: DemoPropertyDetails;
}

function buildHome(profile: DemoHomeProfile, index: number, baseValue: number, a: PropertyAssumptions): DemoHome {
  const isSubject = index === 0;
  const value = isSubject ? baseValue : roundTo(baseValue * profile.valueFactor, VALUE_ROUNDING_STEP);
  const rent = isSubject ? demoMonthlyRent(a) : roundTo(demoMonthlyRent(a) * profile.rentFactor, RENT_ROUNDING_STEP);
  const downPaymentPct = clampPercent(profile.downPaymentPct ?? a.downPaymentPercent);
  const metrics = calculateDemoInvestmentMetrics(
    { currentValue: value, monthlyRent: rent, mortgageRatePercent: a.interestRatePercent, downPaymentPct },
    a,
  );
  const balance = roundDecimals(value * (1 - downPaymentPct / PERCENT), MONEY_DECIMALS);
  const payment = calculateMonthlyMortgagePayment(balance, a.interestRatePercent, a.loanTermYears);
  const id = demoPropertyId(index);
  return {
    row: {
      property_id: id,
      address_line1: profile.name,
      city: DEMO_SUBJECT.city,
      state: DEMO_SUBJECT.state,
      zip_code: DEMO_SUBJECT.zipCode,
      portfolio_group: profile.group,
      data_sync_status: SYNCED,
      current_value: value,
      mortgage_balance: balance,
      estimated_equity: roundDecimals(value - balance, MONEY_DECIMALS),
      monthly_rent: rent,
      monthly_mortgage_payment: roundDecimals(payment, MONEY_DECIMALS),
      monthly_net_cash_flow: roundDecimals(metrics.annual_cash_flow / MONTHS_PER_YEAR, MONEY_DECIMALS),
      gross_rental_yield_pct: metrics.gross_rental_yield_pct,
    },
    details: {
      id,
      living_area_sqft: isSubject ? a.livingAreaSqft : roundTo(a.livingAreaSqft * profile.sizeFactor, SQFT_ROUNDING_STEP),
      bedrooms: profile.bedrooms,
      bathrooms: profile.bathrooms,
      year_built: profile.yearBuilt,
      isDemo: true,
    },
  };
}

function total(rows: readonly PortfolioProperty[], pick: (row: PortfolioProperty) => number | null) {
  const values = rows.map(pick).filter((v): v is number => v !== null);
  return {
    sum: values.length > 0 ? roundDecimals(values.reduce((s, v) => s + v, 0), MONEY_DECIMALS) : null,
    count: values.length,
  };
}

function summarize(rows: PortfolioProperty[]): PortfolioSummary {
  const value = total(rows, (r) => r.current_value);
  const balance = total(rows, (r) => r.mortgage_balance);
  const equity = total(rows, (r) => r.estimated_equity);
  const rent = total(rows, (r) => r.monthly_rent);
  const cashFlow = total(rows, (r) => r.monthly_net_cash_flow);
  return {
    properties: rows,
    total_portfolio_value: value.sum,
    total_portfolio_value_property_count: value.count,
    total_mortgage_balance: balance.sum,
    total_mortgage_balance_property_count: balance.count,
    total_estimated_equity: equity.sum,
    total_estimated_equity_property_count: equity.count,
    total_monthly_rental_income: rent.sum,
    total_monthly_rental_income_property_count: rent.count,
    total_monthly_net_cash_flow: cashFlow.sum,
    total_monthly_net_cash_flow_property_count: cashFlow.count,
  };
}

/**
 * The demo portfolio and matching property details. Empty (no rows, null
 * totals) when there is no demo valuation to size the homes from.
 */
export function buildDemoPortfolio(assumptions: PropertyAssumptions, comps: CompProperty[] = SAMPLE_COMPS): DemoPortfolio {
  const baseValue = demoValueEstimate(assumptions, comps).value;
  if (baseValue === null || baseValue <= 0) return { portfolio: summarize([]), properties: [] };
  const homes = DEMO_HOMES.map((profile, index) => buildHome(profile, index, baseValue, assumptions));
  return { portfolio: summarize(homes.map((h) => h.row)), properties: homes.map((h) => h.details) };
}

export function buildDemoPortfolioSummary(assumptions: PropertyAssumptions): PortfolioSummary {
  return buildDemoPortfolio(assumptions).portfolio;
}

export function buildDemoPropertyDetails(assumptions: PropertyAssumptions): DemoPropertyDetails[] {
  return buildDemoPortfolio(assumptions).properties;
}

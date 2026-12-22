/**
 * lib/demo/demoInvestmentMetrics.ts
 *
 * Demo stand-in for GET /properties/{id}/investment-metrics. No new
 * financial maths: yields, NOI and debt service come from the existing
 * engines (lib/premiumTypes.ts, lib/workspaceAnalytics.ts) and the figures
 * are assembled the way the backend's core/investment_metrics.py does --
 * return from cash flow and loan paydown only, no price appreciation.
 *
 * Inputs: the demo valuation, the demo rent estimate, the caller's
 * down-payment override, and the workspace's own rate and loan term, so the
 * sample property is not financed two different ways on two screens. Running costs, holding period and selling costs
 * are the user's own assumptions.
 */

import type { InvestmentMetrics } from "../api/client";
import { calculateRemainingLoanBalance, type CompProperty, type FinancingInputs, type PropertyAssumptions } from "../premiumTypes";
import { SAMPLE_COMPS } from "../sampleData";
import { calculateAcquisitionCosts, calculateYieldMetrics } from "../workspaceAnalytics";
import { roundDecimals } from "./demoMath";
import { DEMO_AS_OF_DATE, DEMO_RENT_CONFIDENCE, demoMonthlyRent, demoValueEstimate } from "./demoSubject";
import { solveIrrPercent } from "./irr";

/** The backend's default when no down payment is passed (DEFAULT_DOWN_PAYMENT_PCT_INVESTMENT). */
export const DEMO_DEFAULT_DOWN_PAYMENT_PCT = 20;

const PERCENT = 100;
const MONEY_DECIMALS = 2;
const RATIO_DECIMALS = 3;
const MIN_HOLDING_YEARS = 1;

export interface DemoMetricsInput {
  currentValue: number;
  monthlyRent: number;
  mortgageRatePercent: number;
  downPaymentPct: number;
}

function money(value: number): number {
  return roundDecimals(value, MONEY_DECIMALS);
}

function clampPercent(value: number | undefined, fallback: number): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.min(PERCENT, Math.max(0, value));
}

function toFinancing(input: DemoMetricsInput, a: PropertyAssumptions): FinancingInputs {
  return {
    purchasePrice: input.currentValue,
    interestRatePercent: input.mortgageRatePercent,
    loanTermYears: a.loanTermYears,
    downPaymentPercent: input.downPaymentPct,
    annualHoa: a.annualHoa,
    annualInsurance: a.annualInsurance,
    annualMaintenancePercent: a.annualMaintenancePercent,
    annualPropertyTaxPercent: a.annualPropertyTaxPercent,
    monthlyRentalEstimate: input.monthlyRent,
    vacancyPercent: a.vacancyPercent,
    managementPercent: a.managementPercent,
  };
}

/** The metrics for any value / rent / rate / down payment, with the user's running-cost assumptions. */
export function calculateDemoInvestmentMetrics(input: DemoMetricsInput, assumptions: PropertyAssumptions): InvestmentMetrics {
  const yields = calculateYieldMetrics(toFinancing(input, assumptions));
  const acquisition = calculateAcquisitionCosts({
    purchasePrice: input.currentValue,
    downPaymentPercent: input.downPaymentPct,
    closingCostPercent: assumptions.closingCostPercent,
    renovationBudget: 0,
  });
  const holdingYears = Math.max(MIN_HOLDING_YEARS, Math.round(assumptions.holdingYears));
  const annualCashFlow = yields.noiAnnual - yields.annualDebtService;
  const cashInvested = acquisition.totalCapitalRequired;
  const balanceAtExit = calculateRemainingLoanBalance(acquisition.loanAmount, input.mortgageRatePercent, assumptions.loanTermYears, holdingYears);
  const equityBuildup = acquisition.loanAmount - balanceAtExit;
  const sellingCosts = input.currentValue * (assumptions.sellingCostPercent / PERCENT);
  const exitProceeds = input.currentValue - balanceAtExit - sellingCosts;
  const cashFlows = [-cashInvested]
    .concat(Array.from({ length: holdingYears - 1 }, () => annualCashFlow))
    .concat(annualCashFlow + exitProceeds);
  const ofCash = (amount: number) => (cashInvested > 0 ? money((amount / cashInvested) * PERCENT) : 0);

  return {
    gross_rental_yield_pct: money(yields.grossYieldPercent),
    net_rental_yield_pct: money(yields.capRatePercent),
    cap_rate_pct: money(yields.capRatePercent),
    annual_operating_expenses: money(yields.annualRent - yields.noiAnnual),
    noi_annual: money(yields.noiAnnual),
    annual_debt_service: money(yields.annualDebtService),
    annual_cash_flow: money(annualCashFlow),
    dscr: yields.dscr === null ? null : roundDecimals(yields.dscr, RATIO_DECIMALS),
    total_cash_invested: money(cashInvested),
    cash_on_cash_return_pct: ofCash(annualCashFlow),
    equity_buildup_holding_period: money(equityBuildup),
    total_return_pct: ofCash(annualCashFlow * holdingYears + equityBuildup),
    irr_pct: cashInvested > 0 ? solveIrrPercent(cashFlows) : null,
    holding_period_years: holdingYears,
    current_value_used: input.currentValue,
    monthly_rent_used: input.monthlyRent,
    mortgage_rate_used_pct: input.mortgageRatePercent,
    down_payment_pct_used: input.downPaymentPct,
    rent_estimate_confidence: DEMO_RENT_CONFIDENCE,
    rent_estimate_as_of: DEMO_AS_OF_DATE,
  };
}

/**
 * Demo metrics for the sample property. Null when there is no demo
 * valuation to base them on (no usable comparable) -- the same "no data, no
 * figures" rule the real endpoint follows.
 */
export function buildDemoInvestmentMetrics(
  assumptions: PropertyAssumptions,
  downPaymentPct?: number,
  comps: CompProperty[] = SAMPLE_COMPS,
): InvestmentMetrics | null {
  const value = demoValueEstimate(assumptions, comps).value;
  if (value === null || value <= 0) return null;
  const metrics = calculateDemoInvestmentMetrics(
    {
      currentValue: value,
      monthlyRent: demoMonthlyRent(assumptions),
      mortgageRatePercent: assumptions.interestRatePercent,
      downPaymentPct: clampPercent(downPaymentPct, DEMO_DEFAULT_DOWN_PAYMENT_PCT),
    },
    assumptions,
  );
  // A return on no cash has no meaning, and the schema has no way to say so.
  return metrics.total_cash_invested > 0 ? metrics : null;
}
